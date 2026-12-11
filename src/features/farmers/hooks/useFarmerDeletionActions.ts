import { useState, useCallback } from 'react';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import type { FarmerDto } from '../../../shared/api/endpoints/farmers.endpoints';
import {
  useDeleteApprovedFarmerMutation,
  useDeleteDraftFarmerMutation,
} from '../api/farmersApi';
import type { FarmerDeletionTargets } from '../types/farmerDirectory.types';

export interface UseFarmerDeletionActionsOptions {
  totalCount: number;
  restorePageAfterRemoval: (removedCount: number, totalCountBeforeRemoval: number) => void;
  setActionError: (error: string | null) => void;
}

const INITIAL_DELETION_TARGETS: FarmerDeletionTargets = {
  optionATarget: null,
  optionBTarget: null,
};

/**
 * Owns Option A (audited soft-delete) and Option B (draft-only delete) target
 * states and their RTK Query mutations.
 */
export function useFarmerDeletionActions({
  totalCount,
  restorePageAfterRemoval,
  setActionError,
}: UseFarmerDeletionActionsOptions) {
  const { withPageLoading } = usePageLoading();
  const [targets, setTargets] = useState<FarmerDeletionTargets>(INITIAL_DELETION_TARGETS);

  const [deleteApprovedFarmer, { isLoading: isDeletingA }] = useDeleteApprovedFarmerMutation();
  const [deleteDraftFarmer, { isLoading: isDeletingB }] = useDeleteDraftFarmerMutation();

  const setOptionATarget = useCallback((optionATarget: FarmerDto | null) => {
    setTargets((prev) => ({ ...prev, optionATarget }));
  }, []);

  const setOptionBTarget = useCallback((optionBTarget: FarmerDto | null) => {
    setTargets((prev) => ({ ...prev, optionBTarget }));
  }, []);

  const handleConfirmOptionA = useCallback(
    async (reason?: string) => {
      if (!targets.optionATarget || !reason) return;
      const targetId = targets.optionATarget.id;
      setActionError(null);
      try {
        await withPageLoading(
          async () => {
            await deleteApprovedFarmer({ id: targetId, reason }).unwrap();
            restorePageAfterRemoval(1, totalCount);
            setTargets((prev) => ({ ...prev, optionATarget: null }));
          },
          { message: 'Removing approved farmer…' }
        );
      } catch (err: unknown) {
        setActionError(resolveErrorMessage(err, 'Unable to soft-delete farmer.'));
      }
    },
    [
      targets.optionATarget,
      totalCount,
      deleteApprovedFarmer,
      restorePageAfterRemoval,
      setActionError,
      withPageLoading,
    ]
  );

  const handleConfirmOptionB = useCallback(async () => {
    if (!targets.optionBTarget) return;
    const targetId = targets.optionBTarget.id;
    setActionError(null);
    try {
      await withPageLoading(
        async () => {
          await deleteDraftFarmer(targetId).unwrap();
          restorePageAfterRemoval(1, totalCount);
          setTargets((prev) => ({ ...prev, optionBTarget: null }));
        },
        { message: 'Deleting draft farmer…' }
      );
    } catch (err: unknown) {
      setActionError(resolveErrorMessage(err, 'Unable to delete draft farmer.'));
    }
  }, [
    targets.optionBTarget,
    totalCount,
    deleteDraftFarmer,
    restorePageAfterRemoval,
    setActionError,
    withPageLoading,
  ]);

  return {
    targets,
    isDeletingA,
    isDeletingB,
    setOptionATarget,
    setOptionBTarget,
    handleConfirmOptionA,
    handleConfirmOptionB,
  };
}
