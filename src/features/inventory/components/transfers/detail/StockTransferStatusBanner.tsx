import React from 'react';
import { CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { Alert, type AlertTone } from '../../../../../shared/components';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { formatInventoryDateTime } from '../../../utils/inventoryFormat';
import { isPostedTransferStatus, transferStatusLabel } from '../../../utils/stockTransferFormat';

interface StockTransferStatusBannerProps {
  detail: StockTransferDetailDto;
}

export const StockTransferStatusBanner: React.FC<StockTransferStatusBannerProps> = ({ detail }) => {
  const isPosted = isPostedTransferStatus(detail.status);
  const isPending = detail.status === 'Pending';
  const isRejectedOrCancelled = detail.status === 'Rejected' || detail.status === 'Cancelled';

  const tone: AlertTone =
    detail.status === 'Completed'
      ? 'success'
      : detail.status === 'PartiallyReversed' || isPending
        ? 'warning'
        : isRejectedOrCancelled
          ? 'danger'
          : 'info';

  const Icon =
    isPosted && detail.status !== 'Reversed'
      ? CheckCircle2
      : detail.status === 'Reversed'
        ? RotateCcw
        : isPending
          ? Clock
          : XCircle;

  const title = isPosted
    ? detail.status === 'Completed'
      ? `Transfer posted · ${detail.referenceNumber}`
      : `${transferStatusLabel(detail.status)} · ${detail.referenceNumber}`
    : isPending
      ? `Awaiting approval · ${detail.referenceNumber}`
      : `${transferStatusLabel(detail.status)} · ${detail.referenceNumber}`;

  const description = isPosted
    ? 'Both godown balances were updated atomically and the stock ledger was posted exactly once.'
    : isPending
      ? 'Stock is unchanged. An authorized approver must approve and post this transfer.'
      : detail.status === 'Draft'
        ? 'This transfer is still a draft. No stock has moved.'
        : detail.rejectionReason || detail.cancellationReason || 'No stock was posted for this transfer.';

  return (
    <Alert
      role="status"
      tone={tone}
      variant="bordered"
      size="md"
      icon={<Icon className="h-5 w-5" aria-hidden="true" />}
      title={<span className="text-[15px] font-bold">{title}</span>}
    >
      <p className="text-xs leading-relaxed text-secondary">{description}</p>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11px] font-medium text-secondary">
        {detail.reviewedByName && detail.reviewedAtUtc && (
          <span>
            {detail.isSelfApproved ? 'Self-approved' : 'Approved'} by {detail.reviewedByName} ·{' '}
            {formatInventoryDateTime(detail.reviewedAtUtc)}
          </span>
        )}
        {isPosted && detail.posting?.postedAtUtc && (
          <span>Posted {formatInventoryDateTime(detail.posting.postedAtUtc)}</span>
        )}
        <span>Reference unique · {detail.referenceNumber}</span>
      </div>
    </Alert>
  );
};
