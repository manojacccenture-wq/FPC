import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import {
  useCreateSurveyAmendmentDraftMutation,
  useDeleteDraftSurveyMutation,
  type FarmerSurveySummaryDto,
} from '../api/farmerSurveysApi';

export interface UseSurveyDirectoryActionsOptions {
  totalCount: number;
  restorePageAfterRemoval: (removedCount: number, totalCountBeforeRemoval: number) => void;
  setBannerError: (error: string | null) => void;
}

/**
 * Owns survey amendment creation and Draft-only deletion confirmation workflow.
 */
export function useSurveyDirectoryActions({
  totalCount,
  restorePageAfterRemoval,
  setBannerError,
}: UseSurveyDirectoryActionsOptions) {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const [deleteTarget, setDeleteTarget] = useState<FarmerSurveySummaryDto | null>(null);

  const [createAmendmentDraft, { isLoading: isAmending }] =
    useCreateSurveyAmendmentDraftMutation();
  const [deleteDraftSurvey, { isLoading: isDeleting }] = useDeleteDraftSurveyMutation();

  const handleCreateAmendment = useCallback(
    async (approvedId: string) => {
      setBannerError(null);
      try {
        const created = await withPageLoading(
          () => createAmendmentDraft(approvedId).unwrap(),
          { message: 'Creating survey amendment draft…' }
        );
        navigate(`/fpc/surveys/${created.id}`);
      } catch (err: unknown) {
        setBannerError(resolveErrorMessage(err, 'Unable to create amendment draft.'));
      }
    },
    [createAmendmentDraft, navigate, setBannerError, withPageLoading]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setBannerError(null);
    try {
      await withPageLoading(
        async () => {
          await deleteDraftSurvey(targetId).unwrap();
          restorePageAfterRemoval(1, totalCount);
          setDeleteTarget(null);
        },
        { message: 'Deleting draft survey…' }
      );
    } catch (err: unknown) {
      setBannerError(resolveErrorMessage(err, 'Unable to delete draft survey.'));
    }
  }, [deleteTarget, totalCount, deleteDraftSurvey, restorePageAfterRemoval, setBannerError, withPageLoading]);

  return {
    deleteTarget,
    setDeleteTarget,
    isAmending,
    isDeleting,
    handleCreateAmendment,
    handleConfirmDelete,
  };
}
