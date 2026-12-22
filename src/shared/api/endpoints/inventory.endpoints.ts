import { encodeSegment } from '../utils/urlBuilder';

export const INVENTORY_ENDPOINTS = {
  OVERVIEW: '/inventory/overview',
  ITEMS: '/inventory/items',
  ITEM_BY_ID: (id: string) => `/inventory/items/${encodeSegment(id)}`,
  MOVEMENTS: '/inventory/movements',
} as const;
