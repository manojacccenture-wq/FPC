import { encodeSegment } from '../utils/urlBuilder';

export const STORE_ENDPOINTS = {
  LIST: '/stores',
  DASHBOARD: '/stores/dashboard',
  SUMMARY: '/stores/summary',
  NEXT_CODE: '/stores/next-code',
  BY_ID: (id: string) => `/stores/${encodeSegment(id)}`,
  UPDATE_STATUS: (id: string) => `/stores/${encodeSegment(id)}/status`,
} as const;
