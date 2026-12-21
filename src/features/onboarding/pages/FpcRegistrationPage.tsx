import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { Card } from '../../../shared/components/Card';
import { Alert } from '../../../shared/components/Alert';
import { NetworkStatusBadge } from '../../../shared/components/NetworkStatusBadge';
import { ValidationModeToggle } from '../../../shared/components/ValidationModeToggle';
import { UploadQueueList } from '../../../shared/components/UploadQueueList';
import { usePageLoading } from '../../../shared/loading';
import { createUploadItemId, useUploadQueue } from '../../../shared/hooks/useUploadQueue';
import { OnboardingStepper } from '../components/OnboardingStepper';
import { ValidationErrorSummary } from '../components/ValidationErrorSummary';
import { RegistrationErrorAlert } from '../components/RegistrationErrorAlert';
import {
  formatRegistrationError,
  type FormattedRegistrationError,
} from '../utils/registrationErrors';
import { emitGlobalNotification } from '../../../shared/notifications/NotificationProvider';
import {
  FpcRegistrationForm,
  type FpcRegistrationFormHandle,
} from '../components/registration-form/FpcRegistrationForm';
import { type LogoDocumentsFileMap } from '../components/FpcLogoDocumentsForm';
import {
  evaluateStepStatuses,
  mapServerErrorsToStepErrors,
  validateCompleteRegistration,
  type RegistrationPendingFiles,
} from '../services/registrationValidationService';
import { invitationApi } from '../api/invitation.api';
import { onboardingSyncService } from '../services/onboardingSyncService';
import { resolveErrorMessage, ValidationModeProvider } from '../../../shared/forms';
import { useWizardNavigation, useWizardValidation } from '../../../shared/forms/wizard';
import { useSelector } from 'react-redux';
import { selectValidationEnabled } from '../../../shared/slices/demoValidationSlice';
import { VALIDATION_TOGGLE_ENABLED } from '../../../shared/config/env';
import { formatDateToISO } from '../../../shared/utils/date';
import {
  useValidateFpcInvitationQuery,
  useCompleteFpcInvitationMutation,
  useUploadDocumentMutation,
} from '../api/fpcInvitationApi';
import type {
  FpcAddressLocationFormData,
  FpcBoardOfDirectorsFormData,
  FpcInvitation,
  FpcLogoDocumentsFormData,
  StepValidationError,
  ValidationTarget,
} from '../types';
import type { BasicDetailsFormValues } from '../schemas/basicDetails.schema';
import type { LegalRegistrationFormValues } from '../schemas/legalRegistration.schema';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import type { BoardOfDirectorsFormValues } from '../schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../schemas/logoDocuments.schema';
import type { AddressLocationFormValues } from '../schemas/addressLocation.schema';
import type { BusinessActivitiesFormValues } from '../schemas/businessActivities.schema';
import {
  CANONICAL_DOCUMENT_TYPES,
  type DirectorDocumentsFileMap,
} from '../constants/documentTypes';
import {
  resolveStepFiveDocumentUploads,
  resolveStepSixPhotoDraft,
  type AddressLocationFileMap,
  type StepFiveUploadResult,
  type UploadedPhotoRef,
} from '../utils/documentUpload';

export const FpcRegistrationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const rawToken = searchParams.get('token') || '';
  const stepParam = Number(searchParams.get('step'));

  // Live token validation from PostgreSQL backend
  const { data: validationResult, isLoading: isValidating } = useValidateFpcInvitationQuery(rawToken, {
    skip: !rawToken,
  });
  const [completeInvitation] = useCompleteFpcInvitationMutation();
  const [uploadDocument] = useUploadDocumentMutation();
  const { showPageLoading, withPageLoading } = usePageLoading();
  const uploadQueue = useUploadQueue();
  const formRef = useRef<FpcRegistrationFormHandle>(null);
  const finalSubmitInFlightRef = useRef(false);
  const uploadedStep4CacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());
  const uploadedStep5CacheRef = useRef(new WeakMap<File, StepFiveUploadResult>());
  const step5IdempotencyCacheRef = useRef(new WeakMap<File, string>());
  const uploadedStep6PhotoCacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());
  const activeToken = rawToken;

  const { currentStep, goToStep } = useWizardNavigation({
    totalSteps: 8,
    initialStep: stepParam >= 1 && stepParam <= 8 ? stepParam : 1,
    syncQueryParam: true,
    queryParamKey: 'step',
  });

  const {
    errors: submissionErrors,
    setErrors: setSubmissionErrors,
    activeTarget: validationTarget,
    setActiveTarget: setValidationTarget,
    navigateToError,
    clearErrors: clearSubmissionErrors,
  } = useWizardValidation<StepValidationError>();

  const typedValidationTarget: ValidationTarget | null = validationTarget
    ? {
        nonce: validationTarget.nonce,
        error: validationTarget.error as StepValidationError,
      }
    : null;

  const [isFinalSubmitting, setIsFinalSubmitting] = useState(false);
  const storedValidationEnabled = useSelector(selectValidationEnabled);
  const isValidationBypassed = VALIDATION_TOGGLE_ENABLED && !storedValidationEnabled;
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [stepSuccessMessage, setStepSuccessMessage] = useState<string | null>(null);
  const [finalApiError, setFinalApiError] = useState<FormattedRegistrationError | null>(null);
  const [pendingFiles, setPendingFiles] = useState<RegistrationPendingFiles>({});

  // Synchronous pre-read of stored step data in a single key resolution pass
  const [drafts, setDrafts] = useState<{
    step1: Partial<BasicDetailsFormValues> | null;
    step2: Partial<LegalRegistrationFormValues> | null;
    step3: Partial<FinancialInformationFormValues> | null;
    step4: Partial<BoardOfDirectorsFormValues> | null;
    step5: Partial<FpcLogoDocumentsFormData> | null;
    step6: Partial<AddressLocationFormValues> | null;
    step7: Partial<BusinessActivitiesFormValues> | null;
  }>(() => invitationApi.getAllDrafts(activeToken));

  // Asynchronous Dexie IndexedDB hydration on page refresh/mount
  useEffect(() => {
    let isCancelled = false;
    async function hydrateFromDexie() {
      if (!activeToken) return;
      try {
        const dexieDrafts = await invitationApi.loadAllDraftsFromDexie(activeToken);
        if (!isCancelled) {
          setDrafts((prev) => {
            let hasNewDraft = false;
            const updated = { ...prev };
            for (let s = 1; s <= 7; s++) {
              const key = `step${s}` as keyof typeof prev;
              if (dexieDrafts[key] && !prev[key]) {
                (updated as Record<string, unknown>)[key] = dexieDrafts[key];
                hasNewDraft = true;
              }
            }
            return hasNewDraft ? updated : prev;
          });
        }
      } catch (err) {
        console.warn('Dexie hydration warning:', err);
      }
    }
    hydrateFromDexie();
    return () => {
      isCancelled = true;
    };
  }, [activeToken]);

  const effectiveDrafts = useMemo(() => {
    return {
      ...drafts,
      step1: {
        legalName: drafts.step1?.legalName || validationResult?.companyName || '',
        cin: drafts.step1?.cin || '',
        registrationNumber: drafts.step1?.registrationNumber || 'FPC-IND-001',
        rocOffice: drafts.step1?.rocOffice || '',
        dateOfIncorporation: drafts.step1?.dateOfIncorporation || '',
        companyCategory:
          drafts.step1?.companyCategory || 'Producer Company under Section 378A of CA 2013',
        farmers: drafts.step1?.farmers || '',
        employees: drafts.step1?.employees || '',
        contactEmail: drafts.step1?.contactEmail || validationResult?.email || '',
        contactMobile: drafts.step1?.contactMobile || validationResult?.phoneNumber || '',
        website: drafts.step1?.website || '',
      },
    };
  }, [drafts, validationResult]);

  const validationSummary = useMemo(
    () => evaluateStepStatuses(effectiveDrafts, { pendingFiles }),
    [effectiveDrafts, pendingFiles]
  );

  const captureActiveStepToMemory = () => {
    const activeData = formRef.current?.getActiveStepData();
    if (!activeData || !activeData.values || currentStep < 1 || currentStep > 7) {
      return { nextDrafts: drafts, nextPendingFiles: pendingFiles };
    }

    let nextDrafts = { ...drafts };
    let nextPendingFiles = { ...pendingFiles };

    if (currentStep === 1) {
      nextDrafts = { ...nextDrafts, step1: activeData.values as BasicDetailsFormValues };
    } else if (currentStep === 2) {
      nextDrafts = { ...nextDrafts, step2: activeData.values as LegalRegistrationFormValues };
    } else if (currentStep === 3) {
      nextDrafts = { ...nextDrafts, step3: activeData.values as FinancialInformationFormValues };
    } else if (currentStep === 4) {
      nextDrafts = { ...nextDrafts, step4: activeData.values as BoardOfDirectorsFormValues };
      nextPendingFiles = {
        ...nextPendingFiles,
        step4: (activeData.files as DirectorDocumentsFileMap | undefined) ?? {},
      };
    } else if (currentStep === 5) {
      nextDrafts = {
        ...nextDrafts,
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
      nextDrafts = { ...nextDrafts, step6: activeData.values as AddressLocationFormValues };
      nextPendingFiles = {
        ...nextPendingFiles,
        step6: (activeData.files as AddressLocationFileMap | undefined) ?? {},
      };
    } else if (currentStep === 7) {
      nextDrafts = { ...nextDrafts, step7: activeData.values as BusinessActivitiesFormValues };
    }

    setDrafts(nextDrafts);
    setPendingFiles(nextPendingFiles);
    return { nextDrafts, nextPendingFiles };
  };

  /** Navigates freely between steps preserving all values and pending files without uploading. */
  const handleStepNavigate = (targetStep: number) => {
    if (targetStep === currentStep) return;
    captureActiveStepToMemory();
    goToStep(targetStep);
  };

  const navigateToValidationError = (err: StepValidationError) => {
    if (currentStep !== err.step) {
      captureActiveStepToMemory();
    }
    setFinalApiError({
      title: 'Validation Failed',
      message: `Step ${err.step} (${err.stepTitle}): ${err.message}`,
      category: 'validation',
      status: 400,
      shouldNotifyToast: false,
    });
    navigateToError(err, goToStep);
  };

  /**
   * Saves one onboarding step and advances the wizard.
   * Throws on failure so the step form's `handleSubmit` can surface the message
   * through its own error handling instead of silently staying on the page.
   */
  const runStep = async <T,>(
    stepNumber: number,
    action: () => Promise<{ success: boolean; message: string }>,
    savedData?: T
  ) => {
    setStepSuccessMessage(null);

    const result = await withPageLoading(action, {
      message: `Saving step ${stepNumber} of 8…`,
    });
    if (!result.success) {
      throw new Error(result.message || 'We could not save this step. Please try again.');
    }

    if (savedData !== undefined) {
      setDrafts((prev) => ({
        ...prev,
        [`step${stepNumber}`]: savedData,
      }));
    }

    setStepSuccessMessage(result.message);
    goToStep(stepNumber + 1);
  };

  const handleStepOneSubmit = (values: BasicDetailsFormValues) =>
    runStep(1, () => invitationApi.submitStepOne(activeToken, values), values);

  const handleStepTwoSubmit = (values: LegalRegistrationFormValues) =>
    runStep(2, () => invitationApi.submitStepTwo(activeToken, values), values);

  const handleStepThreeSubmit = (values: FinancialInformationFormValues) =>
    runStep(3, () => invitationApi.submitStepThree(activeToken, values), values);

  const prepareStepFourWithUploads = async (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap | undefined
  ): Promise<BoardOfDirectorsFormValues> => {
    const directors = (values.directors ?? []).map((director) => ({ ...director }));
    const uploads = Object.values(files ?? {});
    if (uploads.length === 0) {
      return { ...values, directors };
    }

    const releasePageLoading = showPageLoading({
      message: 'Uploading director identity documents…',
    });

    try {
      const failedUploads: string[] = [];

      uploadQueue.begin(
        uploads
          .filter((upload) => !uploadedStep4CacheRef.current.has(upload.file))
          .map((upload) => ({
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

        uploadQueue.markUploading(itemId);

        try {
          const uploaded = await uploadDocument({
            token: activeToken,
            documentType: upload.documentType,
            file: upload.file,
            directorKey: upload.directorKey,
          }).unwrap();

          uploadedStep4CacheRef.current.set(upload.file, {
            documentId: uploaded.documentId,
            fileName: uploaded.fileName,
          });

          if (director) {
            if (upload.field === 'aadhaarDocName') {
              director.aadhaarDocName = uploaded.fileName;
              director.aadhaarDocumentId = uploaded.documentId;
            } else if (upload.field === 'panDocName') {
              director.panDocName = uploaded.fileName;
              director.panDocumentId = uploaded.documentId;
            } else if (upload.field === 'voterIdDocName') {
              director.voterIdDocName = uploaded.fileName;
              director.voterIdDocumentId = uploaded.documentId;
            }
          }
          uploadQueue.markUploaded(itemId);
        } catch (err: unknown) {
          const errorMessage = resolveErrorMessage(err, 'Upload failed');
          uploadQueue.markFailed(itemId, errorMessage);
          failedUploads.push(`${upload.field}: ${errorMessage}`);
        }
      }

      const savedStep: BoardOfDirectorsFormValues = { directors };
      if (failedUploads.length > 0) {
        setDrafts((prev) => ({ ...prev, step4: savedStep }));
        throw new Error(`Some identity documents could not be uploaded:\n${failedUploads.join('\n')}`);
      }

      return savedStep;
    } finally {
      releasePageLoading();
    }
  };

  /**
   * Uploads each new director identity document against its stable director key, then
   * saves Step 4 with the returned document IDs. File objects never leave memory.
   */
  const handleStepFourSubmit = async (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap
  ) => {
    setStepSuccessMessage(null);
    const savedStep = await prepareStepFourWithUploads(values, files);
    setPendingFiles((prev) => ({ ...prev, step4: {} }));
    await runStep(4, () => invitationApi.submitStepFour(activeToken, savedStep), savedStep);
  };

  const prepareStepFiveWithUploads = async (
    values: LogoDocumentsFormValues,
    files: LogoDocumentsFileMap | undefined
  ): Promise<Partial<FpcLogoDocumentsFormData>> => {
    const releasePageLoading = showPageLoading({ message: 'Uploading company documents…' });

    try {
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
        values,
        files,
        drafts.step5?.documentIds ?? {},
        uploadedStep5CacheRef.current,
        step5IdempotencyCacheRef.current,
        async ({ fieldKey, documentType, file, expiryDate, amendmentNotes }) => {
          const itemId = createUploadItemId(String(fieldKey), file);
          uploadQueue.markUploading(itemId);
          try {
            const uploaded = await uploadDocument({
              token: activeToken,
              documentType,
              file,
              expiryDate,
              amendmentNotes,
            }).unwrap();
            uploadQueue.markUploaded(itemId);
            return { documentId: uploaded.documentId, fileName: uploaded.fileName };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );

      const savedStep: Partial<FpcLogoDocumentsFormData> = {
        ...values,
        remarks: result.clearedRemarks,
        documentIds: result.documentIds,
      };

      if (result.error) {
        setDrafts((prev) => ({ ...prev, step5: savedStep }));
        throw result.error;
      }

      return savedStep;
    } finally {
      releasePageLoading();
    }
  };

  /**
   * Uploads the selected files first, then saves the step with the returned document IDs.
   * Only IDs are persisted; the File objects stay in memory for the duration of the submit.
   */
  const handleStepFiveSubmit = async (
    values: LogoDocumentsFormValues,
    files: LogoDocumentsFileMap
  ) => {
    setStepSuccessMessage(null);
    const savedStep = await prepareStepFiveWithUploads(values, files);
    setPendingFiles((prev) => ({ ...prev, step5: {} }));
    await runStep(5, () => invitationApi.submitStepFive(activeToken, savedStep), savedStep);
  };

  const prepareStepSixWithUpload = async (
    values: AddressLocationFormValues,
    files?: AddressLocationFileMap
  ): Promise<AddressLocationFormValues> => {
    const releasePageLoading = showPageLoading({ message: 'Uploading business location photo…' });

    try {
      const pendingPhoto =
        files?.premisesPhoto && !uploadedStep6PhotoCacheRef.current.has(files.premisesPhoto)
          ? files.premisesPhoto
          : null;
      uploadQueue.begin(
        pendingPhoto
          ? [{ id: createUploadItemId('premisesPhoto', pendingPhoto), fileName: pendingPhoto.name }]
          : []
      );

      return await resolveStepSixPhotoDraft(
        values,
        files,
        uploadedStep6PhotoCacheRef.current,
        async (file, documentType) => {
          const itemId = createUploadItemId('premisesPhoto', file);
          uploadQueue.markUploading(itemId);
          try {
            const uploaded = await uploadDocument({
              token: activeToken,
              documentType,
              file,
            }).unwrap();
            uploadQueue.markUploaded(itemId);
            return { documentId: uploaded.documentId, fileName: uploaded.fileName };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );
    } finally {
      releasePageLoading();
    }
  };

  const handleStepSixSubmit = async (
    values: AddressLocationFormValues,
    files?: AddressLocationFileMap
  ) => {
    setStepSuccessMessage(null);
    const savedStep = await prepareStepSixWithUpload(values, files);
    setPendingFiles((prev) => ({ ...prev, step6: {} }));
    await runStep(6, () => invitationApi.submitStepSix(activeToken, savedStep), savedStep);
  };

  const handleStepSevenSubmit = (values: BusinessActivitiesFormValues) =>
    runStep(7, () => invitationApi.submitStepSeven(activeToken, values), values);

  const handleFinalSubmit = async () => {
    if (finalSubmitInFlightRef.current) return;

    // 1. Capture active step values/files into memory before validating across all steps
    const { nextDrafts, nextPendingFiles } = captureActiveStepToMemory();
    const latestEffectiveDrafts = {
      ...effectiveDrafts,
      ...nextDrafts,
      step1: {
        ...effectiveDrafts.step1,
        ...(nextDrafts.step1 ?? {}),
      },
    };

    // 2. Strict client-side validation across all 7 steps before uploading or calling complete
    const validationErrors = validateCompleteRegistration(latestEffectiveDrafts, {
      pendingFiles: nextPendingFiles,
    });
    if (validationErrors.length > 0) {
      setSubmissionErrors(validationErrors);
      navigateToValidationError(validationErrors[0]);
      return;
    }

    setSubmissionErrors([]);
    setValidationTarget(null);
    finalSubmitInFlightRef.current = true;

    setIsFinalSubmitting(true);
    setStepSuccessMessage(null);
    setFinalApiError(null);
    const releasePageLoading = showPageLoading({
      message: 'Submitting your registration application…',
    });

    try {
      if (activeToken) {
        // 3. Collect latest drafts and upload any still-pending in-memory files from Steps 4/5/6
        const step1 = latestEffectiveDrafts.step1 || invitationApi.getStepOneData(activeToken);
        const step2 = nextDrafts.step2 || invitationApi.getStepTwoData(activeToken);
        const step3 = nextDrafts.step3 || invitationApi.getStepThreeData(activeToken);
        let step4 = nextDrafts.step4 || invitationApi.getStepFourData(activeToken);
        let step5 = nextDrafts.step5 || invitationApi.getStepFiveData(activeToken);
        let step6 = nextDrafts.step6 || invitationApi.getStepSixData(activeToken);
        const step7 = nextDrafts.step7 || invitationApi.getStepSevenData(activeToken);

        if (nextPendingFiles.step4 && Object.keys(nextPendingFiles.step4).length > 0 && step4) {
          step4 = await prepareStepFourWithUploads(step4 as BoardOfDirectorsFormValues, nextPendingFiles.step4);
          setPendingFiles((prev) => ({ ...prev, step4: {} }));
          setDrafts((prev) => ({ ...prev, step4 }));
          await invitationApi.submitStepFour(activeToken, step4 as FpcBoardOfDirectorsFormData);
        }

        if (nextPendingFiles.step5 && Object.keys(nextPendingFiles.step5).length > 0 && step5) {
          step5 = await prepareStepFiveWithUploads(step5 as LogoDocumentsFormValues, nextPendingFiles.step5);
          setPendingFiles((prev) => ({ ...prev, step5: {} }));
          setDrafts((prev) => ({ ...prev, step5 }));
          await invitationApi.submitStepFive(activeToken, step5);
        }

        if (nextPendingFiles.step6?.premisesPhoto && step6) {
          step6 = await prepareStepSixWithUpload(step6 as AddressLocationFormValues, nextPendingFiles.step6);
          setPendingFiles((prev) => ({ ...prev, step6: {} }));
          setDrafts((prev) => ({ ...prev, step6 }));
          await invitationApi.submitStepSix(activeToken, step6 as FpcAddressLocationFormData);
        }

        const primaryBank = step3?.bankAccounts?.[0];
        const address2Parts = [step6?.block, step6?.village].filter(Boolean);
        const normalizedRegistrationDate = formatDateToISO(step1?.dateOfIncorporation);

        const step5DocumentIds = step5?.documentIds ?? {};

        const documents: Array<{
          documentType: string;
          fileName: string;
          documentId?: string;
          expiryDate?: string;
          directorKey?: string;
        }> = [];

        if (step5?.logoFileName) {
          documents.push({
            documentType: 'CompanyLogo',
            fileName: step5.logoFileName,
            documentId: step5DocumentIds.logoFileName,
          });
        }
        if (step5?.incorporationCertName) {
          documents.push({
            documentType: 'CertificateOfIncorporation',
            fileName: step5.incorporationCertName,
            documentId: step5DocumentIds.incorporationCertName,
          });
        }
        if (step5?.panCertName) {
          documents.push({
            documentType: 'PanCard',
            fileName: step5.panCertName,
            documentId: step5DocumentIds.panCertName,
          });
        }
        if (step5?.gstinCertName) {
          documents.push({
            documentType: 'GstinCertificate',
            fileName: step5.gstinCertName,
            documentId: step5DocumentIds.gstinCertName,
          });
        }
        if (step5?.fssaiLicenseName) {
          documents.push({
            documentType: 'FssaiLicense',
            fileName: step5.fssaiLicenseName,
            documentId: step5DocumentIds.fssaiLicenseName,
            expiryDate: formatDateToISO(step5.fssaiExpiryDate),
          });
        }
        if (step5?.seedLicenseName) {
          documents.push({
            documentType: 'SeedLicense',
            fileName: step5.seedLicenseName,
            documentId: step5DocumentIds.seedLicenseName,
            expiryDate: formatDateToISO(step5.seedLicenseExpiryDate),
          });
        }
        if (step5?.fertilizerLicenseName) {
          documents.push({
            documentType: 'FertilizerLicense',
            fileName: step5.fertilizerLicenseName,
            documentId: step5DocumentIds.fertilizerLicenseName,
            expiryDate: formatDateToISO(step5.fertilizerLicenseExpiryDate),
          });
        }
        if (step5?.rocDocName) {
          documents.push({
            documentType: CANONICAL_DOCUMENT_TYPES.RocStatutoryFiling,
            fileName: step5.rocDocName,
            documentId: step5DocumentIds.rocDocName,
          });
        }
        if (step5?.moaDocName) {
          documents.push({
            documentType: CANONICAL_DOCUMENT_TYPES.MemorandumOfAssociation,
            fileName: step5.moaDocName,
            documentId: step5DocumentIds.moaDocName,
          });
        }
        if (step5?.aoaDocName) {
          documents.push({
            documentType: CANONICAL_DOCUMENT_TYPES.ArticlesOfAssociation,
            fileName: step5.aoaDocName,
            documentId: step5DocumentIds.aoaDocName,
          });
        }
        if (step5?.moaAoaDocName) {
          documents.push({
            documentType: CANONICAL_DOCUMENT_TYPES.MoaAoa,
            fileName: step5.moaAoaDocName,
            documentId: step5DocumentIds.moaAoaDocName,
          });
        }
        if (step5?.boardResolutionDocName) {
          documents.push({
            documentType: 'BoardResolution',
            fileName: step5.boardResolutionDocName,
            documentId: step5DocumentIds.boardResolutionDocName,
          });
        }
        if (step6?.premisesPhotoName) {
          documents.push({
            documentType: CANONICAL_DOCUMENT_TYPES.BusinessLocationPhoto,
            fileName: step6.premisesPhotoName,
            documentId: step6.premisesPhotoId,
          });
        }

        // Director identity documents are attached by stable director key, never by index.
        for (const director of step4?.directors ?? []) {
          if (!director.directorKey) continue;

          const identityDocuments = [
            {
              documentType: 'DirectorAadhaarCard',
              fileName: director.aadhaarDocName,
              documentId: director.aadhaarDocumentId,
            },
            {
              documentType: 'DirectorPanCard',
              fileName: director.panDocName,
              documentId: director.panDocumentId,
            },
            {
              documentType: 'DirectorVoterId',
              fileName: director.voterIdDocName,
              documentId: director.voterIdDocumentId,
            },
          ];

          for (const identityDocument of identityDocuments) {
            if (!identityDocument.fileName) continue;
            documents.push({
              ...identityDocument,
              fileName: identityDocument.fileName,
              directorKey: director.directorKey,
            });
          }
        }

        const fullRegistrationPayload = {
          step1,
          step2,
          step3,
          step4,
          step5,
          step6,
          step7,
        };

        const result = await onboardingSyncService.submitOnboarding(
          {
            token: activeToken,
            legalName: step1?.legalName,
            cin: step1?.cin,
            registrationDate: normalizedRegistrationDate,
            officialEmail: step1?.contactEmail,
            officialMobile: step1?.contactMobile,
            pan: step2?.companyPan,
            tan: step2?.companyTan,
            gstin: step2?.gstin,
            bankName: primaryBank?.bankName,
            bankAccountNumber: primaryBank?.accountNumber,
            bankIfsc: primaryBank?.ifscCode,
            addressLine1: step6?.streetAddress,
            addressLine2: address2Parts.length > 0 ? address2Parts.join(', ') : undefined,
            pincode: step6?.pinCode,
            district: step6?.district,
            state: step6?.state,
            totalEquitySharesAllotted: step3?.totalEquitySharesAllotted
              ? Number(step3.totalEquitySharesAllotted)
              : undefined,
            documents: documents.length > 0 ? documents : undefined,
            registrationDataJson: JSON.stringify(fullRegistrationPayload),
          },
          (payload) => completeInvitation(payload).unwrap()
        );

        if (result.queuedOffline) {
          setStepSuccessMessage(result.message || 'Saved offline successfully.');
        }
      }
      await invitationApi.submitFinalReview(activeToken);
      setIsSubmitted(true);
    } catch (err: unknown) {
      // Stay/navigate directly to any field-level server validation error so the user can fix it.
      const serverStepErrors = mapServerErrorsToStepErrors(err, effectiveDrafts);
      if (serverStepErrors.length > 0) {
        setSubmissionErrors(serverStepErrors);
        navigateToValidationError(serverStepErrors[0]);
      } else {
        const formatted = formatRegistrationError(
          err,
          'We could not submit your onboarding application. Please try again.'
        );
        setFinalApiError(formatted);
        if (formatted.shouldNotifyToast) {
          emitGlobalNotification(formatted.message, 'danger', formatted.title);
        }
      }
    } finally {
      releasePageLoading();
      finalSubmitInFlightRef.current = false;
      setIsFinalSubmitting(false);
    }
  };

  const handleBackToLogin = () => {
    navigate('/login');
  };

  // Loading validation state
  if (isValidating) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-center items-center p-8">
        <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-semibold text-secondary uppercase tracking-wider">
          Validating Invitation Security Credentials...
        </p>
      </div>
    );
  }

  // Invalid or expired invitation link screen
  if (!rawToken || !validationResult?.isValid) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-between p-4 sm:p-6 lg:p-8">
        <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleBackToLogin}
            className="rounded-full bg-white text-secondary text-xs px-4 py-1.5 border-neutral-200 shadow-2xs hover:bg-neutral-50"
          >
            Back to Login
          </Button>
          <div className="flex items-center gap-3">
            <NetworkStatusBadge />
            <Button
              type="button"
              variant="secondary"
              className="rounded-full bg-brand-soft text-brand text-xs px-4 py-1.5 border-none font-medium"
            >
              English
            </Button>
          </div>
        </header>

        <main className="max-w-lg w-full mx-auto my-auto">
          <Card
            variant="default"
            className="p-8 rounded-2xl border-neutral-200/80 shadow-sm text-center"
          >
            <div className="w-14 h-14 rounded-full bg-danger-soft text-danger mx-auto flex items-center justify-center mb-4">
              <AlertCircle className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h1 className="modal-title text-primary mb-2">
              Invalid or Expired Invitation
            </h1>
            <p className="text-secondary mb-6 leading-relaxed">
              {validationResult?.errorMessage ||
                (!rawToken
                  ? 'No invitation token was supplied in the registration link. Please use the complete link provided in your invitation email.'
                  : 'This invitation link is not valid or has expired. Please contact your Tata Steel Foundation (TSF) Administrator to issue a new onboarding invitation.')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                type="button"
                variant="primary"
                onClick={handleBackToLogin}
                className="w-full sm:w-auto rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-6 py-2.5 font-semibold"
              >
                Return to Login
              </Button>
            </div>
          </Card>
        </main>

        <footer className="max-w-5xl w-full mx-auto text-center text-neutral-400">
          <small>© {new Date().getFullYear()} Tata Steel Foundation • FPC Management System</small>
        </footer>
      </div>
    );
  }

  const invitation: FpcInvitation = {
    token: rawToken,
    companyName: validationResult.companyName || '',
    nominatedAdmin: validationResult.nominatedAdmin || '',
    email: validationResult.email || '',
    phoneNumber: validationResult.phoneNumber || '',
    createdAt: '',
    expiresAt: validationResult.expiresAtUtc || '',
    status: 'pending',
  };

  return (
    <ValidationModeProvider>
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl w-full mx-auto space-y-6">
          {/* Top bar */}
          <header className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleBackToLogin}
              className="rounded-full bg-white text-secondary text-xs px-4 py-1.5 border-neutral-200 shadow-2xs hover:bg-neutral-50"
            >
              Back to Login
            </Button>
            <div className="flex items-center gap-3">
              {VALIDATION_TOGGLE_ENABLED && <ValidationModeToggle />}
              <NetworkStatusBadge />
              <Button
                type="button"
                variant="secondary"
                className="rounded-full bg-brand-soft text-brand text-xs px-4 py-1.5 border-none font-medium"
              >
                English
              </Button>
            </div>
          </header>

          {/* Title block */}
          <div className="pt-2">
            <p className="floating-label font-bold text-brand">
              TATA STEEL FOUNDATION • FPC COMPANY ONBOARDING
            </p>
            <h1 className="page-heading text-primary mt-1">
              Onboard New Producer Company
            </h1>
            <p className="text-secondary mt-1">
              8-Step structured onboarding wizard. Complete company legal, financial, governance, and operational records.
            </p>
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

          {/* Stepper bar */}
          <OnboardingStepper
            currentStep={currentStep}
            stepStatuses={validationSummary.stepStatuses}
            onStepClick={handleStepNavigate}
          />

          {/* Step Success Feedback */}
          {stepSuccessMessage && (
            <Alert
              tone="success"
              variant="card"
              title="Progress Saved"
              onClose={() => setStepSuccessMessage(null)}
              icon={<CheckCircle2 className="w-5 h-5 text-success" />}
            >
              {stepSuccessMessage}
            </Alert>
          )}

          {/* Unified 8-Step Registration Form */}
          {!isSubmitted && (
            <>
              {finalApiError && (
                <RegistrationErrorAlert
                  error={finalApiError}
                  onClose={() => setFinalApiError(null)}
                />
              )}

              <ValidationErrorSummary
                errors={submissionErrors}
                activeError={typedValidationTarget?.error}
                onSelectError={navigateToValidationError}
                onDismiss={clearSubmissionErrors}
              />

              <UploadQueueList items={uploadQueue.items} onClear={uploadQueue.clear} />

              <FpcRegistrationForm
                ref={formRef}
                mode="editable"
                currentStep={currentStep}
                onStepChange={handleStepNavigate}
                drafts={drafts}
                pendingFiles={pendingFiles}
                stepStatuses={validationSummary.stepStatuses}
                errorsByStep={validationSummary.errorsByStep}
                validationTarget={typedValidationTarget}
                invitation={invitation}
                onStepOneSubmit={handleStepOneSubmit}
                onStepTwoSubmit={handleStepTwoSubmit}
                onStepTwoLiveChange={(values) => {
                  const updated = { ...drafts, step2: values };
                  setDrafts(updated);
                  if (submissionErrors.some((e) => e.step === 2)) {
                    const refreshed = evaluateStepStatuses(updated, { pendingFiles });
                    setSubmissionErrors([
                      ...submissionErrors.filter((e) => e.step !== 2),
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
                onBackToLogin={handleBackToLogin}
                isSubmitting={isFinalSubmitting}
              />
            </>
          )}

          {/* Final Submission Success Confirmation */}
          {isSubmitted && (
            <Card
              variant="default"
              className="p-8 sm:p-12 rounded-2xl border-neutral-200/80 shadow-sm text-center max-w-2xl mx-auto space-y-6"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#0F4C36] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 stroke-[2]" />
              </div>
              <div className="space-y-2">
                <span className="inline-block px-3 py-1 rounded-full font-semibold bg-emerald-50 text-[#0F4C36]">
                  <small className="font-semibold">Registration Complete</small>
                </span>
                <h2 className="modal-title text-primary">
                  Application Submitted Successfully
                </h2>
                <p className="text-secondary max-w-md mx-auto leading-relaxed">
                  Your onboarding records for{' '}
                  <strong className="text-primary font-semibold">
                    {invitation.companyName}
                  </strong>{' '}
                  have been securely submitted to the Tata Steel Foundation (TSF) Administrative team for statutory review and verification.
                </p>
              </div>

              <div className="bg-[#F8FAF9] rounded-xl p-4 text-xs text-secondary border border-neutral-200/80 space-y-2 text-left max-w-md mx-auto">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Application Reference:</span>
                  <span className="font-mono font-semibold text-primary">{activeToken}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Nominated Admin:</span>
                  <span className="font-semibold text-primary">{invitation.nominatedAdmin}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Official Email:</span>
                  <span className="font-semibold text-primary">{invitation.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Status:</span>
                  <span className="font-semibold text-emerald-700">Pending TSF Review</span>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsSubmitted(false)}
                  className="w-full sm:w-auto rounded-full bg-white text-secondary text-xs px-6 py-2.5 border-neutral-200 shadow-2xs hover:bg-neutral-50"
                >
                  Review Application Details
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleBackToLogin}
                  className="w-full sm:w-auto rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold shadow-2xs"
                >
                  Return to Login
                </Button>
              </div>
            </Card>
          )}
        </div>

        <footer className="max-w-5xl w-full mx-auto text-center text-xs text-neutral-400 pt-8 pb-4">
          © {new Date().getFullYear()} Tata Steel Foundation • All rights reserved
        </footer>
      </div>
    </ValidationModeProvider>
  );
};
