import { useState, useCallback } from 'react';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import {
  useVerifySubscriptionPaymentMutation,
  useDeleteApprovedShareholderMutation,
  useDeleteDraftShareholderMutation,
  type ShareholderSummaryDto,
} from '../api/shareholdersApi';
import type {
  ShareholderActionTargets,
  ShareholderBanner,
} from '../types/shareholderDirectory.types';

export interface UseShareholderActionsOptions {
  isTsfAdmin: boolean;
  totalCount: number;
  restorePageAfterRemoval: (removedCount: number, totalCountBeforeRemoval: number) => void;
  setBanner: (banner: ShareholderBanner) => void;
}

const INITIAL_TARGETS: ShareholderActionTargets = {
  verifyTarget: null,
  optionATarget: null,
  optionBTarget: null,
};

/**
 * Owns payment verification and Option A / Option B deletion target states
 * along with their RTK Query mutations.
 */
export function useShareholderActions({
  isTsfAdmin,
  totalCount,
  restorePageAfterRemoval,
  setBanner,
}: UseShareholderActionsOptions) {
  const { withPageLoading } = usePageLoading();
  const [targets, setTargets] = useState<ShareholderActionTargets>(INITIAL_TARGETS);

  const [verifyPayment, { isLoading: isVerifying }] = useVerifySubscriptionPaymentMutation();
  const [deleteApproved, { isLoading: isDeletingA }] = useDeleteApprovedShareholderMutation();
  const [deleteDraft, { isLoading: isDeletingB }] = useDeleteDraftShareholderMutation();

  const setVerifyTarget = useCallback((verifyTarget: ShareholderSummaryDto | null) => {
    setTargets((prev) => ({ ...prev, verifyTarget }));
  }, []);

  const setOptionATarget = useCallback((optionATarget: ShareholderSummaryDto | null) => {
    setTargets((prev) => ({ ...prev, optionATarget }));
  }, []);

  const setOptionBTarget = useCallback((optionBTarget: ShareholderSummaryDto | null) => {
    setTargets((prev) => ({ ...prev, optionBTarget }));
  }, []);

  const handleConfirmVerifyPayment = useCallback(
    async (remarks?: string) => {
      if (!targets.verifyTarget?.latestSubscriptionId || isTsfAdmin) return;
      const shareholderId = targets.verifyTarget.id;
      const subscriptionId = targets.verifyTarget.latestSubscriptionId;
      const isCash = targets.verifyTarget.latestPaymentMode === 'CASH';
      setBanner(null);

      try {
        await withPageLoading(
          () =>
            verifyPayment({
              shareholderId,
              subscriptionId,
              approve: true,
              confirmPhysicalCashReceived: isCash,
              remarks,
            }).unwrap(),
          { message: 'Verifying payment & approving shareholder…' }
        );
        setTargets((prev) => ({ ...prev, verifyTarget: null }));
        setBanner({
          tone: 'success',
          text: 'Payment manually verified and Direct Shareholder Approval executed.',
        });
      } catch (err: unknown) {
        setBanner({
          tone: 'danger',
          text: resolveErrorMessage(err, 'Payment verification failed.'),
        });
      }
    },
    [targets.verifyTarget, isTsfAdmin, setBanner, verifyPayment, withPageLoading]
  );

  const handleConfirmDeleteApproved = useCallback(
    async (reason?: string) => {
      if (!targets.optionATarget || !reason) return;
      const targetId = targets.optionATarget.id;
      await withPageLoading(
        async () => {
          await deleteApproved({ id: targetId, reason }).unwrap();
          restorePageAfterRemoval(1, totalCount);
          setTargets((prev) => ({ ...prev, optionATarget: null }));
        },
        { message: 'Removing approved shareholder…' }
      );
    },
    [targets.optionATarget, totalCount, deleteApproved, restorePageAfterRemoval, withPageLoading]
  );

  const handleConfirmDeleteDraft = useCallback(async () => {
    if (!targets.optionBTarget) return;
    const targetId = targets.optionBTarget.id;
    await withPageLoading(
      async () => {
        await deleteDraft(targetId).unwrap();
        restorePageAfterRemoval(1, totalCount);
        setTargets((prev) => ({ ...prev, optionBTarget: null }));
      },
      { message: 'Deleting draft shareholder…' }
    );
  }, [targets.optionBTarget, totalCount, deleteDraft, restorePageAfterRemoval, withPageLoading]);

  return {
    targets,
    isVerifying,
    isDeletingA,
    isDeletingB,
    setVerifyTarget,
    setOptionATarget,
    setOptionBTarget,
    handleConfirmVerifyPayment,
    handleConfirmDeleteApproved,
    handleConfirmDeleteDraft,
  };
}
