import { encodeSegment, buildUrl } from '../utils/urlBuilder';

export const SHAREHOLDER_ENDPOINTS = {
  ROOT: '/shareholders',
  BY_ID: (id: string) => `/shareholders/${encodeSegment(id)}`,
  CERTIFICATE: (id: string) => `/shareholders/${encodeSegment(id)}/certificate`,
  DRAFTS: '/shareholders/drafts',
  DRAFT_BY_ID: (id: string) => `/shareholders/${encodeSegment(id)}/draft`,
  SUBMIT: (id: string) => `/shareholders/${encodeSegment(id)}/submit`,
  VERIFY_SUBSCRIPTION_PAYMENT: (id: string, subId: string) =>
    `/shareholders/${encodeSegment(id)}/subscriptions/${encodeSegment(subId)}/verify-payment`,
  SUBSCRIPTIONS: (id: string) => `/shareholders/${encodeSegment(id)}/subscriptions`,
  RECORD_PAYMENT: (id: string, subId: string) =>
    `/shareholders/${encodeSegment(id)}/subscriptions/${encodeSegment(subId)}/payments`,
  VERIFY_PAYMENT: (paymentId: string) => `/shareholders/payments/${encodeSegment(paymentId)}/verify`,
  SET_PRIMARY_NOMINEE: (id: string, nomineeId: string) =>
    `/shareholders/${encodeSegment(id)}/nominees/${encodeSegment(nomineeId)}/primary`,
  RECONCILIATION: (fpcId?: string) =>
    buildUrl('/shareholders/reconciliation', fpcId ? { fpcId } : undefined),
  DOCUMENTS: (id: string) => `/shareholders/${encodeSegment(id)}/documents`,
  DOCUMENT_CONTENT: (id: string, documentId: string, download?: boolean) =>
    buildUrl(`/shareholders/${encodeSegment(id)}/documents/${encodeSegment(documentId)}/content`, download ? { download: true } : undefined),
} as const;
