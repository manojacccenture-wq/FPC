import { encodeSegment } from '../utils/urlBuilder';

export const PROCUREMENT_ENDPOINTS = {
  VOUCHERS: '/procurement/vouchers',
  VOUCHER_BY_ID: (id: string) => `/procurement/vouchers/${encodeSegment(id)}`,
  VOUCHER_DRAFT: '/procurement/vouchers/draft',
  VOUCHER_TAX_PREVIEW: '/procurement/vouchers/tax-preview',
  VOUCHER_SUBMIT: (id: string) => `/procurement/vouchers/${encodeSegment(id)}/submit`,
  VOUCHER_APPROVE: (id: string) => `/procurement/vouchers/${encodeSegment(id)}/approve`,
  VOUCHER_REJECT: (id: string) => `/procurement/vouchers/${encodeSegment(id)}/reject`,
  VOUCHER_SETTLE: (id: string) => `/procurement/vouchers/${encodeSegment(id)}/settle`,
  VOUCHER_SETTLEMENT_PROOF: (id: string) => `/procurement/vouchers/${encodeSegment(id)}/settlement-proof`,
  ELIGIBLE_FARMERS: '/procurement/eligible-farmers',
  ELIGIBLE_FARMERS_LOOKUP: '/procurement/eligible-farmers/lookup',
  ELIGIBLE_WAREHOUSES: '/procurement/eligible-warehouses',
  TAX_CONFIGS: '/procurement/tax-configs',
} as const;

export const FARMER_FINANCE_ENDPOINTS = {
  BALANCE: (farmerId: string) => `/farmer-finance/farmers/${encodeSegment(farmerId)}/balance`,
  LEDGER: (farmerId: string) => `/farmer-finance/farmers/${encodeSegment(farmerId)}/ledger`,
  WITHDRAWALS: (farmerId: string) => `/farmer-finance/farmers/${encodeSegment(farmerId)}/withdrawals`,
  BANK_ACCOUNTS: (farmerId: string) => `/farmer-finance/farmers/${encodeSegment(farmerId)}/bank-accounts`,
  CREATE_WITHDRAWAL: '/farmer-finance/withdrawals',
  APPROVE_WITHDRAWAL: (id: string) => `/farmer-finance/withdrawals/${encodeSegment(id)}/approve`,
  REJECT_WITHDRAWAL: (id: string) => `/farmer-finance/withdrawals/${encodeSegment(id)}/reject`,
  MARK_WITHDRAWAL_PAID: (id: string) => `/farmer-finance/withdrawals/${encodeSegment(id)}/mark-paid`,
} as const;
