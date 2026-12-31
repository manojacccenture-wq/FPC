import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { usePageLoading } from '../../../shared/loading';
import { useWizardNavigation, useWizardValidation } from '../../../shared/forms/wizard';
import { selectValidationEnabled } from '../../../shared/slices/demoValidationSlice';
import { VALIDATION_TOGGLE_ENABLED } from '../../../shared/config/env';
import { emitGlobalNotification } from '../../../shared/notifications/NotificationProvider';
import {
  useCompleteFpcInvitationMutation,
  useValidateFpcInvitationQuery,
} from '../api/fpcInvitationApi';
import { invitationApi } from '../api/invitation.api';
import { onboardingSyncService } from '../services/onboardingSyncService';
import {
  evaluateStepStatuses,
  mapServerErrorsToStepErrors,
  validateCompleteRegistration,
  type RegistrationPendingFiles,
} from '../services/registrationValidationService';
import {
  formatRegistrationError,
  type FormattedRegistrationError,
} from '../utils/registrationErrors';
import {
  applyInvitationStepOneDefaults,
  buildCompleteInvitationPayload,
  type InvitationRegistrationDrafts,
} from '../utils/invitationSubmissionMapper';
import { useInvitationDocumentUploads } from './useInvitationDocumentUploads';
import type { FpcRegistrationFormHandle } from '../components/registration-form/FpcRegistrationForm';
import type { LogoDocumentsFileMap } from '../components/FpcLogoDocumentsForm';
import type { DirectorDocumentsFileMap } from '../constants/documentTypes';
import type { AddressLocationFileMap } from '../utils/documentUpload';
import type {
  FpcAddressLocationFormData,
  FpcBoardOfDirectorsFormData,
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

/**
 * Orchestrates the 8-step invitation-based FPC onboarding wizard:
 * token validation, local/Dexie draft hydration, step-to-step capture,
 * staged document uploads, validation error navigation, and final submission.
 */
export function useFpcRegistrationWizard() {
  const [searchParams] = useSearchParams();
  const rawToken = searchParams.get('token') || '';
  const stepParam = Number(searchParams.get('step'));
  const activeToken = rawToken;

  const { data: validationResult, isLoading: isValidating } = useValidateFpcInvitationQuery(rawToken, {
    skip: !rawToken,
  });
  const [completeInvitation] = useCompleteFpcInvitationMutation();
  const { showPageLoading, withPageLoading } = usePageLoading();
  const formRef = useRef<FpcRegistrationFormHandle>(null);
  const finalSubmitInFlightRef = useRef(false);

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
  const [drafts, setDrafts] = useState<InvitationRegistrationDrafts>(() =>
    invitationApi.getAllDrafts(activeToken)
  );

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

  const {
    uploadQueue,
    prepareStepFourWithUploads,
    prepareStepFiveWithUploads,
    prepareStepSixWithUpload,
  } = useInvitationDocumentUploads({
    activeToken,
    getStepFiveDocumentIds: () => drafts.step5?.documentIds ?? {},
    onPartialStepFourSave: (step4) => setDrafts((prev) => ({ ...prev, step4 })),
    onPartialStepFiveSave: (step5) => setDrafts((prev) => ({ ...prev, step5 })),
  });

  const effectiveDrafts = useMemo(
    () => applyInvitationStepOneDefaults(drafts, validationResult),
    [drafts, validationResult]
  );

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

  const handleStepTwoLiveChange = (values: LegalRegistrationFormValues) => {
    const updated = { ...drafts, step2: values };
    setDrafts(updated);
    if (submissionErrors.some((e) => e.step === 2)) {
      const refreshed = evaluateStepStatuses(updated, { pendingFiles });
      setSubmissionErrors([
        ...submissionErrors.filter((e) => e.step !== 2),
        ...(refreshed.errorsByStep[2] ?? []),
      ]);
    }
  };

  const handleStepThreeSubmit = (values: FinancialInformationFormValues) =>
    runStep(3, () => invitationApi.submitStepThree(activeToken, values), values);

  const handleStepFourSubmit = async (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap
  ) => {
    setStepSuccessMessage(null);
    const savedStep = await prepareStepFourWithUploads(values, files);
    setPendingFiles((prev) => ({ ...prev, step4: {} }));
    await runStep(4, () => invitationApi.submitStepFour(activeToken, savedStep), savedStep);
  };

  const handleStepFiveSubmit = async (
    values: LogoDocumentsFormValues,
    files: LogoDocumentsFileMap
  ) => {
    setStepSuccessMessage(null);
    const savedStep = await prepareStepFiveWithUploads(values, files);
    setPendingFiles((prev) => ({ ...prev, step5: {} }));
    await runStep(5, () => invitationApi.submitStepFive(activeToken, savedStep), savedStep);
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

    const { nextDrafts, nextPendingFiles } = captureActiveStepToMemory();
    const latestEffectiveDrafts = {
      ...effectiveDrafts,
      ...nextDrafts,
      step1: {
        ...effectiveDrafts.step1,
        ...(nextDrafts.step1 ?? {}),
      },
    };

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
        const step1 = latestEffectiveDrafts.step1 || invitationApi.getStepOneData(activeToken);
        const step2 = nextDrafts.step2 || invitationApi.getStepTwoData(activeToken);
        const step3 = nextDrafts.step3 || invitationApi.getStepThreeData(activeToken);
        let step4 = nextDrafts.step4 || invitationApi.getStepFourData(activeToken);
        let step5 = nextDrafts.step5 || invitationApi.getStepFiveData(activeToken);
        let step6 = nextDrafts.step6 || invitationApi.getStepSixData(activeToken);
        const step7 = nextDrafts.step7 || invitationApi.getStepSevenData(activeToken);

        if (nextPendingFiles.step4 && Object.keys(nextPendingFiles.step4).length > 0 && step4) {
          step4 = await prepareStepFourWithUploads(
            step4 as BoardOfDirectorsFormValues,
            nextPendingFiles.step4
          );
          setPendingFiles((prev) => ({ ...prev, step4: {} }));
          setDrafts((prev) => ({ ...prev, step4 }));
          await invitationApi.submitStepFour(activeToken, step4 as FpcBoardOfDirectorsFormData);
        }

        if (nextPendingFiles.step5 && Object.keys(nextPendingFiles.step5).length > 0 && step5) {
          step5 = await prepareStepFiveWithUploads(
            step5 as LogoDocumentsFormValues,
            nextPendingFiles.step5
          );
          setPendingFiles((prev) => ({ ...prev, step5: {} }));
          setDrafts((prev) => ({ ...prev, step5 }));
          await invitationApi.submitStepFive(activeToken, step5);
        }

        if (nextPendingFiles.step6?.premisesPhoto && step6) {
          step6 = await prepareStepSixWithUpload(
            step6 as AddressLocationFormValues,
            nextPendingFiles.step6
          );
          setPendingFiles((prev) => ({ ...prev, step6: {} }));
          setDrafts((prev) => ({ ...prev, step6 }));
          await invitationApi.submitStepSix(activeToken, step6 as FpcAddressLocationFormData);
        }

        const payload = buildCompleteInvitationPayload({
          token: activeToken,
          step1,
          step2,
          step3,
          step4,
          step5,
          step6,
          step7,
        });

        const result = await onboardingSyncService.submitOnboarding(payload, (request) =>
          completeInvitation(request).unwrap()
        );

        if (result.queuedOffline) {
          setStepSuccessMessage(result.message || 'Saved offline successfully.');
        }
      }

      await invitationApi.submitFinalReview(activeToken);
      setIsSubmitted(true);
    } catch (err: unknown) {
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

  return {
    formRef,
    rawToken,
    activeToken,
    validationResult,
    isValidating,
    currentStep,
    drafts,
    pendingFiles,
    validationSummary,
    submissionErrors,
    typedValidationTarget,
    clearSubmissionErrors,
    isValidationBypassed,
    isFinalSubmitting,
    isSubmitted,
    setIsSubmitted,
    stepSuccessMessage,
    setStepSuccessMessage,
    finalApiError,
    setFinalApiError,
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
  };
}
