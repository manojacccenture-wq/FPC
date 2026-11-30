import { useState, useEffect, useCallback } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import {
  saveSafeOfflineFormDraft,
  loadSafeOfflineFormDraft,
  queueSafeOfflineMutation,
} from '../services/farmerOfflineDrafts';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';

export interface UseFarmerDraftPersistenceOptions {
  isEditMode: boolean;
  activeFpcId: string | null;
  userId?: string | null;
  farmerId: string | null;
  resolvedBaselineSurveyId: string | null;
  isOnline: boolean;
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  surveyForm: UseFormReturn<SurveyFormValues>;
  setAssignedMemberCode: (code: string | null) => void;
}

export function useFarmerDraftPersistence({
  isEditMode,
  activeFpcId,
  userId,
  farmerId,
  resolvedBaselineSurveyId,
  isOnline,
  stepOneForm,
  surveyForm,
  setAssignedMemberCode,
}: UseFarmerDraftPersistenceOptions) {
  const [draftSaveState, setDraftSaveState] = useState<AutoSaveState>('idle');
  const [draftSavedAt, setDraftSavedAt] = useState<string | undefined>(undefined);

  // Load safe non-PII Dexie draft when starting a new offline-capable draft
  useEffect(() => {
    if (isEditMode || !activeFpcId || !userId) return;
    let cancelled = false;

    loadSafeOfflineFormDraft(activeFpcId, userId, 'farmer_new').then((saved) => {
      if (cancelled || !saved) return;
      if (typeof saved.fullName === 'string' && saved.fullName) {
        stepOneForm.setValue('fullName', saved.fullName, { shouldDirty: true });
      }
      if (typeof saved.memberCode === 'string' && saved.memberCode) {
        setAssignedMemberCode(saved.memberCode);
      }
      if (typeof saved.village === 'string' && saved.village) {
        surveyForm.setValue('village', saved.village, { shouldDirty: true });
      }
      if (typeof saved.unitName === 'string' && saved.unitName) {
        surveyForm.setValue('unitName', saved.unitName, { shouldDirty: true });
      }
      if (typeof saved.typeOfFarmer === 'string' && saved.typeOfFarmer) {
        surveyForm.setValue('farmerType', saved.typeOfFarmer, { shouldDirty: true });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, activeFpcId, userId, stepOneForm, surveyForm, setAssignedMemberCode]);

  const saveOfflineDraft = useCallback(
    async (
      payload: Record<string, unknown>,
      surveyPayload: Record<string, unknown>
    ): Promise<boolean> => {
      if (!activeFpcId || !userId) return false;

      const offlineSurveyKey = `survey:baseline:${farmerId ?? 'new'}`;
      await saveSafeOfflineFormDraft(activeFpcId, userId, farmerId ?? 'farmer_new', payload);
      await saveSafeOfflineFormDraft(activeFpcId, userId, offlineSurveyKey, surveyPayload);

      if (!isOnline) {
        await queueSafeOfflineMutation({
          fpcId: activeFpcId,
          userId,
          entityType: 'farmer',
          entityId: farmerId ?? 'new',
          operation: farmerId ? 'UPDATE' : 'INSERT',
          payload,
        });
        await queueSafeOfflineMutation({
          fpcId: activeFpcId,
          userId,
          entityType: 'baseline',
          entityId: resolvedBaselineSurveyId ?? 'new',
          operation: resolvedBaselineSurveyId ? 'UPDATE' : 'INSERT',
          payload: surveyPayload,
        });
        setDraftSaveState('sync_pending');
        return true;
      }

      return false;
    },
    [activeFpcId, userId, farmerId, resolvedBaselineSurveyId, isOnline]
  );

  return {
    draftSaveState,
    setDraftSaveState,
    draftSavedAt,
    setDraftSavedAt,
    saveOfflineDraft,
  };
}
