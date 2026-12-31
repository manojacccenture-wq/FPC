import { useCallback } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import {
  useCreateMemberBankAccountMutation,
  useSetPrimaryBankAccountMutation,
} from '../../identity/api/identityApi';
import { buildFarmerBankAccountPayload } from '../utils/farmerSubmissionMappers';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { FarmerDraftSaveOverrides, FarmerDraftSaveResult } from './useFarmerDraftSaver';
import type { useUpdateFarmerDraftMutation } from '../api/farmersApi';
import type { buildFarmerDraftPayload } from '../utils/farmerSubmissionMappers';

type UpdateFarmerDraftTrigger = ReturnType<typeof useUpdateFarmerDraftMutation>[0];
type FarmerDraftPayload = ReturnType<typeof buildFarmerDraftPayload>;

export interface UseFarmerBankStepContinueOptions {
  farmerId: string | null;
  setFarmerId: (id: string) => void;
  personId: string | null;
  setPersonId: (id: string | null) => void;
  setAssignedMemberCode: (code: string | null) => void;
  setMaskedAadhaarDisplay: (display: string) => void;
  primaryBankAccountId: string | null;
  setPrimaryBankAccountId: (id: string | null) => void;
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  isApproved: boolean;
  buildDraftPayload: (
    primaryBankAccountOverride?: string | null,
    personIdOverride?: string | null
  ) => FarmerDraftPayload;
  handleSaveDraft: (
    overrides?: FarmerDraftSaveOverrides
  ) => Promise<FarmerDraftSaveResult | null>;
  updateDraft: UpdateFarmerDraftTrigger;
  clearOfflineDraft: () => Promise<void>;
  setDraftSaveState: (state: AutoSaveState) => void;
  setDraftSavedAt: (time: string | undefined) => void;
  setStatusBanner: (banner: { tone: 'success' | 'danger' | 'warning'; text: string } | null) => void;
}

export function useFarmerBankStepContinue({
  farmerId,
  setFarmerId,
  personId,
  setPersonId,
  setAssignedMemberCode,
  setMaskedAadhaarDisplay,
  primaryBankAccountId,
  setPrimaryBankAccountId,
  stepOneForm,
  isApproved,
  buildDraftPayload,
  handleSaveDraft,
  updateDraft,
  clearOfflineDraft,
  setDraftSaveState,
  setDraftSavedAt,
  setStatusBanner,
}: UseFarmerBankStepContinueOptions) {
  const { withPageLoading } = usePageLoading();
  const [createBankAccount, { isLoading: isCreatingBankAccount }] =
    useCreateMemberBankAccountMutation();
  const [setPrimaryBankAccount, { isLoading: isSettingPrimary }] =
    useSetPrimaryBankAccountMutation();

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
          const account: { id: string } = await createBankAccount(
            buildFarmerBankAccountPayload(activePersonId!, row, shouldBePrimary)
          ).unwrap();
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

  return {
    handleBankStepContinue,
    setPrimaryBankAccount,
    isProcessingBankAccounts: isCreatingBankAccount || isSettingPrimary,
  };
}
