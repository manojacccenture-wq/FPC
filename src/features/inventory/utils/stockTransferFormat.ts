import type {
  StockDomain,
  StockTransferDetailDto,
  StockTransferStatus,
  TransferPurpose,
} from '../types/inventory.types';
import { formatInventoryQuantity } from './inventoryFormat';

export { createIdempotencyKey as createClientKey, extractApiErrorMessage } from './inventoryFormat';

export type TransferStatusBadgeVariant = 'neutral' | 'warning' | 'success' | 'info' | 'danger';

export function transferDomainLabel(domain: StockDomain): string {
  return domain === 'Produce' ? 'Commodity' : 'Farmer product';
}

export function transferPurposeLabel(purpose: TransferPurpose): string {
  return purpose === 'QuarantineDisposal' ? 'Quarantine disposal' : 'Standard';
}

export function transferStatusLabel(status: StockTransferStatus): string {
  switch (status) {
    case 'Draft':
      return 'Draft';
    case 'Pending':
      return 'Pending approval';
    case 'Completed':
      return 'Completed';
    case 'PartiallyReversed':
      return 'Partially reversed';
    case 'Reversed':
      return 'Reversed';
    case 'Rejected':
      return 'Rejected';
    case 'Cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function transferStatusPillClass(status: StockTransferStatus): string {
  switch (status) {
    case 'Completed':
      return 'is-active';
    case 'Pending':
    case 'PartiallyReversed':
      return 'is-low';
    case 'Rejected':
    case 'Cancelled':
    case 'Reversed':
    case 'Draft':
    default:
      return 'is-inactive';
  }
}

export function transferStatusBadgeVariant(
  status: StockTransferStatus
): TransferStatusBadgeVariant {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'PartiallyReversed':
      return 'info';
    case 'Reversed':
    case 'Rejected':
      return 'danger';
    case 'Cancelled':
    case 'Draft':
    default:
      return 'neutral';
  }
}

export function transferActionLabel(status: StockTransferStatus, canApprove: boolean): string {
  if (status === 'Draft') return 'Continue';
  if (status === 'Pending' && canApprove) return 'Review';
  return 'View';
}

export function formatTransferDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTransferSystemDate(): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export function formatQuantityOrDash(
  value: number | null | undefined,
  unit: string
): string {
  return value === null || value === undefined
    ? '—'
    : `${formatInventoryQuantity(value)} ${unit}`;
}


export function isPostedTransferStatus(status: StockTransferStatus): boolean {
  return status === 'Completed' || status === 'PartiallyReversed' || status === 'Reversed';
}

export function isReversedTransferStatus(status: StockTransferStatus): boolean {
  return status === 'PartiallyReversed' || status === 'Reversed';
}

export function isTransferReversibleStatus(status: StockTransferStatus): boolean {
  return status === 'Completed' || status === 'PartiallyReversed';
}

export interface TransferLegSnapshot {
  id: 'source' | 'destination';
  storeName: string;
  direction: 'out' | 'in';
  before: number | null | undefined;
  after: number | null | undefined;
  movementId: string | null | undefined;
}

export function buildTransferLegSnapshots(detail: StockTransferDetailDto): TransferLegSnapshot[] {
  const posting = detail.posting;
  return [
    {
      id: 'source',
      storeName: detail.fromStoreName,
      direction: 'out',
      before: posting?.sourceOnHandBefore,
      after: posting?.sourceOnHandAfter,
      movementId: posting?.sourceMovementId,
    },
    {
      id: 'destination',
      storeName: detail.toStoreName,
      direction: 'in',
      before: posting?.destinationOnHandBefore,
      after: posting?.destinationOnHandAfter,
      movementId: posting?.destinationMovementId,
    },
  ];
}
