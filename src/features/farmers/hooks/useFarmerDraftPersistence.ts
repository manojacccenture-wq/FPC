import { useState, useEffect, useCallback, useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import {
  saveSafeOfflineFormDraft,
  loadSafeOfflineFormDraft,
  clearSafeOfflineFormDraft,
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

/**
 * Complete registration snapshot stored in Dexie IndexedDB.
 *
 * Both wizard forms are stored in full (Aadhaar and bank account numbers are stripped
 * by `saveSafeOfflineFormDraft`, they are never written to IndexedDB), together with the
 * single consent value and the moment it was captured, so a refresh restores exactly
 * what the operator had entered.
 */
interface FarmerRegistrationDraftSnapshot {
  version: 1;
  farmerId: string | null;
  step1: Record<string, unknown>;
  step2: Record<string, unknown>;
  consentAccepted: boolean;
  consentCapturedAtUtc: string | null;
  savedAtUtc: string;
}

/** Minimal shape needed to replay stored values onto a React Hook Form instance. */
interface ValueSettableForm {
  setValue: (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void;
}

const applyStoredValues = (
  form: unknown,
  values: Record<string, unknown>,
  skipKeys: readonly string[] = []
): void => {
  const target = form as ValueSettableForm;
  for (const [key, value] of Object.entries(values)) {
    if (skipKeys.includes(key) || value === undefined) continue;
    target.setValue(key, value, { shouldDirty: true });
  }
};

const timeNow = (): string =>
  new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export function useFarmerDraftPersistence({
  isEditMode,
  activeFpcId,
  userId,
  farmerId,
  isOnline,
  stepOneForm,
  surveyForm,
  setAssignedMemberCode,
}: UseFarmerDraftPersistenceOptions) {
  const [draftSaveState, setDraftSaveState] = useState<AutoSaveState>('idle');
  const [draftSavedAt, setDraftSavedAt] = useState<string | undefined>(undefined);

  const restoredRef = useRef(false);
  const consentCapturedAtRef = useRef<string | null>(null);

  // One local snapshot per in-progress registration ('new' until the server assigns an id).
  const draftFormKey = `farmer_registration:${farmerId ?? 'new'}`;

  // Restores the complete draft once per mount. Online edits of an existing farmer are
  // hydrated from the server instead, so the server copy always wins when it is reachable.
  useEffect(() => {
    if (restoredRef.current || !activeFpcId || !userId) return;
    if (isEditMode && isOnline) {
      restoredRef.current = true;
      return;
    }
    restoredRef.current = true;

    loadSafeOfflineFormDraft(activeFpcId, userId, draftFormKey).then((saved) => {
      const snapshot = saved as unknown as FarmerRegistrationDraftSnapshot | null;
      if (!snapshot || snapshot.version !== 1) return;

      if (snapshot.step1) {
        applyStoredValues(stepOneForm, snapshot.step1, ['aadhaarNumber', 'accounts']);
      }
      if (snapshot.step2) {
        applyStoredValues(surveyForm, snapshot.step2);
      }
      if (typeof snapshot.step1?.memberCode === 'string' && snapshot.step1.memberCode) {
        setAssignedMemberCode(snapshot.step1.memberCode);
      }
      consentCapturedAtRef.current = snapshot.consentCapturedAtUtc ?? null;
      if (snapshot.savedAtUtc) {
        setDraftSavedAt(
          new Date(snapshot.savedAtUtc).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      }
      setDraftSaveState(isOnline ? 'saved_local' : 'sync_pending');
    });
  }, [
    activeFpcId,
    userId,
    draftFormKey,
    isEditMode,
    isOnline,
    stepOneForm,
    surveyForm,
    setAssignedMemberCode,
  ]);

  const saveOfflineDraft = useCallback(async (): Promise<boolean> => {
    if (!activeFpcId || !userId) return false;

    const step1 = stepOneForm.getValues();
    const consentAccepted = Boolean(step1.consentAccepted);
    if (consentAccepted && !consentCapturedAtRef.current) {
      consentCapturedAtRef.current = new Date().toISOString();
    }

    const snapshot: FarmerRegistrationDraftSnapshot = {
      version: 1,
      farmerId,
      step1: step1 as unknown as Record<string, unknown>,
      step2: surveyForm.getValues() as unknown as Record<string, unknown>,
      consentAccepted,
      consentCapturedAtUtc: consentAccepted ? consentCapturedAtRef.current : null,
      savedAtUtc: new Date().toISOString(),
    };

    await saveSafeOfflineFormDraft(
      activeFpcId,
      userId,
      draftFormKey,
      snapshot as unknown as Record<string, unknown>
    );

    setDraftSaveState('saved_local');
    setDraftSavedAt(timeNow());
    return true;
  }, [activeFpcId, userId, farmerId, draftFormKey, stepOneForm, surveyForm]);

  /** Drops the local snapshot — only after the server confirmed both drafts. */
  const clearOfflineDraft = useCallback(async (): Promise<void> => {
    if (!activeFpcId || !userId) return;
    await clearSafeOfflineFormDraft(activeFpcId, userId, draftFormKey);
  }, [activeFpcId, userId, draftFormKey]);

  return {
    draftSaveState,
    setDraftSaveState,
    draftSavedAt,
    setDraftSavedAt,
    saveOfflineDraft,
    clearOfflineDraft,
  };
}
