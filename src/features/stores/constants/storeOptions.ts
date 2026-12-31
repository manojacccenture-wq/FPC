import { formatIndianCurrency } from '../../../shared/utils/money';
import type { StoreStatus, StoreType } from '../types/store.types';

export const STORE_TYPE_OPTIONS: { value: StoreType; label: string }[] = [
  { value: 'Retail', label: 'Retail' },
  { value: 'Warehouse', label: 'Warehouse' },
  { value: 'CollectionCentre', label: 'Collection Centre' },
];

export const STORE_STATUS_OPTIONS: { value: StoreStatus; label: string }[] = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

export const STORE_PREMISES_OPTIONS: { value: string; label: string }[] = [
  { value: 'Owned', label: 'Owned' },
  { value: 'Leased commercial property', label: 'Leased commercial property' },
  { value: 'Cooperative space', label: 'Cooperative space' },
  { value: 'Government / Panchayat space', label: 'Government / Panchayat space' },
  { value: 'Other', label: 'Other' },
];

export const STORE_CAPACITY_UNIT_OPTIONS: { value: string; label: string }[] = [
  { value: 'metric tonnes', label: 'Metric Tonnes' },
  { value: 'sq ft', label: 'Sq. Ft.' },
  { value: 'quintals', label: 'Quintals' },
];

export function formatStoreTypeLabel(type: StoreType | string): string {
  if (type === 'CollectionCentre') return 'Collection Centre';
  return type;
}

export function formatInrAmount(amount: number): string {
  return formatIndianCurrency(amount, { stripZeroDecimals: true });
}

export function formatInrLakhs(amount: number): string {
  if (!amount) return '₹0.00L';
  const lakhs = amount / 100000;
  return `₹${lakhs.toFixed(2)}L`;
}

export function formatYearMonthLabel(yearMonth: string): string {
  const parts = yearMonth.split('-');
  if (parts.length !== 2) return yearMonth;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  if (Number.isNaN(year) || Number.isNaN(month) || month < 0 || month > 11) return yearMonth;
  return new Date(year, month, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export function getRecentMonthOptions(count = 6): { value: string; label: string }[] {
  const now = new Date();
  const options: { value: string; label: string }[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    options.push({ value, label });
  }
  return options;
}
