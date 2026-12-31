import { formatIndianCurrency } from '../../../shared/utils/money';
import type {
  BusinessPartnerStatus,
  BuyerType,
  SupplierCategory,
} from '../types/businessPartner.types';

export const PARTNER_STATUS_OPTIONS: { value: BusinessPartnerStatus; label: string }[] = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

export const BUYER_TYPE_OPTIONS: { value: BuyerType; label: string }[] = [
  { value: 'Mill', label: 'Mill' },
  { value: 'Trader', label: 'Trader' },
  { value: 'Processor', label: 'Processor' },
  { value: 'Wholesaler', label: 'Wholesaler' },
  { value: 'FPO', label: 'FPO' },
  { value: 'Other', label: 'Other' },
];

export const SUPPLIER_CATEGORY_OPTIONS: { value: SupplierCategory; label: string }[] = [
  { value: 'Fertiliser', label: 'Fertiliser' },
  { value: 'Seed', label: 'Seed' },
  { value: 'Pesticide', label: 'Pesticide' },
  { value: 'OrganicInputs', label: 'Organic Inputs' },
  { value: 'Equipment', label: 'Equipment' },
  { value: 'Other', label: 'Other' },
];

export const BANK_ACCOUNT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'Savings', label: 'Savings' },
  { value: 'Current', label: 'Current' },
  { value: 'CC/OD', label: 'CC / OD' },
];

export function formatSupplierCategoryLabel(cat: SupplierCategory | string): string {
  if (cat === 'OrganicInputs') return 'Organic Inputs';
  return cat;
}

export function formatInrCurrency(amount: number): string {
  return formatIndianCurrency(amount, { stripZeroDecimals: true });
}
