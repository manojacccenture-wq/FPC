import { encodeSegment } from '../utils/urlBuilder';

export const STORE_ENDPOINTS = {
  LIST: '/stores',
  DASHBOARD: '/stores/dashboard',
  SUMMARY: '/stores/summary',
  BY_ID: (id: string) => `/stores/${encodeSegment(id)}`,
  UPDATE_STATUS: (id: string) => `/stores/${encodeSegment(id)}/status`,
  UPDATE_QUARANTINE: (id: string) => `/stores/${encodeSegment(id)}/quarantine`,
} as const;
