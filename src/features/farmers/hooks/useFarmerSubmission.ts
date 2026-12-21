import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import type { WizardValidationError } from '../../../shared/forms/wizard/types';
import { formatDateToISO } from '../../../shared/utils/date';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import {
  useCreateFarmerDraftMutation,
  useUpdateFarmerDraftMutation,
  useSubmitFarmerMutation,
  useAmendApprovedFarmerMutation,
} from '../api/farmersApi';
import {
  useCreateMemberBankAccountMutation,
  useSetPrimaryBankAccountMutation,
} from '../../identity/api/identityApi';
import { useSubmitSurveyMutation } from '../../farmer-surveys/api/farmerSurveysApi';
import { useSurveyDraftSaver } from '../../farmer-surveys/hooks/useSurveyDraftSaver';
import {
  DEFAULT_SURVEY_SECTION_ID,
  SURVEY_SECTIONS,
} from '../../farmer-surveys/constants/surveySections';

const SURVEY_SECTION_ORDER = SURVEY_SECTIONS.map((section) => section.id);
import {
  FARMER_BANK_ACCOUNT_TYPE,
  FARMER_CONSENT_REQUIRED_MESSAGE,
} from '../schemas/farmerBankKyc.schema';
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
  clearOfflineDraft,
  setDraftSaveState,
  setDraftSavedAt,
  setStatusBanner,
  goToStep,
  clearActiveTarget,
  navigateToError,
  setBaselineSurveyId,
  activeSectionId = DEFAULT_SURVEY_SECTION_ID,
  onSelectSection,
}: UseFarmerSubmissionOptions) {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();

  const [createDraft, { isLoading: isCreating }] = useCreateFarmerDraftMutation();
  const [updateDraft, { isLoading: isUpdating }] = useUpdateFarmerDraftMutation();
  const [submitFarmer, { isLoading: isSubmitting }] = useSubmitFarmerMutation();
  const [submitBaselineSurvey, { isLoading: isSubmittingSurvey }] = useSubmitSurveyMutation();
  const [amendApproved, { isLoading: isAmending }] = useAmendApprovedFarmerMutation();
  const [createBankAccount, { isLoading: isCreatingBankAccount }] = useCreateMemberBankAccountMutation();
  const [setPrimaryBankAccount, { isLoading: isSettingPrimary }] = useSetPrimaryBankAccountMutation();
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
        stateCode: survey.stateCode ?? null,
        districtCode: survey.districtCode ?? null,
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

  /**
   * Survey values carrying the wizard's single consent. Both the farmer and the baseline
   * survey payloads always receive the exact same accepted value.
   */
  const buildSurveyValues = useCallback(
    (): SurveyFormValues => ({
      ...surveyForm.getValues(),
      consentAccepted: stepOneForm.getValues('consentAccepted'),
    }),
    [surveyForm, stepOneForm]
  );

  const handleSaveDraft = useCallback(
    async (
      overrides?: {
        primaryBankAccountId?: string | null;
        skipBaselineSurvey?: boolean;
        deferRouteReplace?: boolean;
      }
    ): Promise<{ farmerId: string | null; surveyId: string | null; personId: string | null } | null> => {
      if (saveDraftGuardRef.current) return null;
      saveDraftGuardRef.current = true;
      try {
        return await withPageLoading(
          async () => {
            setStatusBanner(null);
            setDraftSaveState('saving');

        const payload = buildDraftPayload(overrides?.primaryBankAccountId);

        // Local snapshot first: it survives a refresh/lost connection at any later step.
        await saveOfflineDraft();

        if (!isOnline) {
          setStatusBanner({
            tone: 'warning',
            text: 'Offline: the farmer and baseline survey drafts are saved on this device (Aadhaar and bank account numbers are never stored offline). Reconnect and submit to sync them.',
          });
          setDraftSaveState('sync_pending');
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
          if (!isEditMode && !overrides?.deferRouteReplace) {
            navigate(`/fpc/farmers/${saved.id}`, { replace: true });
          }
        } catch (err: unknown) {
          const message = resolveErrorMessage(err, 'Failed to save farmer draft.');
          setStatusBanner({ tone: 'danger', text: message });
          if (message.toLowerCase().includes('aadhaar')) {
            stepOneForm.setError('aadhaarNumber', { type: 'manual', message });
          }
          setDraftSaveState('error');
          return null;
        }

        if (overrides?.skipBaselineSurvey) {
          setDraftSaveState('saved_server');
          setDraftSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
          return { farmerId: savedFarmerId, surveyId: resolvedBaselineSurveyId, personId: savedPersonId };
        }

        try {
          const savedSurvey = await saveBaselineDraft({
            farmerId: savedFarmerId,
            values: buildSurveyValues(),
            surveyId: resolvedBaselineSurveyId,
          });
          setBaselineSurveyId(savedSurvey.id);
          // Both drafts are now on the server: the local snapshot is no longer needed.
          await clearOfflineDraft();
          setStatusBanner({ tone: 'success', text: 'Farmer draft and baseline survey draft saved.' });
          setDraftSaveState('saved_server');
          setDraftSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
          return { farmerId: savedFarmerId, surveyId: savedSurvey.id, personId: savedPersonId };
        } catch (err: unknown) {
          const code = (err as { data?: { code?: string; errorCode?: string } })?.data;
          const errorCode = code?.errorCode ?? code?.code;
          // An already approved/locked survey is final, not a failure: the draft is intact.
          if (errorCode === 'SURVEY_LOCKED' || errorCode === 'SURVEY_ALREADY_APPROVED') {
            await clearOfflineDraft();
            setDraftSaveState('saved_server');
            return {
              farmerId: savedFarmerId,
              surveyId: resolvedBaselineSurveyId,
              personId: savedPersonId,
            };
          }
          setStatusBanner({
            tone: 'danger',
            text: resolveErrorMessage(
              err,
              'Farmer draft saved, but the baseline survey could not be saved. Retry to complete it.'
            ),
          });
          setDraftSaveState('error');
          return { farmerId: savedFarmerId, surveyId: null, personId: savedPersonId };
        }
          },
          { message: 'Saving draft…' }
        );
      } finally {
        saveDraftGuardRef.current = false;
      }
    },
    [
      withPageLoading,
      buildDraftPayload,
      buildSurveyValues,
      clearOfflineDraft,
      saveOfflineDraft,
      isOnline,
      stepOneForm,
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

  const handleBankStepContinue = useCallback(async (): Promise<{
    ok: boolean;
    farmerId: string | null;
  }> => {
    return withPageLoading(async () => {
      setStatusBanner(null);
      const rows = stepOneForm.getValues('accounts') ?? [];

      let selectedBankAccountId = primaryBankAccountId;
      if (!selectedBankAccountId && rows.length === 0) {
        setStatusBanner({
          tone: 'danger',
          text: 'Add at least one bank account and select the account payments should use.',
        });
        return { ok: false, farmerId };
      }

      let activePersonId = personId;
      let targetFarmerId = farmerId;
      if (rows.length > 0 && !activePersonId) {
        // Defer route replacement until bank creation & primary selection finish so
        // FarmerWizardPage does not unmount and wipe in-flight Step 1 state.
        const createdDraft = await handleSaveDraft({
          skipBaselineSurvey: true,
          deferRouteReplace: true,
        });
        if (!createdDraft?.farmerId) {
          return { ok: false, farmerId: null };
        }
        activePersonId = createdDraft.personId ?? null;
        targetFarmerId = createdDraft.farmerId;
        if (!activePersonId) {
          setStatusBanner({
            tone: 'danger',
            text: 'Link and save the farmer identity in Step 1 before adding bank accounts.',
          });
          return { ok: false, farmerId: targetFarmerId };
        }
      }

      let newlyCreatedPrimaryId: string | null = null;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        try {
          const shouldBePrimary: boolean = newlyCreatedPrimaryId === null;
          const account: { id: string } = await createBankAccount({
            personId: activePersonId!,
            accountHolderName: row.accountHolderName.trim(),
            accountNumber: row.accountNumber.trim(),
            ifscCode: row.ifscCode.trim().toUpperCase(),
            bankName: row.bankName.trim(),
            branchName: row.branchName.trim() || null,
            accountType: FARMER_BANK_ACCOUNT_TYPE,
            isPrimary: shouldBePrimary,
          }).unwrap();
          if (shouldBePrimary) {
            newlyCreatedPrimaryId = account.id;
            selectedBankAccountId = account.id;
            setPrimaryBankAccountId(account.id);
          }
        } catch (err: unknown) {
          // Retain only unsaved rows so retrying never duplicates already-created accounts.
          stepOneForm.setValue('accounts', rows.slice(index), { shouldDirty: true });
          setStatusBanner({
            tone: 'danger',
            text: `Bank account ${index + 1}: ${resolveErrorMessage(err, 'could not be saved.')}`,
          });
          setDraftSaveState('error');
          return { ok: false, farmerId: targetFarmerId };
        }
      }

      if (rows.length > 0) {
        stepOneForm.setValue('accounts', [], { shouldDirty: false });
      }

      if (!selectedBankAccountId) {
        setStatusBanner({
          tone: 'danger',
          text: 'Select a primary bank account before continuing to the Baseline Survey.',
        });
        setDraftSaveState('error');
        return { ok: false, farmerId: targetFarmerId };
      }

      // If we are using an existing (not just-created) account, explicitly persist it as Primary.
      if (!newlyCreatedPrimaryId && activePersonId) {
        try {
          await setPrimaryBankAccount({
            id: selectedBankAccountId,
            personId: activePersonId,
          }).unwrap();
        } catch (err: unknown) {
          setStatusBanner({
            tone: 'danger',
            text: resolveErrorMessage(
              err,
              'The bank account was saved, but it could not be set as the primary account. Please try again.'
            ),
          });
          setDraftSaveState('error');
          return { ok: false, farmerId: targetFarmerId };
        }
      }

      setPrimaryBankAccountId(selectedBankAccountId);

      if (!isApproved) {
        if (!targetFarmerId) {
          const saved = await handleSaveDraft({
            primaryBankAccountId: selectedBankAccountId,
            skipBaselineSurvey: true,
            deferRouteReplace: true,
          });
          if (!saved?.farmerId) {
            return { ok: false, farmerId: null };
          }
          targetFarmerId = saved.farmerId;
        } else {
          try {
            const updatedFarmer = await updateDraft({
              id: targetFarmerId,
              body: buildDraftPayload(selectedBankAccountId, activePersonId),
            }).unwrap();
            setFarmerId(updatedFarmer.id);
            setPersonId(updatedFarmer.personId ?? activePersonId);
            if (updatedFarmer.memberCode) {
              setAssignedMemberCode(updatedFarmer.memberCode);
            }
            setMaskedAadhaarDisplay(updatedFarmer.maskedAadhaar);
            await clearOfflineDraft();
            setDraftSaveState('saved_server');
            setDraftSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
          } catch (err: unknown) {
            setStatusBanner({
              tone: 'danger',
              text: resolveErrorMessage(
                err,
                'Failed to link primary bank account to the farmer profile. Please retry.'
              ),
            });
            setDraftSaveState('error');
            return { ok: false, farmerId: targetFarmerId };
          }
        }
      }

      return { ok: true, farmerId: targetFarmerId };
    }, { message: 'Saving bank details & draft…' });
  }, [
    withPageLoading,
    stepOneForm,
    primaryBankAccountId,
    personId,
    farmerId,
    handleSaveDraft,
    createBankAccount,
    setPrimaryBankAccount,
    setPrimaryBankAccountId,
    setFarmerId,
    setPersonId,
    setAssignedMemberCode,
    setMaskedAadhaarDisplay,
    isApproved,
    setStatusBanner,
    updateDraft,
    buildDraftPayload,
    clearOfflineDraft,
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
                stateCode: survey.stateCode ?? null,
                districtCode: survey.districtCode ?? null,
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
    isSaving: isCreating || isUpdating || isAdvancing || isCreatingBankAccount || isSettingPrimary,
    isSubmittingFinal: isSubmitting || isAmending || isSubmittingSurvey || isCreatingBankAccount || isSettingPrimary,
  };
}
