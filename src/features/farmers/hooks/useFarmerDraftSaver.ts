import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UseFormReturn } from 'react-hook-form';
import type { AutoSaveState } from '../../../shared/components/wizard';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import { useCreateFarmerDraftMutation, useUpdateFarmerDraftMutation } from '../api/farmersApi';
import { useSurveyDraftSaver } from '../../farmer-surveys/hooks/useSurveyDraftSaver';
import {
  buildFarmerDraftPayload,
  buildSurveyValuesWithConsent,
} from '../utils/farmerSubmissionMappers';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import type { FarmerIdentityDecision } from './useFarmerIdentityResolution';

export interface FarmerDraftSaveOverrides {
  primaryBankAccountId?: string | null;
  skipBaselineSurvey?: boolean;
  deferRouteReplace?: boolean;
}

export interface FarmerDraftSaveResult {
  farmerId: string | null;
  surveyId: string | null;
  personId: string | null;
}

export interface UseFarmerDraftSaverOptions {
  farmerId: string | null;
  setFarmerId: (id: string) => void;
  personId: string | null;
  setPersonId: (id: string | null) => void;
  setAssignedMemberCode: (code: string | null) => void;
  setMaskedAadhaarDisplay: (display: string) => void;
  primaryBankAccountId: string | null;
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  surveyForm: UseFormReturn<SurveyFormValues>;
  identityDecision: FarmerIdentityDecision | null;
  isEditMode: boolean;
  resolvedBaselineSurveyId: string | null;
  setBaselineSurveyId: (id: string | null) => void;
  isOnline: boolean;
  saveOfflineDraft: () => Promise<boolean>;
  clearOfflineDraft: () => Promise<void>;
  setDraftSaveState: (state: AutoSaveState) => void;
  setDraftSavedAt: (time: string | undefined) => void;
  setStatusBanner: (banner: { tone: 'success' | 'danger' | 'warning'; text: string } | null) => void;
}

export function useFarmerDraftSaver({
  farmerId,
  setFarmerId,
  personId,
  setPersonId,
  setAssignedMemberCode,
  setMaskedAadhaarDisplay,
  primaryBankAccountId,
  stepOneForm,
  surveyForm,
  identityDecision,
  isEditMode,
  resolvedBaselineSurveyId,
  setBaselineSurveyId,
  isOnline,
  saveOfflineDraft,
  clearOfflineDraft,
  setDraftSaveState,
  setDraftSavedAt,
  setStatusBanner,
}: UseFarmerDraftSaverOptions) {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();

  const [createDraft, { isLoading: isCreating }] = useCreateFarmerDraftMutation();
  const [updateDraft, { isLoading: isUpdating }] = useUpdateFarmerDraftMutation();
  const { saveDraft: saveBaselineDraft } = useSurveyDraftSaver();

  const saveDraftGuardRef = useRef(false);

  const buildDraftPayload = useCallback(
    (primaryBankAccountOverride?: string | null, personIdOverride?: string | null) =>
      buildFarmerDraftPayload({
        step1: stepOneForm.getValues(),
        survey: surveyForm.getValues(),
        personId: personIdOverride === undefined ? personId : personIdOverride,
        primaryBankAccountId:
          primaryBankAccountOverride === undefined ? primaryBankAccountId : primaryBankAccountOverride,
        identityDecision,
      }),
    [personId, stepOneForm, surveyForm, primaryBankAccountId, identityDecision]
  );

  /**
   * Survey values carrying the wizard's single consent. Both the farmer and the baseline
   * survey payloads always receive the exact same accepted value.
   */
  const buildSurveyValues = useCallback(
    (): SurveyFormValues =>
      buildSurveyValuesWithConsent(surveyForm.getValues(), stepOneForm.getValues('consentAccepted')),
    [surveyForm, stepOneForm]
  );

  const handleSaveDraft = useCallback(
    async (overrides?: FarmerDraftSaveOverrides): Promise<FarmerDraftSaveResult | null> => {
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

  return {
    handleSaveDraft,
    handleFooterSaveDraft,
    buildDraftPayload,
    updateDraft,
    isSavingDraft: isCreating || isUpdating,
  };
}
