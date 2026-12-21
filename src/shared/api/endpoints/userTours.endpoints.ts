import { encodeSegment } from '../utils/urlBuilder';

export const USER_TOURS_ENDPOINTS = {
  ROOT: '/user-tours',
  BY_ID: (tourId: string) => `/user-tours/${encodeSegment(tourId)}`,
  COMPLETE: (tourId: string) => `/user-tours/${encodeSegment(tourId)}/complete`,
  SKIP: (tourId: string) => `/user-tours/${encodeSegment(tourId)}/skip`,
  REPLAY: (tourId: string) => `/user-tours/${encodeSegment(tourId)}/replay`,
} as const;
