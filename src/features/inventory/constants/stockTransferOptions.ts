import type {
  StockDomain,
  StockTransferStatus,
} from '../types/inventory.types';

export const STOCK_DOMAIN_OPTIONS: ReadonlyArray<{ value: '' | StockDomain; label: string }> = [
  { value: '', label: 'All types' },
  { value: 'Produce', label: 'Commodity' },
  { value: 'Input', label: 'Farmer product' },
];

export const TRANSFER_STATUS_OPTIONS: ReadonlyArray<{
  value: '' | StockTransferStatus;
  label: string;
}> = [
  { value: '', label: 'All statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Pending', label: 'Pending approval' },
  { value: 'Completed', label: 'Completed' },
  { value: 'PartiallyReversed', label: 'Partially reversed' },
  { value: 'Reversed', label: 'Reversed' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'Cancelled', label: 'Cancelled' },
];
