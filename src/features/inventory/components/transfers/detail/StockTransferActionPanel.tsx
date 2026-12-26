import React from 'react';
import type {
  StockTransferDetailDto,
  StockTransferPolicyDto,
} from '../../../types/inventory.types';
import { isTransferReversibleStatus } from '../../../utils/stockTransferFormat';
import { StockTransferDraftActions } from './StockTransferDraftActions';
import { StockTransferPendingActions } from './StockTransferPendingActions';
import { StockTransferReversalActions } from './StockTransferReversalActions';

interface StockTransferActionPanelProps {
  detail: StockTransferDetailDto;
  currentUserId?: string;
  canUpdate: boolean;
  canApprove: boolean;
  policy?: StockTransferPolicyDto | null;
  policyLoading?: boolean;
  policyError?: boolean;
  onRetryPolicy?: () => void;
  onDone: (message: string) => void;
}

export const StockTransferActionPanel: React.FC<StockTransferActionPanelProps> = ({
  detail,
  currentUserId,
  canUpdate,
  canApprove,
  policy,
  policyLoading,
  policyError,
  onRetryPolicy,
  onDone,
}) => {
  if (detail.status === 'Draft') {
    return canUpdate ? (
      <StockTransferDraftActions
        detail={detail}
        currentUserId={currentUserId}
        canApprove={canApprove}
        onDone={onDone}
      />
    ) : null;
  }

  if (detail.status === 'Pending') {
    return canUpdate || canApprove ? (
      <StockTransferPendingActions
        detail={detail}
        currentUserId={currentUserId}
        canUpdate={canUpdate}
        canApprove={canApprove}
        policy={policy}
        policyLoading={policyLoading}
        policyError={policyError}
        onRetryPolicy={onRetryPolicy}
        onDone={onDone}
      />
    ) : null;
  }

  if (
    isTransferReversibleStatus(detail.status) &&
    canApprove &&
    detail.reversibleQuantity > 0
  ) {
    return <StockTransferReversalActions detail={detail} onDone={onDone} />;
  }

  return null;
};
