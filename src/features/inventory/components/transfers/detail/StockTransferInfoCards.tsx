import React from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
} from '../../../../../shared/components';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { formatInventoryDateTime, formatInventoryQuantity } from '../../../utils/inventoryFormat';
import {
  isPostedTransferStatus,
  transferDomainLabel,
  transferPurposeLabel,
  transferStatusLabel,
} from '../../../utils/stockTransferFormat';
import { StockTransferFactList, type StockTransferFact } from '../StockTransferFactList';

interface StockTransferInfoCardsProps {
  detail: StockTransferDetailDto;
}

export const StockTransferInfoCards: React.FC<StockTransferInfoCardsProps> = ({ detail }) => {
  const posting = detail.posting;
  const isPosted = isPostedTransferStatus(detail.status);
  const hasSnapshot = posting?.sourceOnHandBefore !== null && posting?.sourceOnHandBefore !== undefined;

  const detailFacts: StockTransferFact[] = [
    { label: 'Inventory type', value: transferDomainLabel(detail.stockDomain) },
    { label: 'Unit', value: detail.unit },
    {
      label: 'Route',
      value: `${detail.fromStoreName} → ${detail.toStoreName}${
        detail.toStoreIsQuarantine ? ' (Quarantine)' : ''
      }`,
    },
    {
      label: 'Item and quantity',
      value: `${detail.itemName} · ${formatInventoryQuantity(detail.quantity)} ${detail.unit}${
        detail.reversedQuantity > 0
          ? ` · ${formatInventoryQuantity(detail.reversedQuantity)} reversed`
          : ''
      }`,
    },
    { label: 'Purpose', value: transferPurposeLabel(detail.transferPurpose) },
    {
      label: 'Requested by',
      value: `${detail.createdByName || '—'} · ${formatInventoryDateTime(detail.createdAtUtc)}`,
    },
    ...(detail.remarks ? [{ label: 'Remarks', value: detail.remarks }] : []),
    ...(detail.expiredExceptionReason
      ? [{ label: 'Quarantine justification', value: detail.expiredExceptionReason }]
      : []),
    ...(detail.rejectionReason
      ? [{ label: 'Rejection reason', value: detail.rejectionReason }]
      : []),
    ...(detail.cancellationReason
      ? [{ label: 'Cancellation reason', value: detail.cancellationReason }]
      : []),
    ...(detail.reversalReason
      ? [{ label: 'Reversal reason', value: detail.reversalReason }]
      : []),
  ];

  const movementId = (value: string) => (
    <span className="break-all font-mono text-[11px] font-medium text-secondary">{value}</span>
  );

  const auditFacts: StockTransferFact[] = [
    {
      label: 'Posting status',
      value: hasSnapshot
        ? 'Posted exactly once'
        : isPosted
          ? 'Posted · legacy balance snapshot unavailable'
          : 'Not posted yet',
    },
    { label: 'Source reference', value: detail.referenceNumber },
    { label: 'Status', value: transferStatusLabel(detail.status) },
    {
      label: 'Completed at',
      value: detail.reviewedAtUtc ? formatInventoryDateTime(detail.reviewedAtUtc) : '—',
    },
    ...(detail.reviewedByName
      ? [
          {
            label: 'Approved by',
            value: `${detail.reviewedByName}${
              detail.isSelfApproved ? ' (self-approved exception)' : ''
            }`,
          },
        ]
      : []),
    ...(posting?.sourceMovementId
      ? [{ label: 'Source movement ID', value: movementId(posting.sourceMovementId) }]
      : []),
    ...(posting?.destinationMovementId
      ? [
          {
            label: 'Destination movement ID',
            value: movementId(posting.destinationMovementId),
          },
        ]
      : []),
    {
      label: 'Atomic update',
      value: hasSnapshot
        ? 'Source debit, destination credit and ledger rows committed together'
        : 'Balance snapshots are available for transfers posted after this release',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Overview</p>
            <CardTitle as="h2" className="mt-0.5 text-base font-bold">
              Transfer details
            </CardTitle>
          </div>
        </CardHeader>
        <StockTransferFactList facts={detailFacts} />
      </Card>

      <Card>
        <CardHeader>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
              Audit trail
            </p>
            <CardTitle as="h2" className="mt-0.5 text-base font-bold">
              Audit and ledger
            </CardTitle>
          </div>
        </CardHeader>
        <StockTransferFactList facts={auditFacts} />
      </Card>
    </div>
  );
};
