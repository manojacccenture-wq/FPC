import { encodeSegment } from '../utils/urlBuilder';

export const BUSINESS_PARTNER_ENDPOINTS = {
  LOOKUP: '/business-partners/lookup',
  PARTNER_BY_ID: (id: string) => `/business-partners/${encodeSegment(id)}`,
  BANK_ACCOUNTS: (partnerId: string) => `/business-partners/${encodeSegment(partnerId)}/bank-accounts`,
  BANK_PRIMARY: (partnerId: string, bankId: string) =>
    `/business-partners/${encodeSegment(partnerId)}/bank-accounts/${encodeSegment(bankId)}/primary`,
  BANK_BY_ID: (partnerId: string, bankId: string) =>
    `/business-partners/${encodeSegment(partnerId)}/bank-accounts/${encodeSegment(bankId)}`,
  REVEAL_BANK: (partnerId: string, bankId: string) =>
    `/business-partners/${encodeSegment(partnerId)}/bank-accounts/${encodeSegment(bankId)}/reveal`,
  REVEAL_MOBILE: (partnerId: string) =>
    `/business-partners/${encodeSegment(partnerId)}/reveal-mobile`,
  DOCUMENTS: (partnerId: string) => `/business-partners/${encodeSegment(partnerId)}/documents`,
  DOCUMENT_BY_ID: (partnerId: string, docId: string) =>
    `/business-partners/${encodeSegment(partnerId)}/documents/${encodeSegment(docId)}`,
} as const;

export const BUYER_ENDPOINTS = {
  LIST: '/buyers',
  LOOKUP: '/buyers/lookup',
  BY_ID: (id: string) => `/buyers/${encodeSegment(id)}`,
  STATUS: (id: string) => `/buyers/${encodeSegment(id)}/status`,
  OVERVIEW: (id: string) => `/buyers/${encodeSegment(id)}/overview`,
  LEDGER: (id: string) => `/buyers/${encodeSegment(id)}/ledger`,
  OUTSTANDING_DUES: (id: string) => `/buyers/${encodeSegment(id)}/outstanding-dues`,
  PAYMENTS: (id: string) => `/buyers/${encodeSegment(id)}/payments`,
} as const;

export const SUPPLIER_ENDPOINTS = {
  LIST: '/suppliers',
  LOOKUP: '/suppliers/lookup',
  BY_ID: (id: string) => `/suppliers/${encodeSegment(id)}`,
  OVERVIEW: (id: string) => `/suppliers/${encodeSegment(id)}/overview`,
  STATUS: (id: string) => `/suppliers/${encodeSegment(id)}/status`,
} as const;
