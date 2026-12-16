import type { BuyerPaymentMethod } from '../types/businessPartner.types';

export const BUYER_PAYMENT_METHOD_OPTIONS: { value: BuyerPaymentMethod; label: string }[] = [
  { value: 'BankTransfer', label: 'Bank transfer' },
  { value: 'Upi', label: 'UPI' },
  { value: 'Cash', label: 'Cash' },
];

export const BUYER_PAYMENT_METHOD_LABELS: Record<BuyerPaymentMethod, string> = {
  BankTransfer: 'Bank transfer',
  Upi: 'UPI',
  Cash: 'Cash',
};

export interface BuyerLedgerFilters {
  fromDate: string;
  toDate: string;
}

export const DEFAULT_BUYER_LEDGER_FILTERS: BuyerLedgerFilters = { fromDate: '', toDate: '' };
