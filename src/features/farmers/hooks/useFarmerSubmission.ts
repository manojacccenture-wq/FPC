import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import type { WizardValidationError } from '../../../shared/forms/wizard/types';
import { formatDateToISO } from '../../../shared/utils/date';
import {
  useCreateFarmerDraftMutation,
  useUpdateFarmerDraftMutation,
  useSubmitFarmerMutation,
  useAmendApprovedFarmerMutation,
} from '../api/farmersApi';
import { useCreateMemberBankAccountMutation } from '../../identity/api/identityApi';
import { useSubmitSurveyMutation } from '../../farmer-surveys/api/farmerSurveysApi';
import { useSurveyDraftSaver } from '../../farmer-surveys/hooks/useSurveyDraftSaver';
import { toSurveyDraftPayload } from '../../farmer-surveys/services/surveyFormMapper';
import { FARMER_BANK_ACCOUNT_TYPE } from '../schemas/farmerBankKyc.schema';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import type { FarmerRegistrationDrafts } from '../types/farmerWizard.types';
import {
  validateFarmerStep,
  validateCompleteFarmerRegistration,
} from '../services/farmerValidationService';
import type { FarmerIdentityDecision } from './useFarmerIdentityResolution';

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
  saveOfflineDraft: (payload: Record<string, unknown>, surveyPayload: Record<string, unknown>) => Promise<boolean>;
  setDraftSaveState: (state: AutoSaveState) => void;
  setDraftSavedAt: (time: string | undefined) => void;
  setStatusBanner: (banner: { tone: 'success' | 'danger' | 'warning'; text: string } | null) => void;
  goToStep: (step: number) => void;
  clearActiveTarget: () => void;
  navigateToError: (error: WizardValidationError, goToStep: (step: number) => void) => void;
}

export function useFarmerSubmission({
  farmerId,
  setFarmerId,
  personId,
  setPersonId,
  setAssignedMemberCode,
  setMaskedAadhaarDisplay,
  primaryBankAccountId,
  setPrimaryBankAccountId,
  stepOneForm,
  surveyForm,
  identityDecision,
  isApproved,
  isEditMode,
  resolvedBaselineSurveyId,
  isOnline,
  saveOfflineDraft,
  setDraftSaveState,
  setDraftSavedAt,
  setStatusBanner,
  goToStep,
  clearActiveTarget,
  navigateToError,
  setBaselineSurveyId,
}: UseFarmerSubmissionOptions) {
  const navigate = useNavigate();

  const [createDraft, { isLoading: isCreating }] = useCreateFarmerDraftMutation();
  const [updateDraft, { isLoading: isUpdating }] = useUpdateFarmerDraftMutation();
  const [submitFarmer, { isLoading: isSubmitting }] = useSubmitFarmerMutation();
  const [submitBaselineSurvey, { isLoading: isSubmittingSurvey }] = useSubmitSurveyMutation();
  const [amendApproved, { isLoading: isAmending }] = useAmendApprovedFarmerMutation();
  const [createBankAccount, { isLoading: isCreatingBankAccount }] = useCreateMemberBankAccountMutation();
  const { saveDraft: saveBaselineDraft } = useSurveyDraftSaver();

  const submitGuardRef = useRef(false);
  const nextGuardRef = useRef(false);
  const saveDraftGuardRef = useRef(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentError, setAmendmentError] = useState<string | undefined>(undefined);

  const buildDraftPayload = useCallback(
    (primaryBankAccountOverride?: string | null, personIdOverride?: string | null) => {
      const step1 = stepOneForm.getValues();
      const survey = surveyForm.getValues();
      const resolvedPersonId = personIdOverride === undefined ? personId : personIdOverride;
      return {
        personId: resolvedPersonId,
        serialNo: survey.serialNo.trim() || null,
        fullName: step1.fullName.trim(),
        fatherOrSpouseName: step1.fatherOrSpouseName.trim() || null,
        mobileNumber: step1.mobileNumber.trim(),
        aadhaarNumber: resolvedPersonId && !step1.aadhaarNumber.trim() ? null : step1.aadhaarNumber.trim() || null,
        dateOfBirth: formatDateToISO(step1.dateOfBirth) ?? null,
        gender: step1.gender || null,
        socialCategory: step1.socialCategory || null,
        occupation: step1.occupation || null,
        state: survey.state.trim() || null,
        district: survey.district.trim() || null,
        unitName: survey.unitName.trim() || null,
        blockName: survey.blockName.trim() || null,
        gramPanchayat: survey.gramPanchayat.trim() || null,
        village: survey.village.trim(),
        pinCode: survey.pinCode.trim() || null,
        typeOfFarmer: survey.farmerType.trim() || null,
        totalLandAcres: Number(survey.totalLandAcres) || 0,
        shareCount: 0,
        primaryBankAccountId:
          primaryBankAccountOverride === undefined ? primaryBankAccountId : primaryBankAccountOverride,
        consentAccepted: step1.consentAccepted,
        confirmation: identityDecision,
      };
    },
    [personId, stepOneForm, surveyForm, primaryBankAccountId, identityDecision]
  );

  const handleSaveDraft = useCallback(
    async (
      overrides?: { primaryBankAccountId?: string | null; skipBaselineSurvey?: boolean }
    ): Promise<{ farmerId: string | null; surveyId: string | null; personId: string | null } | null> => {
      if (saveDraftGuardRef.current) return null;
      saveDraftGuardRef.current = true;
      try {
        setStatusBanner(null);
        setDraftSaveState('saving');

        const payload = buildDraftPayload(overrides?.primaryBankAccountId);
        const surveyPayload = toSurveyDraftPayload(surveyForm.getValues()) as unknown as Record<string, unknown>;

        await saveOfflineDraft(payload, surveyPayload);

        if (!isOnline) {
          setStatusBanner({
            tone: 'warning',
            text: 'Offline mode: farmer draft and baseline survey draft queued in Dexie IndexedDB (Aadhaar excluded for security).',
          });
          return { farmerId, surveyId: resolvedBaselineSurveyId, personId };
        }

        let savedFarmerId: string;
        let savedPersonId: string | null;
        try {
          const saved = farmerId
            ? await updateDraft({ id: farmerId, body: payload }).unwrap()
            : await createDraft(payload).unwrap();
          savedFarmerId = saved.id;
          savedPersonId = saved.personId ?? null;
          setFarmerId(saved.id);
          setPersonId(saved.personId ?? null);
          if (saved.memberCode) {
            setAssignedMemberCode(saved.memberCode);
          }
          setMaskedAadhaarDisplay(saved.maskedAadhaar);
          if (!isEditMode) {
            navigate(`/fpc/farmers/${saved.id}`, { replace: true });
          }
        } catch (err: unknown) {
          const detail = (err as { data?: { detail?: string } })?.data?.detail;
          const message = detail ?? 'Failed to save farmer draft.';
          setStatusBanner({ tone: 'danger', text: message });
          if (detail && detail.toLowerCase().includes('aadhaar')) {
            stepOneForm.setError('aadhaarNumber', { type: 'manual', message: detail });
          }
          setDraftSaveState('error');
          return null;
        }

        if (overrides?.skipBaselineSurvey) {
          return { farmerId: savedFarmerId, surveyId: resolvedBaselineSurveyId, personId: savedPersonId };
        }

        try {
          const savedSurvey = await saveBaselineDraft({
            farmerId: savedFarmerId,
            values: surveyForm.getValues(),
            surveyId: resolvedBaselineSurveyId,
          });
          setBaselineSurveyId(savedSurvey.id);
          setStatusBanner({ tone: 'success', text: 'Farmer draft and baseline survey draft saved.' });
          setDraftSaveState('saved_server');
          setDraftSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
          return { farmerId: savedFarmerId, surveyId: savedSurvey.id, personId: savedPersonId };
        } catch (err: unknown) {
          const detail = (err as { data?: { detail?: string } })?.data?.detail;
          setStatusBanner({
            tone: 'danger',
            text: detail ?? 'Farmer draft saved, but the baseline survey could not be saved. Retry to complete it.',
          });
          setDraftSaveState('error');
          return { farmerId: savedFarmerId, surveyId: null, personId: savedPersonId };
        }
      } finally {
        saveDraftGuardRef.current = false;
      }
    },
    [
      buildDraftPayload,
      surveyForm,
      saveOfflineDraft,
      isOnline,
      farmerId,
      resolvedBaselineSurveyId,
      personId,
      updateDraft,
      createDraft,
      saveBaselineDraft,
      setStatusBanner,
      setDraftSaveState,
      setFarmerId,
      setPersonId,
      setAssignedMemberCode,
      setMaskedAadhaarDisplay,
      isEditMode,
      navigate,
      setBaselineSurveyId,
      setDraftSavedAt,
    ]
  );

  const handleFooterSaveDraft = useCallback(async () => {
    const saved = await handleSaveDraft();
    if (saved?.farmerId) {
      navigate('/fpc/farmers');
    }
  }, [handleSaveDraft, navigate]);

  const handleBankStepContinue = useCallback(async (): Promise<boolean> => {
    setStatusBanner(null);
    const rows = stepOneForm.getValues('accounts') ?? [];

    let selectedBankAccountId = primaryBankAccountId;
    if (!selectedBankAccountId && rows.length === 0) {
      setStatusBanner({
        tone: 'danger',
        text: 'Add at least one bank account and select the account payments should use.',
      });
      return false;
    }

    let activePersonId = personId;
    let createdDraftFarmerId: string | null = null;
    if (rows.length > 0 && !activePersonId) {
      const createdDraft = await handleSaveDraft({ skipBaselineSurvey: true });
      activePersonId = createdDraft?.personId ?? null;
      createdDraftFarmerId = createdDraft?.farmerId ?? null;
      if (!activePersonId) {
        setStatusBanner({
          tone: 'danger',
          text: 'Link and save the farmer identity in Step 1 before adding bank accounts.',
        });
        return false;
      }
    }

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      try {
        const account = await createBankAccount({
          personId: activePersonId!,
          accountHolderName: row.accountHolderName.trim(),
          accountNumber: row.accountNumber.trim(),
          ifscCode: row.ifscCode.trim().toUpperCase(),
          bankName: row.bankName.trim(),
          branchName: row.branchName.trim() || null,
          accountType: FARMER_BANK_ACCOUNT_TYPE,
          isPrimary: !selectedBankAccountId,
        }).unwrap();
        if (!selectedBankAccountId) {
          selectedBankAccountId = account.id;
          setPrimaryBankAccountId(account.id);
        }
      } catch (err: unknown) {
        stepOneForm.setValue('accounts', rows.slice(index), { shouldDirty: true });
        setStatusBanner({
          tone: 'danger',
          text: `Bank account ${index + 1}: ${(err as { data?: { detail?: string } })?.data?.detail ?? 'could not be saved.'}`,
        });
        return false;
      }
    }

    if (selectedBankAccountId) setPrimaryBankAccountId(selectedBankAccountId);
    if (rows.length > 0) stepOneForm.setValue('accounts', [], { shouldDirty: true });

    if (!isApproved) {
      if (createdDraftFarmerId) {
        // Initial draft was just created/updated to obtain personId; update only primaryBankAccountId & save baseline once.
        try {
          if (selectedBankAccountId) {
            await updateDraft({
              id: createdDraftFarmerId,
              body: buildDraftPayload(selectedBankAccountId, activePersonId),
            }).unwrap();
          }
          const savedSurvey = await saveBaselineDraft({
            farmerId: createdDraftFarmerId,
            values: surveyForm.getValues(),
            surveyId: resolvedBaselineSurveyId,
          });
          setBaselineSurveyId(savedSurvey.id);
          setStatusBanner({ tone: 'success', text: 'Farmer draft and baseline survey draft saved.' });
          setDraftSaveState('saved_server');
          setDraftSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
        } catch (err: unknown) {
          const detail = (err as { data?: { detail?: string } })?.data?.detail;
          setStatusBanner({
            tone: 'danger',
            text: detail ?? 'Failed to link primary bank account or save baseline survey.',
          });
          setDraftSaveState('error');
          return false;
        }
      } else {
        const saved = await handleSaveDraft({ primaryBankAccountId: selectedBankAccountId });
        if (!saved) return false;
      }
    }

    return true;
  }, [
    stepOneForm,
    primaryBankAccountId,
    personId,
    handleSaveDraft,
    createBankAccount,
    setPrimaryBankAccountId,
    isApproved,
    setStatusBanner,
    updateDraft,
    buildDraftPayload,
    saveBaselineDraft,
    surveyForm,
    resolvedBaselineSurveyId,
    setBaselineSurveyId,
    setDraftSaveState,
    setDraftSavedAt,
  ]);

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
          if (pendingRows.length > 0) {
            const bankStepSaved = await handleBankStepContinue();
            if (!bankStepSaved) return;
          } else if (!isApproved) {
            const saved = await handleSaveDraft();
            if (!saved) return;
          }

          setStatusBanner(null);
          clearActiveTarget();
          goToStep(2);
          return;
        }

        if (currentStep === 2) {
          if (!isApproved) {
            const saved = await handleSaveDraft();
            if (!saved) return;
          }
          setStatusBanner(null);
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
      personId,
      primaryBankAccountId,
      isApproved,
      handleBankStepContinue,
      handleSaveDraft,
      setStatusBanner,
      navigateToError,
      goToStep,
      clearActiveTarget,
    ]
  );

  const runSubmitOrAmend = useCallback(async () => {
    setStatusBanner(null);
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
        await amendApproved({
          id: farmerId!,
          body: {
            amendmentReason: amendmentReason.trim(),
            serialNo: survey.serialNo.trim() || null,
            fullName: step1.fullName.trim(),
            fatherOrSpouseName: step1.fatherOrSpouseName.trim() || null,
            mobileNumber: step1.mobileNumber.trim(),
            dateOfBirth: formatDateToISO(step1.dateOfBirth) ?? null,
            gender: step1.gender || null,
            socialCategory: step1.socialCategory || null,
            occupation: step1.occupation || null,
            state: survey.state.trim() || null,
            district: survey.district.trim() || null,
            unitName: survey.unitName.trim() || null,
            blockName: survey.blockName.trim() || null,
            gramPanchayat: survey.gramPanchayat.trim() || null,
            village: survey.village.trim(),
            pinCode: survey.pinCode.trim() || null,
            typeOfFarmer: survey.farmerType.trim() || null,
            totalLandAcres: Number(survey.totalLandAcres) || 0,
            shareCount: 0,
            primaryBankAccountId,
          },
        }).unwrap();
        setAmendmentReason('');
        setStatusBanner({ tone: 'success', text: 'Approved farmer amended and audited.' });
      } catch (err: unknown) {
        setStatusBanner({ tone: 'danger', text: (err as { data?: { detail?: string } })?.data?.detail ?? 'Amendment failed.' });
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

    const pendingBankAccounts = stepOneForm.getValues('accounts') ?? [];
    if (pendingBankAccounts.length > 0) {
      const bankStepSaved = await handleBankStepContinue();
      if (!bankStepSaved) return;
    }

    const saved = await handleSaveDraft();
    const ensuredId = saved?.farmerId ?? farmerId;
    if (!ensuredId) return;

    try {
      await submitFarmer({ id: ensuredId, directApprove: true }).unwrap();
    } catch (err: unknown) {
      const failure = err as { status?: number; data?: { code?: string; detail?: string } };
      if (failure.status !== 409 && failure.data?.code !== 'FARMER_ALREADY_APPROVED') {
        setStatusBanner({ tone: 'danger', text: failure.data?.detail ?? 'Submission failed.' });
        return;
      }
    }

    if (saved?.surveyId) {
      try {
        await submitBaselineSurvey({ surveyId: saved.surveyId, approveImmediately: true }).unwrap();
      } catch (err: unknown) {
        const detail = (err as { data?: { detail?: string } })?.data?.detail;
        setStatusBanner({
          tone: 'danger',
          text: detail ?? 'Farmer was approved but the baseline survey could not be approved. Retry to lock it.',
        });
        return;
      }
    }

    navigate(`/fpc/farmers/${ensuredId}/acknowledgement`, { replace: true });
  }, [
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
    isSaving: isCreating || isUpdating || isAdvancing,
    isSubmittingFinal: isSubmitting || isAmending || isSubmittingSurvey || isCreatingBankAccount,
  };
}
