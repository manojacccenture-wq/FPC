import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import { useGetFarmerDetailByIdQuery } from '../../farmers/api/farmersApi';
import {
  useCreateSurveyDraftMutation,
  useLazyGetPrefillPreviewQuery,
  type FarmerSurveySummaryDto,
} from '../api/farmerSurveysApi';
import type { CreateSurveyDraftModalState } from '../types/surveyDirectory.types';

export interface UseCreateSurveyModalOptions {
  initialFarmerId: string;
  surveys: readonly FarmerSurveySummaryDto[];
  setBannerError: (error: string | null) => void;
}

/**
 * Owns the Create Survey Draft modal state, farmer prefill preview lookup,
 * and draft creation mutation.
 */
export function useCreateSurveyModal({
  initialFarmerId,
  surveys,
  setBannerError,
}: UseCreateSurveyModalOptions) {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();

  const [modalState, setModalState] = useState<CreateSurveyDraftModalState>(() => ({
    showCreateModal: Boolean(initialFarmerId),
    selectedFarmerId: initialFarmerId,
    newKind: 'ANNUAL_SURVEY',
    newYear: String(new Date().getFullYear()),
    sourceSurveyId: '',
    prefillFromSource: true,
  }));

  const { data: initialFarmerDetail } = useGetFarmerDetailByIdQuery(initialFarmerId, {
    skip: !initialFarmerId,
  });
  const [fetchPrefillPreview, { data: prefillPreview }] = useLazyGetPrefillPreviewQuery();
  const [createSurveyDraft, { isLoading: isCreating }] = useCreateSurveyDraftMutation();

  const handleLoadPrefillPreview = useCallback(
    async (fId: string, srcId?: string) => {
      if (!fId) return;
      await fetchPrefillPreview({ farmerId: fId, sourceSurveyId: srcId || undefined });
    },
    [fetchPrefillPreview]
  );

  const openCreateModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, showCreateModal: true }));
  }, []);

  const closeCreateModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, showCreateModal: false }));
  }, []);

  const handleSelectFarmer = useCallback(
    (farmerId: string) => {
      setModalState((prev) => ({
        ...prev,
        selectedFarmerId: farmerId,
        sourceSurveyId: '',
      }));
      void handleLoadPrefillPreview(farmerId);
    },
    [handleLoadPrefillPreview]
  );

  const setNewKind = useCallback((newKind: 'INITIAL_BASELINE' | 'ANNUAL_SURVEY') => {
    setModalState((prev) => ({ ...prev, newKind }));
  }, []);

  const setNewYear = useCallback((newYear: string) => {
    setModalState((prev) => ({ ...prev, newYear }));
  }, []);

  const handleSelectSourceSurvey = useCallback(
    (sourceSurveyId: string) => {
      setModalState((prev) => ({ ...prev, sourceSurveyId }));
      void handleLoadPrefillPreview(modalState.selectedFarmerId, sourceSurveyId);
    },
    [handleLoadPrefillPreview, modalState.selectedFarmerId]
  );

  const setPrefillFromSource = useCallback((prefillFromSource: boolean) => {
    setModalState((prev) => ({ ...prev, prefillFromSource }));
  }, []);

  const approvedForSelectedFarmer = surveys.filter(
    (s) => s.farmerId === modalState.selectedFarmerId && s.status === 'Approved'
  );

  const handleCreateDraft = useCallback(async () => {
    if (!modalState.selectedFarmerId) {
      setBannerError('Please select a registered farmer.');
      return;
    }
    const yearNum = Number(modalState.newYear);
    if (!Number.isInteger(yearNum) || yearNum < 1 || yearNum > 32767) {
      setBannerError('Survey year must be a positive calendar year greater than 0.');
      return;
    }
    setBannerError(null);
    try {
      const created = await withPageLoading(
        () =>
          createSurveyDraft({
            farmerId: modalState.selectedFarmerId,
            surveyKind: modalState.newKind,
            surveyYear: yearNum,
            totalLandAcres: 0,
            sourceSurveyId: modalState.sourceSurveyId || null,
            prefillFromSource: Boolean(modalState.sourceSurveyId) && modalState.prefillFromSource,
          }).unwrap(),
        { message: 'Creating survey draft…' }
      );
      setModalState((prev) => ({ ...prev, showCreateModal: false }));
      navigate(`/fpc/surveys/${created.id}`);
    } catch (err: unknown) {
      setBannerError(resolveErrorMessage(err, 'Unable to create survey draft.'));
    }
  }, [modalState, createSurveyDraft, navigate, setBannerError, withPageLoading]);

  return {
    modalState,
    initialFarmerFallback:
      initialFarmerDetail && initialFarmerDetail.id === modalState.selectedFarmerId
        ? {
            value: initialFarmerDetail.id,
            label: `${initialFarmerDetail.fullName} · ${initialFarmerDetail.memberCode}`,
            description: initialFarmerDetail.village || undefined,
            badge: initialFarmerDetail.status,
          }
        : null,
    prefillPreview,
    approvedForSelectedFarmer,
    isCreating,
    openCreateModal,
    closeCreateModal,
    handleSelectFarmer,
    setNewKind,
    setNewYear,
    handleSelectSourceSurvey,
    setPrefillFromSource,
    handleCreateDraft,
  };
}
