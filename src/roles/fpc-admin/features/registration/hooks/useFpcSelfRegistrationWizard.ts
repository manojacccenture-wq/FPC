import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../../../app/store/hooks';
import {
  useGetFpcDetailsQuery,
  useSaveFpcDraftMutation,
  useSubmitFpcRegistrationMutation,
} from '../../../../../features/fpc/api/fpcApi';
import type { LogoDocumentsFileMap } from '../../../../../features/onboarding/components/FpcLogoDocumentsForm';
import type { FpcRegistrationFormHandle } from '../../../../../features/onboarding/components/registration-form/FpcRegistrationForm';
import type { DirectorDocumentsFileMap } from '../../../../../features/onboarding/constants/documentTypes';
import type { AddressLocationFormValues } from '../../../../../features/onboarding/schemas/addressLocation.schema';
import type { LegalRegistrationFormValues } from '../../../../../features/onboarding/schemas/legalRegistration.schema';
import {
  evaluateStepStatuses,
  mapServerErrorsToStepErrors,
  validateCompleteRegistration,
  type RegistrationPendingFiles,
} from '../../../../../features/onboarding/services/registrationValidationService';
import type { StepValidationError, ValidationTarget } from '../../../../../features/onboarding/types';
import type { AddressLocationFileMap } from '../../../../../features/onboarding/utils/documentUpload';
import {
  mapFpcToRegistrationDrafts,
  type RegistrationStepDrafts,
} from '../../../../../features/onboarding/utils/fpcFormMapper';
import {
  formatRegistrationError,
  type FormattedRegistrationError,
} from '../../../../../features/onboarding/utils/registrationErrors';
import { VALIDATION_TOGGLE_ENABLED } from '../../../../../shared/config/env';
import { usePageLoading } from '../../../../../shared/loading';
import { emitGlobalNotification } from '../../../../../shared/notifications/NotificationProvider';
import { selectValidationEnabled } from '../../../../../shared/slices/demoValidationSlice';
import {
  applyActiveStepCapture,
  isFpcRegistrationLocked,
  mergeSelfRegistrationDrafts,
  mergeServerStepErrors,
} from '../utils/selfRegistrationDraftUtils';
import { useSelfRegistrationUploads } from './useSelfRegistrationUploads';

/**
 * Coordinates the authenticated FPC Administrator self-registration wizard:
 * server draft hydration, in-memory step overlays, staged uploads, optimistic-concurrency
 * draft saving, validation navigation, Save & Exit, and final submission.
 */
export function useFpcSelfRegistrationWizard() {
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
  const [submitFpcRegistration, { isLoading: isSubmittingFinal }] =
    useSubmitFpcRegistrationMutation();
  const { withPageLoading } = usePageLoading();

  const saveAndExitInFlightRef = useRef(false);
  const draftSaveInFlightRef = useRef(false);
  const finalSubmitInFlightRef = useRef(false);
  const errorAlertRef = useRef<HTMLDivElement>(null);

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
    () => mergeSelfRegistrationDrafts(serverDrafts, unsavedStepDrafts),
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

  const effectiveErrorsByStep = useMemo(
    () => mergeServerStepErrors(validationSummary.errorsByStep, serverStepErrors),
    [validationSummary.errorsByStep, serverStepErrors]
  );

  const {
    uploadQueue,
    prepareStepFourDraftWithUploads,
    prepareStepFiveDraftWithUploads,
    prepareStepSixDraftWithUpload,
    uploadPendingFilesIntoDrafts,
  } = useSelfRegistrationUploads({
    activeFpcId,
    getStepFiveDocumentIds: () => drafts.step5?.documentIds ?? {},
    onClearApiError: () => setApiError(null),
    onShowRegistrationError: (error) => showRegistrationError(error),
    onShowLocalError: (message) => showLocalError(message),
    onPartialStepFourSave: (step4) => setUnsavedStepDrafts((prev) => ({ ...prev, step4 })),
    onPartialStepFiveSave: (step5) => setUnsavedStepDrafts((prev) => ({ ...prev, step5 })),
    onStepFilesSynced: (stepKey, draftValue) => {
      setPendingFiles((prev) => ({ ...prev, [stepKey]: {} }));
      setUnsavedStepDrafts((prev) => ({ ...prev, [stepKey]: draftValue }));
    },
  });

  const captureActiveStepToMemory = () => {
    const activeData = formRef.current?.getActiveStepData();
    const { didCapture, nextUnsaved, nextPendingFiles } = applyActiveStepCapture({
      currentStep,
      activeData,
      unsavedStepDrafts,
      pendingFiles,
      currentStepFiveDocumentIds: drafts.step5?.documentIds,
    });

    if (didCapture) {
      setUnsavedStepDrafts(nextUnsaved);
      setPendingFiles(nextPendingFiles);
    }

    return {
      nextDrafts: mergeSelfRegistrationDrafts(serverDrafts, nextUnsaved),
      nextUnsaved,
      nextPendingFiles,
    };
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

  const persistDraft = async (
    updatedDrafts: RegistrationStepDrafts,
    completedStepNumber: number
  ): Promise<boolean> => {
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
        throw new Error(
          response?.message || 'The server did not confirm that your registration step was saved.'
        );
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

  const submitSimpleStep = async <K extends 'step1' | 'step2' | 'step3' | 'step7'>(
    stepKey: K,
    stepNumber: number,
    values: RegistrationStepDrafts[K]
  ) => {
    const updated = { ...drafts, [stepKey]: values };
    setUnsavedStepDrafts((prev) => ({ ...prev, [stepKey]: values }));
    if (await persistDraft(updated, stepNumber)) {
      goToStep(stepNumber + 1);
    }
  };

  const handleStepOneSubmit = (values: RegistrationStepDrafts['step1']) =>
    submitSimpleStep('step1', 1, values);

  const handleStepTwoSubmit = (values: RegistrationStepDrafts['step2']) =>
    submitSimpleStep('step2', 2, values);

  const handleStepTwoLiveChange = (values: LegalRegistrationFormValues) => {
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
  };

  const handleStepThreeSubmit = (values: RegistrationStepDrafts['step3']) =>
    submitSimpleStep('step3', 3, values);

  const submitStepWithUploadedDraft = async <K extends 'step4' | 'step5' | 'step6'>(
    stepKey: K,
    stepNumber: number,
    resolvedDraft: RegistrationStepDrafts[K]
  ) => {
    setPendingFiles((prev) => ({ ...prev, [stepKey]: {} }));
    const updated = { ...drafts, [stepKey]: resolvedDraft };
    setUnsavedStepDrafts((prev) => ({ ...prev, [stepKey]: resolvedDraft }));
    if (await persistDraft(updated, stepNumber)) {
      goToStep(stepNumber + 1);
    }
  };

  const handleStepFourSubmit = async (
    values: RegistrationStepDrafts['step4'],
    files: DirectorDocumentsFileMap
  ) => {
    const updatedStep4 = await prepareStepFourDraftWithUploads(values, files);
    if (updatedStep4) await submitStepWithUploadedDraft('step4', 4, updatedStep4);
  };

  const handleStepFiveSubmit = async (
    values: RegistrationStepDrafts['step5'],
    files: LogoDocumentsFileMap
  ) => {
    const updatedStep5 = await prepareStepFiveDraftWithUploads(values, files);
    if (updatedStep5) await submitStepWithUploadedDraft('step5', 5, updatedStep5);
  };

  const handleStepSixSubmit = async (
    values: RegistrationStepDrafts['step6'],
    files?: AddressLocationFileMap
  ) => {
    if (!values) return;
    setApiError(null);

    const step6Data = await prepareStepSixDraftWithUpload(values as AddressLocationFormValues, files);
    if (step6Data) await submitStepWithUploadedDraft('step6', 6, step6Data);
  };

  const handleStepSevenSubmit = (values: RegistrationStepDrafts['step7']) =>
    submitSimpleStep('step7', 7, values);

  const handleFinalSubmit = async () => {
    if (!activeFpcId || finalSubmitInFlightRef.current) return;

    const { nextDrafts, nextUnsaved, nextPendingFiles } = captureActiveStepToMemory();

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
      const serverErrors = mapServerErrorsToStepErrors(err, drafts);
      if (serverErrors.length > 0) {
        setSubmissionErrors(serverErrors);
        navigateToValidationError(serverErrors[0]);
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

  const navigateToDashboard = () => {
    navigate('/fpc/dashboard');
  };

  return {
    formRef,
    errorAlertRef,
    fpcDetails,
    fpcTitle: fpcDetails?.name || currentUser?.activeFpcName || 'FPC Registration',
    isLoading,
    isSubmittedOrApproved: isFpcRegistrationLocked(fpcDetails),
    isValidationBypassed,
    isSavingDraft,
    isSubmittingFinal,
    currentStep,
    drafts,
    pendingFiles,
    validationSummary,
    effectiveErrorsByStep,
    submissionErrors,
    setSubmissionErrors,
    validationTarget,
    statusMessage,
    apiError,
    setApiError,
    uploadQueue,
    handleStepNavigate,
    navigateToValidationError,
    handleStepOneSubmit,
    handleStepTwoSubmit,
    handleStepTwoLiveChange,
    handleStepThreeSubmit,
    handleStepFourSubmit,
    handleStepFiveSubmit,
    handleStepSixSubmit,
    handleStepSevenSubmit,
    handleFinalSubmit,
    handleSaveAndReturn,
    navigateToDashboard,
  };
}
