import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import type { WizardValidationError } from '../../../shared/forms/wizard/types';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import {
  useSubmitFarmerMutation,
  useAmendApprovedFarmerMutation,
} from '../api/farmersApi';
import { useSubmitSurveyMutation } from '../../farmer-surveys/api/farmerSurveysApi';
import {
  DEFAULT_SURVEY_SECTION_ID,
  SURVEY_SECTIONS,
} from '../../farmer-surveys/constants/surveySections';
import { FARMER_CONSENT_REQUIRED_MESSAGE } from '../schemas/farmerBankKyc.schema';
import { buildApprovedAmendmentPayload } from '../utils/farmerSubmissionMappers';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import type { FarmerRegistrationDrafts } from '../types/farmerWizard.types';
import {
  validateFarmerStep,
  validateCompleteFarmerRegistration,
} from '../services/farmerValidationService';
import type { FarmerIdentityDecision } from './useFarmerIdentityResolution';
import { useFarmerDraftSaver } from './useFarmerDraftSaver';
import { useFarmerBankStepContinue } from './useFarmerBankStepContinue';

const SURVEY_SECTION_ORDER = SURVEY_SECTIONS.map((section) => section.id);

export interface UseFarmerSubmissionOptions {
  farmerId: string | null;
  setFarmerId: (id: string) => void;
  personId: string | null;
  setPersonId: (id: string | null) => void;
  assignedMemberCode: string | null;
  setAssignedMemberCode: (code: string | null) => void;
  setMaskedAadhaarDisplay: (display: string) => void;
  primaryBankAccountId: string | null;
  setPrimaryBankAccountId: (id: string | null) => void;
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  surveyForm: UseFormReturn<SurveyFormValues>;
  identityDecision: FarmerIdentityDecision | null;
  isApproved: boolean;
  isEditMode: boolean;
  baselineSurveyId: string | null;
  setBaselineSurveyId: (id: string | null) => void;
  resolvedBaselineSurveyId: string | null;
  isOnline: boolean;
  saveOfflineDraft: () => Promise<boolean>;
  clearOfflineDraft: () => Promise<void>;
  setDraftSaveState: (state: AutoSaveState) => void;
  setDraftSavedAt: (time: string | undefined) => void;
  setStatusBanner: (banner: { tone: 'success' | 'danger' | 'warning'; text: string } | null) => void;
  goToStep: (step: number) => void;
  clearActiveTarget: () => void;
  navigateToError: (error: WizardValidationError, goToStep: (step: number) => void) => void;
  activeSectionId?: string;
  onSelectSection?: (sectionId: string) => void;
}

export function useFarmerSubmission(options: UseFarmerSubmissionOptions) {
  const {
    farmerId,
    personId,
    primaryBankAccountId,
    stepOneForm,
    surveyForm,
    isApproved,
    isEditMode,
    resolvedBaselineSurveyId,
    isOnline,
    setStatusBanner,
    setDraftSaveState,
    goToStep,
    clearActiveTarget,
    navigateToError,
    activeSectionId = DEFAULT_SURVEY_SECTION_ID,
    onSelectSection,
  } = options;

  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();

  const [submitFarmer, { isLoading: isSubmitting }] = useSubmitFarmerMutation();
  const [submitBaselineSurvey, { isLoading: isSubmittingSurvey }] = useSubmitSurveyMutation();
  const [amendApproved, { isLoading: isAmending }] = useAmendApprovedFarmerMutation();

  const { handleSaveDraft, handleFooterSaveDraft, buildDraftPayload, updateDraft, isSavingDraft } =
    useFarmerDraftSaver(options);

  const { handleBankStepContinue, setPrimaryBankAccount, isProcessingBankAccounts } =
    useFarmerBankStepContinue({
      farmerId,
      setFarmerId: options.setFarmerId,
      personId,
      setPersonId: options.setPersonId,
      setAssignedMemberCode: options.setAssignedMemberCode,
      setMaskedAadhaarDisplay: options.setMaskedAadhaarDisplay,
      primaryBankAccountId,
      setPrimaryBankAccountId: options.setPrimaryBankAccountId,
      stepOneForm,
      isApproved,
      buildDraftPayload,
      handleSaveDraft,
      updateDraft,
      clearOfflineDraft: options.clearOfflineDraft,
      setDraftSaveState,
      setDraftSavedAt: options.setDraftSavedAt,
      setStatusBanner,
    });

  const submitGuardRef = useRef(false);
  const nextGuardRef = useRef(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentError, setAmendmentError] = useState<string | undefined>(undefined);

  const handleWizardNext = useCallback(
    async (currentStep: number) => {
      if (nextGuardRef.current) return;
      nextGuardRef.current = true;
      setIsAdvancing(true);
      try {
        const drafts: FarmerRegistrationDrafts = {
          step1: stepOneForm.getValues(),
          step2: surveyForm.getValues(),
        };

        if (currentStep === 1) {
          const step1Errors = validateFarmerStep(1, drafts, { personId, primaryBankAccountId });
          if (step1Errors.length > 0) {
            setStatusBanner({ tone: 'danger', text: 'Please correct the highlighted Profile & contact fields.' });
            navigateToError(step1Errors[0], goToStep);
            return;
          }

          const pendingRows = stepOneForm.getValues('accounts') ?? [];
          let targetFarmerId = farmerId;
          if (pendingRows.length > 0) {
            const bankStepResult = await handleBankStepContinue();
            if (!bankStepResult.ok) return;
            targetFarmerId = bankStepResult.farmerId ?? targetFarmerId;
          } else if (!isApproved) {
            if (primaryBankAccountId && personId) {
              try {
                await setPrimaryBankAccount({ id: primaryBankAccountId, personId }).unwrap();
              } catch (err: unknown) {
                setStatusBanner({
                  tone: 'danger',
                  text: resolveErrorMessage(
                    err,
                    'Could not set the selected bank account as primary. Please try again.'
                  ),
                });
                setDraftSaveState('error');
                return;
              }
            }
            const saved = await handleSaveDraft({
              primaryBankAccountId,
              skipBaselineSurvey: true,
              deferRouteReplace: true,
            });
            if (!saved?.farmerId) return;
            targetFarmerId = saved.farmerId;
          }

          setStatusBanner(null);
          clearActiveTarget();
          if (!isEditMode && targetFarmerId) {
            navigate(`/fpc/farmers/${targetFarmerId}?step=2&section=${activeSectionId}`, { replace: true });
          } else {
            goToStep(2);
          }
          return;
        }

        if (currentStep === 2) {
          if (!isApproved) {
            const saved = await handleSaveDraft();
            if (!saved) return;
          }
          const currentIndex = SURVEY_SECTION_ORDER.indexOf(activeSectionId);
          if (onSelectSection && currentIndex >= 0 && currentIndex < SURVEY_SECTION_ORDER.length - 1) {
            const nextSectionId = SURVEY_SECTION_ORDER[currentIndex + 1];
            if (isOnline) setStatusBanner(null);
            clearActiveTarget();
            onSelectSection(nextSectionId);
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            return;
          }
          // Only Section 09 (or non-sectioned fallback) advances to Step 3 (Review & Submit).
          // Keep the offline "saved on this device" notice visible on the Review step.
          if (isOnline) setStatusBanner(null);
          clearActiveTarget();
          goToStep(3);
        }
      } finally {
        nextGuardRef.current = false;
        setIsAdvancing(false);
      }
    },
    [
      stepOneForm,
      surveyForm,
      farmerId,
      personId,
      primaryBankAccountId,
      isApproved,
      isEditMode,
      isOnline,
      handleBankStepContinue,
      handleSaveDraft,
      setPrimaryBankAccount,
      setDraftSaveState,
      setStatusBanner,
      navigate,
      navigateToError,
      goToStep,
      clearActiveTarget,
      activeSectionId,
      onSelectSection,
    ]
  );

  const runSubmitOrAmend = useCallback(async () => {
    setStatusBanner(null);

    // Final submission needs the server: offline the draft stays on this device.
    if (!isOnline) {
      setStatusBanner({
        tone: 'danger',
        text: 'You are offline. This registration is saved on this device — reconnect to submit it for approval.',
      });
      return;
    }

    // The farmer declaration is captured on this screen only, so it is checked here
    // (and the error is rendered next to the checkbox, not on an earlier step).
    if (!isApproved && !stepOneForm.getValues('consentAccepted')) {
      stepOneForm.setError('consentAccepted', {
        type: 'manual',
        message: FARMER_CONSENT_REQUIRED_MESSAGE,
      });
      setStatusBanner({ tone: 'danger', text: FARMER_CONSENT_REQUIRED_MESSAGE });
      return;
    }

    const drafts: FarmerRegistrationDrafts = {
      step1: stepOneForm.getValues(),
      step2: surveyForm.getValues(),
    };
    const step1 = stepOneForm.getValues();

    if (isApproved) {
      if (amendmentReason.trim().length < 5) {
        setAmendmentError('Please enter an Amendment Reason (at least 5 characters).');
        setStatusBanner({ tone: 'danger', text: 'Please enter an Amendment Reason (at least 5 characters).' });
        return;
      }
      setAmendmentError(undefined);
      const survey = surveyForm.getValues();
      try {
        await withPageLoading(
          () =>
            amendApproved({
              id: farmerId!,
              body: buildApprovedAmendmentPayload({
                amendmentReason,
                step1,
                survey,
                primaryBankAccountId,
              }),
            }).unwrap(),
          { message: 'Saving approved farmer amendment…' }
        );
        setAmendmentReason('');
        setStatusBanner({ tone: 'success', text: 'Approved farmer amended and audited.' });
      } catch (err: unknown) {
        setStatusBanner({ tone: 'danger', text: resolveErrorMessage(err, 'Amendment failed.') });
      }
      return;
    }

    const allErrors = validateCompleteFarmerRegistration(drafts, {
      personId,
      primaryBankAccountId,
      isApproved,
    });

    if (allErrors.length > 0) {
      const first = allErrors[0];
      setStatusBanner({ tone: 'danger', text: `Step ${first.step} (${first.stepTitle}): ${first.message}` });
      navigateToError(first, goToStep);
      return;
    }

    await withPageLoading(
      async () => {
        const pendingBankAccounts = stepOneForm.getValues('accounts') ?? [];
        if (pendingBankAccounts.length > 0) {
          const bankStepResult = await handleBankStepContinue();
          if (!bankStepResult.ok) return;
        }

        // Step 1: persist both drafts, including the accepted consent.
        const saved = await handleSaveDraft();
        const ensuredFarmerId = saved?.farmerId ?? farmerId;
        const ensuredSurveyId = saved?.surveyId ?? resolvedBaselineSurveyId;
        if (!ensuredFarmerId) return;
        if (!ensuredSurveyId) {
          setStatusBanner({
            tone: 'danger',
            text: 'The baseline survey draft could not be saved, so nothing was submitted. Retry to complete the registration.',
          });
          return;
        }

        // Step 2: submit and approve the baseline survey first. If this fails the farmer
        // record is untouched and remains a Draft.
        try {
          await submitBaselineSurvey({ surveyId: ensuredSurveyId, approveImmediately: true }).unwrap();
        } catch (err: unknown) {
          const failure = err as { status?: number; data?: { code?: string; errorCode?: string } };
          const code = failure.data?.errorCode ?? failure.data?.code;
          // Already approved (a previous attempt succeeded before its response was lost).
          if (code !== 'SURVEY_ALREADY_APPROVED') {
            setStatusBanner({
              tone: 'danger',
              text: resolveErrorMessage(
                err,
                'The baseline survey could not be approved, so the farmer registration was not submitted. Retry to complete it.'
              ),
            });
            return;
          }
        }

        // Step 3: submit and approve the farmer. The survey is already approved at this
        // point, so a failure here is recoverable: retrying resumes from this step.
        try {
          await submitFarmer({ id: ensuredFarmerId, directApprove: true }).unwrap();
        } catch (err: unknown) {
          const failure = err as { status?: number; data?: { code?: string } };
          if (failure.status !== 409 && failure.data?.code !== 'FARMER_ALREADY_APPROVED') {
            setStatusBanner({
              tone: 'danger',
              text: resolveErrorMessage(
                err,
                'The baseline survey is approved, but the farmer could not be approved. Retry to finish — nothing is duplicated.'
              ),
            });
            return;
          }
        }

        navigate(`/fpc/farmers/${ensuredFarmerId}/acknowledgement`, { replace: true });
      },
      { message: 'Submitting farmer registration…' }
    );
  }, [
    withPageLoading,
    stepOneForm,
    surveyForm,
    isApproved,
    amendmentReason,
    farmerId,
    primaryBankAccountId,
    personId,
    amendApproved,
    handleBankStepContinue,
    handleSaveDraft,
    submitFarmer,
    submitBaselineSurvey,
    navigate,
    setStatusBanner,
    navigateToError,
    goToStep,
    isOnline,
    resolvedBaselineSurveyId,
  ]);

  const handleSubmitOrAmend = useCallback(async () => {
    if (submitGuardRef.current) return;
    submitGuardRef.current = true;
    try {
      await runSubmitOrAmend();
    } finally {
      submitGuardRef.current = false;
    }
  }, [runSubmitOrAmend]);

  return {
    handleSaveDraft,
    handleFooterSaveDraft,
    handleBankStepContinue,
    handleWizardNext,
    handleSubmitOrAmend,
    amendmentReason,
    setAmendmentReason,
    amendmentError,
    isSaving: isSavingDraft || isAdvancing || isProcessingBankAccounts,
    isSubmittingFinal:
      isSubmitting || isAmending || isSubmittingSurvey || isProcessingBankAccounts,
  };
}
