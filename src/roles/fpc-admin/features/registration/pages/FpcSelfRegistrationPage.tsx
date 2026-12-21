import React, { useState, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Building2, CheckCircle2 } from 'lucide-react';
import { useAppSelector } from '../../../../../app/store/hooks';
import {
  useGetFpcDetailsQuery,
  useSaveFpcDraftMutation,
  useSubmitFpcRegistrationMutation,
  useUploadFpcDocumentMutation,
} from '../../../../../features/fpc/api/fpcApi';
import {
  mapFpcToRegistrationDrafts,
  type RegistrationStepDrafts,
} from '../../../../../features/onboarding/utils/fpcFormMapper';
import { OnboardingStepper } from '../../../../../features/onboarding/components/OnboardingStepper';
import { ValidationErrorSummary } from '../../../../../features/onboarding/components/ValidationErrorSummary';
import { RegistrationErrorAlert } from '../../../../../features/onboarding/components/RegistrationErrorAlert';
import {
  FpcRegistrationForm,
  type FpcRegistrationFormHandle,
} from '../../../../../features/onboarding/components/registration-form/FpcRegistrationForm';
import {
  evaluateStepStatuses,
  mapServerErrorsToStepErrors,
  validateCompleteRegistration,
  type RegistrationPendingFiles,
} from '../../../../../features/onboarding/services/registrationValidationService';
import {
  formatRegistrationError,
  type FormattedRegistrationError,
} from '../../../../../features/onboarding/utils/registrationErrors';
import type { StepValidationError, ValidationTarget } from '../../../../../features/onboarding/types';
import { Button, Alert } from '../../../../../shared/components';
import { UploadQueueList } from '../../../../../shared/components/UploadQueueList';
import { ValidationModeToggle } from '../../../../../shared/components/ValidationModeToggle';
import { usePageLoading } from '../../../../../shared/loading';
import { createUploadItemId, useUploadQueue } from '../../../../../shared/hooks/useUploadQueue';
import { emitGlobalNotification } from '../../../../../shared/notifications/NotificationProvider';
import { ValidationModeProvider } from '../../../../../shared/forms';
import { selectValidationEnabled } from '../../../../../shared/slices/demoValidationSlice';
import { VALIDATION_TOGGLE_ENABLED } from '../../../../../shared/config/env';
import type { LogoDocumentsFileMap } from '../../../../../features/onboarding/components/FpcLogoDocumentsForm';
import type { DirectorDocumentsFileMap } from '../../../../../features/onboarding/constants/documentTypes';
import {
  resolveStepFiveDocumentUploads,
  resolveStepSixPhotoDraft,
  type AddressLocationFileMap,
  type StepFiveUploadResult,
  type UploadedPhotoRef,
} from '../../../../../features/onboarding/utils/documentUpload';
import type { BasicDetailsFormValues } from '../../../../../features/onboarding/schemas/basicDetails.schema';
import type { LegalRegistrationFormValues } from '../../../../../features/onboarding/schemas/legalRegistration.schema';
import type { FinancialInformationFormValues } from '../../../../../features/onboarding/schemas/financialInformation.schema';
import type { BoardOfDirectorsFormValues } from '../../../../../features/onboarding/schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../../../../../features/onboarding/schemas/logoDocuments.schema';
import type { AddressLocationFormValues } from '../../../../../features/onboarding/schemas/addressLocation.schema';
import type { BusinessActivitiesFormValues } from '../../../../../features/onboarding/schemas/businessActivities.schema';

export const FpcSelfRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const formRef = useRef<FpcRegistrationFormHandle>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeFpcId, currentUser } = useAppSelector((state) => state.auth);
  const storedValidationEnabled = useAppSelector(selectValidationEnabled);
  const isValidationBypassed = VALIDATION_TOGGLE_ENABLED && !storedValidationEnabled;

  const { data: fpcDetails, isLoading } = useGetFpcDetailsQuery(activeFpcId || '', {
    skip: !activeFpcId,
  });

  const [saveFpcDraft, { isLoading: isSavingDraft }] = useSaveFpcDraftMutation();
  const [submitFpcRegistration, { isLoading: isSubmittingFinal }] = useSubmitFpcRegistrationMutation();
  const [uploadFpcDocument] = useUploadFpcDocumentMutation();
  const { showPageLoading, withPageLoading } = usePageLoading();
  const uploadQueue = useUploadQueue();
  const saveAndExitInFlightRef = useRef(false);
  const draftSaveInFlightRef = useRef(false);
  const finalSubmitInFlightRef = useRef(false);
  const errorAlertRef = useRef<HTMLDivElement>(null);
  const uploadedStep4CacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());
  const uploadedStep5CacheRef = useRef(new WeakMap<File, StepFiveUploadResult>());
  const step5IdempotencyCacheRef = useRef(new WeakMap<File, string>());
  const uploadedStep6PhotoCacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());

  const rawStepParam = searchParams.get('step');
  const stepParam = Number(rawStepParam);
  const isValidStepParam = stepParam >= 1 && stepParam <= 8;

  const [activeStepOverride, setActiveStepOverride] = useState<number | null>(
    isValidStepParam ? stepParam : null
  );
  const [lastUrlStep, setLastUrlStep] = useState<string | null>(rawStepParam);

  // Follow external URL step changes (for example tour navigation) while allowing
  // local step changes to render synchronously without waiting for router transitions.
  if (rawStepParam !== lastUrlStep) {
    setLastUrlStep(rawStepParam);
    setActiveStepOverride(isValidStepParam ? stepParam : null);
  }

  const completedStepsCount = fpcDetails?.completedStepsCount ?? 0;

  // Active step priority: local navigation override > URL search param > (completedStepsCount + 1) > 1
  const currentStep =
    activeStepOverride ??
    (isValidStepParam
      ? stepParam
      : completedStepsCount > 0
        ? Math.min(8, completedStepsCount + 1)
        : 1);

  const goToStep = (stepNumber: number) => {
    setActiveStepOverride(stepNumber);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('step', String(stepNumber));
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Unsaved in-memory edits per step overlay server drafts so switching steps never loses
  // edits or gets overwritten by previously saved server values before an explicit save.
  const [unsavedStepDrafts, setUnsavedStepDrafts] = useState<Partial<RegistrationStepDrafts>>({});
  const [pendingFiles, setPendingFiles] = useState<RegistrationPendingFiles>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [apiError, setApiError] = useState<FormattedRegistrationError | null>(null);
  const [serverStepErrors, setServerStepErrors] = useState<StepValidationError[]>([]);
  const [submissionErrors, setSubmissionErrors] = useState<StepValidationError[]>([]);
  const [validationTarget, setValidationTarget] = useState<ValidationTarget | null>(null);
  const [savedLastModified, setSavedLastModified] = useState<string | null>(null);

  const showRegistrationError = (
    formatted: FormattedRegistrationError,
    options: { notifyToast?: boolean } = {}
  ) => {
    setStatusMessage(null);
    setApiError(formatted);
    if ((options.notifyToast ?? formatted.shouldNotifyToast) && formatted.message) {
      emitGlobalNotification(formatted.message, 'danger', formatted.title);
    }
    requestAnimationFrame(() => {
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const showLocalError = (message: string, title = 'Unable to Save Registration') => {
    showRegistrationError(
      {
        title,
        message,
        category: 'business_rule',
        status: null,
        shouldNotifyToast: true,
      },
      { notifyToast: true }
    );
  };

  const currentLastModified = savedLastModified ?? fpcDetails?.lastModifiedAtUtc ?? undefined;

  const serverDrafts = useMemo(
    () => mapFpcToRegistrationDrafts(fpcDetails, null, null),
    [fpcDetails]
  );

  const drafts: RegistrationStepDrafts = useMemo(
    () => ({
      step1: unsavedStepDrafts.step1 ?? serverDrafts.step1,
      step2: unsavedStepDrafts.step2 ?? serverDrafts.step2,
      step3: unsavedStepDrafts.step3 ?? serverDrafts.step3,
      step4: unsavedStepDrafts.step4 ?? serverDrafts.step4,
      step5: unsavedStepDrafts.step5
        ? {
          ...unsavedStepDrafts.step5,
          documentIds: {
            ...(serverDrafts.step5?.documentIds ?? {}),
            ...(unsavedStepDrafts.step5.documentIds ?? {}),
          },
        }
        : serverDrafts.step5,
      step6: unsavedStepDrafts.step6 ?? serverDrafts.step6,
      step7: unsavedStepDrafts.step7 ?? serverDrafts.step7,
    }),
    [serverDrafts, unsavedStepDrafts]
  );

  const validationSummary = useMemo(
    () =>
      evaluateStepStatuses(drafts, {
        pendingFiles,
        storedDocuments: fpcDetails?.documents,
      }),
    [drafts, pendingFiles, fpcDetails?.documents]
  );

  const captureActiveStepToMemory = (): {
    nextDrafts: RegistrationStepDrafts;
    nextUnsaved: Partial<RegistrationStepDrafts>;
    nextPendingFiles: RegistrationPendingFiles;
  } => {
    const activeData = formRef.current?.getActiveStepData();
    let nextUnsaved: Partial<RegistrationStepDrafts> = { ...unsavedStepDrafts };
    let nextPendingFiles: RegistrationPendingFiles = { ...pendingFiles };

    if (activeData && activeData.values && currentStep >= 1 && currentStep <= 7) {
      if (currentStep === 1) {
        nextUnsaved = { ...nextUnsaved, step1: activeData.values as BasicDetailsFormValues };
      } else if (currentStep === 2) {
        nextUnsaved = { ...nextUnsaved, step2: activeData.values as LegalRegistrationFormValues };
      } else if (currentStep === 3) {
        nextUnsaved = { ...nextUnsaved, step3: activeData.values as FinancialInformationFormValues };
      } else if (currentStep === 4) {
        nextUnsaved = { ...nextUnsaved, step4: activeData.values as BoardOfDirectorsFormValues };
        nextPendingFiles = {
          ...nextPendingFiles,
          step4: (activeData.files as DirectorDocumentsFileMap | undefined) ?? {},
        };
      } else if (currentStep === 5) {
        nextUnsaved = {
          ...nextUnsaved,
          step5: {
            ...(activeData.values as LogoDocumentsFormValues),
            documentIds: drafts.step5?.documentIds ?? {},
          },
        };
        nextPendingFiles = {
          ...nextPendingFiles,
          step5: (activeData.files as LogoDocumentsFileMap | undefined) ?? {},
        };
      } else if (currentStep === 6) {
        nextUnsaved = { ...nextUnsaved, step6: activeData.values as AddressLocationFormValues };
        nextPendingFiles = {
          ...nextPendingFiles,
          step6: (activeData.files as AddressLocationFileMap | undefined) ?? {},
        };
      } else if (currentStep === 7) {
        nextUnsaved = { ...nextUnsaved, step7: activeData.values as BusinessActivitiesFormValues };
      }

      setUnsavedStepDrafts(nextUnsaved);
      setPendingFiles(nextPendingFiles);
    }

    const nextDrafts: RegistrationStepDrafts = {
      step1: nextUnsaved.step1 ?? serverDrafts.step1,
      step2: nextUnsaved.step2 ?? serverDrafts.step2,
      step3: nextUnsaved.step3 ?? serverDrafts.step3,
      step4: nextUnsaved.step4 ?? serverDrafts.step4,
      step5: nextUnsaved.step5
        ? {
          ...nextUnsaved.step5,
          documentIds: {
            ...(serverDrafts.step5?.documentIds ?? {}),
            ...(nextUnsaved.step5.documentIds ?? {}),
          },
        }
        : serverDrafts.step5,
      step6: nextUnsaved.step6 ?? serverDrafts.step6,
      step7: nextUnsaved.step7 ?? serverDrafts.step7,
    };

    return { nextDrafts, nextUnsaved, nextPendingFiles };
  };

  /** Navigates freely between steps preserving all values and pending files without uploading. */
  const handleStepNavigate = (targetStep: number) => {
    if (targetStep === currentStep) return;
    captureActiveStepToMemory();
    goToStep(targetStep);
  };

  const effectiveErrorsByStep = useMemo(() => {
    if (serverStepErrors.length === 0) return validationSummary.errorsByStep;
    const merged: Record<number, StepValidationError[]> = { ...validationSummary.errorsByStep };
    const grouped = new Map<number, StepValidationError[]>();
    for (const err of serverStepErrors) {
      const list = grouped.get(err.step) ?? [];
      list.push(err);
      grouped.set(err.step, list);
    }
    for (const [step, errs] of grouped.entries()) {
      merged[step] = errs;
    }
    return merged;
  }, [validationSummary.errorsByStep, serverStepErrors]);

  const navigateToValidationError = (err: StepValidationError) => {
    if (currentStep !== err.step) {
      captureActiveStepToMemory();
    }
    setValidationTarget({ nonce: Date.now() + Math.random(), error: err });
    showRegistrationError(
      {
        title: 'Validation Failed',
        message: `Step ${err.step} (${err.stepTitle}): ${err.message}`,
        category: 'validation',
        status: 400,
        shouldNotifyToast: false,
      },
      { notifyToast: false }
    );
    goToStep(err.step);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F4C36]" />
      </div>
    );
  }

  const isSubmittedOrApproved =
    fpcDetails?.statusLabel === 'Pending Review' ||
    fpcDetails?.status === 'Active' ||
    fpcDetails?.statusLabel === 'Active';

  const persistDraft = async (updatedDrafts: RegistrationStepDrafts, completedStepNumber: number): Promise<boolean> => {
    if (!activeFpcId || draftSaveInFlightRef.current) return false;
    draftSaveInFlightRef.current = true;
    setApiError(null);
    setServerStepErrors((prev) => prev.filter((e) => e.step !== completedStepNumber));
    try {
      const response = await withPageLoading(
        () =>
          saveFpcDraft({
            id: activeFpcId,
            registrationDataJson: JSON.stringify(updatedDrafts),
            lastCompletedStep: completedStepNumber,
            baseLastModifiedAtUtc: currentLastModified,
          }).unwrap(),
        { message: `Saving step ${completedStepNumber} of 8…` }
      );

      if (!response || response.success === false) {
        const failure = new Error(
          response?.message || 'The server did not confirm that your registration step was saved.'
        );
        throw failure;
      }

      if (response.data?.lastModifiedAtUtc) {
        setSavedLastModified(response.data.lastModifiedAtUtc);
      }
      setStatusMessage(`Step ${completedStepNumber} progress saved successfully.`);
      setTimeout(() => setStatusMessage(null), 3000);
      return true;
    } catch (err: unknown) {
      console.error('Failed to save draft to server', err);
      // Lock the user on the current step even when the URL has no ?step= query parameter.
      setActiveStepOverride(currentStep);

      const formatted = formatRegistrationError(err, 'Failed to save progress to server.');
      showRegistrationError(formatted);

      const mappedErrors = mapServerErrorsToStepErrors(err, updatedDrafts);
      const activeStepErrors = mappedErrors.filter((e) => e.step === currentStep);
      if (activeStepErrors.length > 0) {
        setServerStepErrors(activeStepErrors);
        setValidationTarget({
          nonce: Date.now() + Math.random(),
          error: activeStepErrors[0],
        });
      }
      return false;
    } finally {
      draftSaveInFlightRef.current = false;
    }
  };

  const handleStepOneSubmit = async (values: typeof drafts.step1) => {
    const updated = { ...drafts, step1: values };
    setUnsavedStepDrafts((prev) => ({ ...prev, step1: values }));
    const ok = await persistDraft(updated, 1);
    if (ok) goToStep(2);
  };

  const handleStepTwoSubmit = async (values: typeof drafts.step2) => {
    const updated = { ...drafts, step2: values };
    setUnsavedStepDrafts((prev) => ({ ...prev, step2: values }));
    const ok = await persistDraft(updated, 2);
    if (ok) goToStep(3);
  };

  const handleStepThreeSubmit = async (values: typeof drafts.step3) => {
    const updated = { ...drafts, step3: values };
    setUnsavedStepDrafts((prev) => ({ ...prev, step3: values }));
    const ok = await persistDraft(updated, 3);
    if (ok) goToStep(4);
  };

  const prepareStepFourDraftWithUploads = async (
    values: typeof drafts.step4,
    files: DirectorDocumentsFileMap | undefined
  ): Promise<BoardOfDirectorsFormValues | null> => {
    const directors = (values?.directors ?? []).map((director) => ({ ...director }));
    const uploads = Object.values(files ?? {});
    if (uploads.length === 0) {
      return { ...(values ?? {}), directors };
    }

    if (!activeFpcId) {
      showLocalError('Cannot upload director documents: No active FPC identifier resolved.');
      return null;
    }

    setApiError(null);
    const releasePageLoading = showPageLoading({
      message: 'Uploading director identity documents…',
    });

    try {
      const pendingUploads = uploads.filter((upload) => {
        const director = directors.find((d) => d.directorKey === upload.directorKey);
        const alreadyInDto =
          director != null &&
          ((upload.field === 'aadhaarDocName' && !!director.aadhaarDocumentId) ||
            (upload.field === 'panDocName' && !!director.panDocumentId) ||
            (upload.field === 'voterIdDocName' && !!director.voterIdDocumentId));
        return !alreadyInDto && !uploadedStep4CacheRef.current.has(upload.file);
      });

      uploadQueue.begin(
        pendingUploads.map((upload) => ({
          id: createUploadItemId(`${upload.documentType}:${upload.directorKey}`, upload.file),
          fileName: upload.file.name,
        }))
      );

      for (const upload of uploads) {
        const itemId = createUploadItemId(
          `${upload.documentType}:${upload.directorKey}`,
          upload.file
        );
        const director = directors.find((d) => d.directorKey === upload.directorKey);
        const cached = uploadedStep4CacheRef.current.get(upload.file);

        if (cached && director) {
          if (upload.field === 'aadhaarDocName') {
            director.aadhaarDocName = cached.fileName;
            director.aadhaarDocumentId = cached.documentId;
          } else if (upload.field === 'panDocName') {
            director.panDocName = cached.fileName;
            director.panDocumentId = cached.documentId;
          } else if (upload.field === 'voterIdDocName') {
            director.voterIdDocName = cached.fileName;
            director.voterIdDocumentId = cached.documentId;
          }
          continue;
        }

        const alreadyUploaded =
          director != null &&
          ((upload.field === 'aadhaarDocName' && !!director.aadhaarDocumentId) ||
            (upload.field === 'panDocName' && !!director.panDocumentId) ||
            (upload.field === 'voterIdDocName' && !!director.voterIdDocumentId));

        if (alreadyUploaded) {
          continue;
        }

        uploadQueue.markUploading(itemId);

        const formData = new FormData();
        formData.append('documentType', upload.documentType);
        formData.append('file', upload.file, upload.file.name);
        formData.append('directorKey', upload.directorKey);

        try {
          const uploadResult = await uploadFpcDocument({ fpcId: activeFpcId, formData }).unwrap();
          const uploadedDocId = uploadResult?.data?.documentId;

          if (uploadedDocId) {
            uploadedStep4CacheRef.current.set(upload.file, {
              documentId: uploadedDocId,
              fileName: uploadResult.data.fileName,
            });
            if (director) {
              if (upload.field === 'aadhaarDocName') {
                director.aadhaarDocName = uploadResult.data.fileName;
                director.aadhaarDocumentId = uploadedDocId;
              } else if (upload.field === 'panDocName') {
                director.panDocName = uploadResult.data.fileName;
                director.panDocumentId = uploadedDocId;
              } else if (upload.field === 'voterIdDocName') {
                director.voterIdDocName = uploadResult.data.fileName;
                director.voterIdDocumentId = uploadedDocId;
              }
            }
          }
          uploadQueue.markUploaded(itemId);
        } catch (uploadErr: unknown) {
          const formatted = formatRegistrationError(uploadErr, `Failed to upload ${upload.field}.`);

          uploadQueue.markFailed(itemId, formatted.message);
          showRegistrationError({
            ...formatted,
            message: `Upload failed for ${upload.file.name}: ${formatted.message}`,
          });
          setUnsavedStepDrafts((prev) => ({
            ...prev,
            step4: { ...(values ?? {}), directors },
          }));
          return null;
        }
      }

      return { ...(values ?? {}), directors };
    } finally {
      releasePageLoading();
    }
  };

  const handleStepFourSubmit = async (
    values: typeof drafts.step4,
    files: DirectorDocumentsFileMap
  ) => {
    const updatedStep4 = await prepareStepFourDraftWithUploads(values, files);
    if (!updatedStep4) return;

    setPendingFiles((prev) => ({ ...prev, step4: {} }));
    const updated = { ...drafts, step4: updatedStep4 };
    setUnsavedStepDrafts((prev) => ({ ...prev, step4: updatedStep4 }));
    const ok = await persistDraft(updated, 4);
    if (ok) goToStep(5);
  };

  const prepareStepFiveDraftWithUploads = async (
    values: typeof drafts.step5,
    files: LogoDocumentsFileMap | undefined
  ) => {
    if (!activeFpcId) {
      showLocalError('Cannot save documents: No active FPC identifier resolved.');
      return null;
    }

    setApiError(null);
    const releasePageLoading = showPageLoading({ message: 'Uploading company documents…' });

    try {
      const existingDocumentIds: Record<string, string> = { ...(drafts.step5?.documentIds ?? {}) };
      const pendingList = Object.entries(files ?? {}) as Array<[string, File | undefined]>;

      uploadQueue.begin(
        pendingList
          .filter(([, file]) => !!file && !uploadedStep5CacheRef.current.has(file))
          .map(([fieldKey, file]) => ({
            id: createUploadItemId(fieldKey, file as File),
            fileName: (file as File).name,
          }))
      );

      const result = await resolveStepFiveDocumentUploads(
        values as LogoDocumentsFormValues | undefined,
        files,
        existingDocumentIds,
        uploadedStep5CacheRef.current,
        step5IdempotencyCacheRef.current,
        async ({ fieldKey, documentType, file, expiryDate, amendmentNotes, idempotencyKey }) => {
          const itemId = createUploadItemId(String(fieldKey), file);
          uploadQueue.markUploading(itemId);

          const formData = new FormData();
          formData.append('documentType', documentType);
          formData.append('file', file, file.name);
          if (expiryDate) {
            formData.append('expiryDate', expiryDate);
          }
          if (amendmentNotes) {
            formData.append('amendmentNotes', amendmentNotes);
          }

          try {
            const uploadResult = await uploadFpcDocument({
              fpcId: activeFpcId,
              formData,
              idempotencyKey,
            }).unwrap();
            uploadQueue.markUploaded(itemId);

            return {
              documentId: uploadResult.data.documentId,
              fileName: uploadResult.data.fileName,
            };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );

      const updatedStep5 = {
        ...(values || {}),
        remarks: result.clearedRemarks,
        documentIds: result.documentIds,
      };

      if (result.error) {
        const formatted = formatRegistrationError(result.error, 'Failed to upload document.');

        setUnsavedStepDrafts((prev) => ({ ...prev, step5: updatedStep5 }));
        showRegistrationError({
          ...formatted,
          message: `Upload failed for ${result.failedFileName || 'document'}: ${formatted.message}`,
        });
        return null;
      }

      return updatedStep5;
    } finally {
      releasePageLoading();
    }
  };

  const handleStepFiveSubmit = async (values: typeof drafts.step5, files: LogoDocumentsFileMap) => {
    const updatedStep5 = await prepareStepFiveDraftWithUploads(values, files);
    if (!updatedStep5) return;

    setPendingFiles((prev) => ({ ...prev, step5: {} }));
    const updated = { ...drafts, step5: updatedStep5 };
    setUnsavedStepDrafts((prev) => ({ ...prev, step5: updatedStep5 }));

    const ok = await persistDraft(updated, 5);
    if (ok) {
      goToStep(6);
    }
  };

  const prepareStepSixDraftWithUpload = async (
    values: AddressLocationFormValues,
    files?: AddressLocationFileMap
  ): Promise<AddressLocationFormValues | null> => {
    if (!files?.premisesPhoto) {
      return values;
    }

    if (!activeFpcId) {
      showLocalError('Cannot upload business location photograph: No active FPC identifier resolved.');
      return null;
    }

    try {
      return await resolveStepSixPhotoDraft(
        values,
        files,
        uploadedStep6PhotoCacheRef.current,
        async (file, documentType) => {
          const formData = new FormData();
          formData.append('documentType', documentType);
          formData.append('file', file, file.name);
          const uploadResult = await uploadFpcDocument({ fpcId: activeFpcId, formData }).unwrap();
          return {
            documentId: uploadResult.data.documentId,
            fileName: uploadResult.data.fileName,
          };
        }
      );
    } catch (uploadErr: unknown) {
      const formatted = formatRegistrationError(uploadErr, 'Failed to upload business location photograph.');

      showRegistrationError({
        ...formatted,
        message: `Upload failed for ${files.premisesPhoto.name}: ${formatted.message}`,
      });
      return null;
    }
  };

  const handleStepSixSubmit = async (
    values: typeof drafts.step6,
    files?: AddressLocationFileMap
  ) => {
    if (!values) return;
    setApiError(null);

    const step6Data = await prepareStepSixDraftWithUpload(values as AddressLocationFormValues, files);
    if (!step6Data) return;

    setPendingFiles((prev) => ({ ...prev, step6: {} }));
    const updated = { ...drafts, step6: step6Data };
    setUnsavedStepDrafts((prev) => ({ ...prev, step6: step6Data }));
    const ok = await persistDraft(updated, 6);
    if (ok) goToStep(7);
  };

  const handleStepSevenSubmit = async (values: typeof drafts.step7) => {
    const updated = { ...drafts, step7: values };
    setUnsavedStepDrafts((prev) => ({ ...prev, step7: values }));
    const ok = await persistDraft(updated, 7);
    if (ok) goToStep(8);
  };

  /**
   * Uploads any pending in-memory files across Steps 4, 5, and 6 before explicit Save & Exit
   * or Final Submission. Already-uploaded files are skipped via WeakMap caches.
   */
  const uploadPendingFilesIntoDrafts = async (
    baseDrafts: RegistrationStepDrafts,
    filesToUpload: RegistrationPendingFiles
  ): Promise<RegistrationStepDrafts | null> => {
    let resolvedDrafts: RegistrationStepDrafts = { ...baseDrafts };

    if (filesToUpload.step4 && Object.keys(filesToUpload.step4).length > 0) {
      const step4Result = await prepareStepFourDraftWithUploads(
        resolvedDrafts.step4,
        filesToUpload.step4
      );
      if (!step4Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step4: step4Result };
      setPendingFiles((prev) => ({ ...prev, step4: {} }));
      setUnsavedStepDrafts((prev) => ({ ...prev, step4: step4Result }));
    }

    if (filesToUpload.step5 && Object.keys(filesToUpload.step5).length > 0) {
      const step5Result = await prepareStepFiveDraftWithUploads(
        resolvedDrafts.step5,
        filesToUpload.step5
      );
      if (!step5Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step5: step5Result };
      setPendingFiles((prev) => ({ ...prev, step5: {} }));
      setUnsavedStepDrafts((prev) => ({ ...prev, step5: step5Result }));
    }

    if (filesToUpload.step6?.premisesPhoto) {
      const step6Result = await prepareStepSixDraftWithUpload(
        (resolvedDrafts.step6 ?? {}) as AddressLocationFormValues,
        filesToUpload.step6
      );
      if (!step6Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step6: step6Result };
      setPendingFiles((prev) => ({ ...prev, step6: {} }));
      setUnsavedStepDrafts((prev) => ({ ...prev, step6: step6Result }));
    }

    return resolvedDrafts;
  };

  const handleFinalSubmit = async () => {
    if (!activeFpcId || finalSubmitInFlightRef.current) return;

    // 1. Capture active step values/files into memory before validating across all steps
    const { nextDrafts, nextUnsaved, nextPendingFiles } = captureActiveStepToMemory();

    // 2. Strict client-side cross-step validation before touching upload or submit APIs
    const errors = validateCompleteRegistration(nextDrafts, {
      pendingFiles: nextPendingFiles,
      storedDocuments: fpcDetails?.documents,
    });

    if (errors.length > 0) {
      setSubmissionErrors(errors);
      navigateToValidationError(errors[0]);
      return;
    }

    setSubmissionErrors([]);
    setServerStepErrors([]);
    setValidationTarget(null);
    setApiError(null);
    finalSubmitInFlightRef.current = true;

    try {
      // 3. Upload any still-pending in-memory files from Steps 4/5/6 and sync draft if needed
      const resolvedDrafts = await uploadPendingFilesIntoDrafts(nextDrafts, nextPendingFiles);
      if (!resolvedDrafts) return;

      const hasPendingDraftSync =
        Object.keys(nextUnsaved).length > 0 ||
        Boolean(nextPendingFiles.step4 && Object.keys(nextPendingFiles.step4).length > 0) ||
        Boolean(nextPendingFiles.step5 && Object.keys(nextPendingFiles.step5).length > 0) ||
        Boolean(nextPendingFiles.step6?.premisesPhoto);

      if (hasPendingDraftSync) {
        const draftSaved = await persistDraft(resolvedDrafts, 7);
        if (!draftSaved) return;
      }

      // 3. Authoritative server-side submission gate
      const submitResponse = await withPageLoading(
        () =>
          submitFpcRegistration({
            id: activeFpcId,
            remarks: 'Submitted by FPC Administrator via Self-Registration Portal',
          }).unwrap(),
        { message: 'Submitting your registration…' }
      );

      if (!submitResponse || submitResponse.success === false) {
        throw new Error(
          submitResponse?.message || 'The server did not confirm your registration submission.'
        );
      }

      navigate('/fpc/dashboard');
    } catch (err) {
      console.error('Failed to submit registration', err);
      const serverStepErrors = mapServerErrorsToStepErrors(err, drafts);
      if (serverStepErrors.length > 0) {
        setSubmissionErrors(serverStepErrors);
        navigateToValidationError(serverStepErrors[0]);
      } else {
        showRegistrationError(
          formatRegistrationError(
            err,
            'Registration submission failed. Please review your details and try again.'
          )
        );
      }
    } finally {
      finalSubmitInFlightRef.current = false;
    }
  };

  const handleSaveAndReturn = async () => {
    if (saveAndExitInFlightRef.current) return;
    saveAndExitInFlightRef.current = true;

    try {
      const { nextDrafts, nextPendingFiles } = captureActiveStepToMemory();
      const resolvedDrafts = await uploadPendingFilesIntoDrafts(nextDrafts, nextPendingFiles);
      if (!resolvedDrafts) return;

      const completedStepNumber = Math.max(completedStepsCount, currentStep);
      const ok = await persistDraft(resolvedDrafts, completedStepNumber);
      if (ok) {
        navigate('/fpc/dashboard');
      }
    } finally {
      saveAndExitInFlightRef.current = false;
    }
  };

  return (
    <ValidationModeProvider>
      <div className="space-y-6">
        {/* Navigation header */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#E1E8E6] shadow-sm"
          data-tour="fpc-registration-header"
        >
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/fpc/dashboard')}
              className="text-[#5b6b63] hover:text-[#0E1B16]"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back to Dashboard
            </Button>
            <div className="h-4 w-px bg-[#E1E8E6]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0E1B16]">
              <Building2 className="w-4 h-4 text-[#0F4C36]" />
              <span>{fpcDetails?.name || currentUser?.activeFpcName || 'FPC Registration'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {VALIDATION_TOGGLE_ENABLED && <ValidationModeToggle />}
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveAndReturn}
              disabled={isSavingDraft}
              data-tour="fpc-save-exit"
              className="flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingDraft ? 'Saving Draft...' : 'Save & Exit'}</span>
            </Button>
          </div>
        </div>

        {/* Demo mode: frontend validation enforcement is off */}
        {isValidationBypassed && (
          <Alert
            tone="demo"
            variant="card"
            title="Validation paused — demo mode"
          >
            Mandatory-field checks are turned off on this browser so every step can be explored freely.
            Values are still saved, and the server validates everything when the application is submitted.
          </Alert>
        )}

        {apiError && (
          <RegistrationErrorAlert
            ref={errorAlertRef}
            error={apiError}
            onClose={() => setApiError(null)}
          />
        )}

        <ValidationErrorSummary
          errors={submissionErrors}
          activeError={validationTarget?.error}
          onSelectError={navigateToValidationError}
          onDismiss={() => setSubmissionErrors([])}
        />

        {statusMessage && (
          <Alert tone="success">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          </Alert>
        )}

        <UploadQueueList items={uploadQueue.items} onClear={uploadQueue.clear} />

        {/* 8-Step Progress & Navigation */}
        <OnboardingStepper
          currentStep={currentStep}
          stepStatuses={validationSummary.stepStatuses}
          onStepClick={handleStepNavigate}
        />

        {/* The Unified Reusable Registration Form */}
        <div
          className="bg-white rounded-xl border border-[#E1E8E6] p-6 shadow-sm"
          data-tour={`fpc-step-${currentStep}`}
        >
          <FpcRegistrationForm
            ref={formRef}
            mode={isSubmittedOrApproved ? 'readonly' : 'editable'}
            currentStep={currentStep}
            onStepChange={handleStepNavigate}
            drafts={drafts}
            pendingFiles={pendingFiles}
            stepStatuses={validationSummary.stepStatuses}
            errorsByStep={effectiveErrorsByStep}
            validationTarget={validationTarget}
            fpcDetails={fpcDetails}
            onStepOneSubmit={handleStepOneSubmit}
            onStepTwoSubmit={handleStepTwoSubmit}
            onStepTwoLiveChange={(values) => {
              setUnsavedStepDrafts((prev) => ({ ...prev, step2: values }));
              if (submissionErrors.some((e) => e.step === 2)) {
                const updated = { ...drafts, step2: values };
                const refreshed = evaluateStepStatuses(updated, {
                  pendingFiles,
                  storedDocuments: fpcDetails?.documents,
                });
                setSubmissionErrors((prev) => [
                  ...prev.filter((e) => e.step !== 2),
                  ...(refreshed.errorsByStep[2] ?? []),
                ]);
              }
            }}
            onStepThreeSubmit={handleStepThreeSubmit}
            onStepFourSubmit={handleStepFourSubmit}
            onStepFiveSubmit={handleStepFiveSubmit}
            onStepSixSubmit={handleStepSixSubmit}
            onStepSevenSubmit={handleStepSevenSubmit}
            onFinalSubmit={handleFinalSubmit}
            isSubmitting={isSubmittingFinal}
            isSaving={isSavingDraft}
            onBackToLogin={() => navigate('/fpc/dashboard')}
          />
        </div>
      </div>
    </ValidationModeProvider>
  );
};
