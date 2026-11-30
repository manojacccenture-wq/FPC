import { encodeSegment, buildUrl } from '../utils/urlBuilder';

export const IDENTITY_ENDPOINTS = {
  RESOLVE: (params?: { aadhaar?: string; mobile?: string; fullName?: string }) =>
    buildUrl('/identity/resolve', params as Record<string, unknown>),
  RESOLVE_POST: '/identity/resolve',
  PERSON_PREFILL: (personId: string) => `/identity/persons/${encodeSegment(personId)}/prefill`,
  CONFIRM_IDENTITY: '/persons/confirm-identity',
  REVEAL_PII: '/identity/reveal-pii',
} as const;

export const BANK_ACCOUNT_ENDPOINTS = {
  BY_PERSON: (personId: string) => `/bank-accounts/person/${encodeSegment(personId)}`,
  ROOT: '/bank-accounts',
  SET_PRIMARY: (id: string) => `/bank-accounts/${encodeSegment(id)}/primary`,
  BY_ID: (id: string) => `/bank-accounts/${encodeSegment(id)}`,
  REVEAL: (id: string) => `/bank-accounts/${encodeSegment(id)}/reveal`,
} as const;

export const MEMBER_DOCUMENT_ENDPOINTS = {
  LIST: (ownerScope: string, ownerId: string) =>
    buildUrl('/member-documents', { ownerScope, ownerId }),
  ROOT: '/member-documents',
  CONTENT: (documentId: string, download?: boolean) =>
    buildUrl(`/member-documents/${encodeSegment(documentId)}/content`, download ? { download: true } : undefined),
  BY_ID: (documentId: string) => `/member-documents/${encodeSegment(documentId)}`,
} as const;
