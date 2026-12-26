import { encodeSegment } from '../utils/urlBuilder';

export const INVENTORY_ENDPOINTS = {
  OVERVIEW: '/inventory/overview',
  COMMODITIES: '/inventory/commodities',
  COMMODITIES_EXPORT: '/inventory/commodities/export',
  COMMODITY_SETTINGS: (commodityId: string) =>
    `/inventory/commodities/${encodeSegment(commodityId)}/settings`,
  FARMER_PRODUCTS: '/inventory/farmer-products',
  FARMER_PRODUCT_DETAIL: (inputProductId: string) =>
    `/inventory/farmer-products/${encodeSegment(inputProductId)}`,
  FARMER_PRODUCT_SETTINGS: (inputProductId: string) =>
    `/inventory/farmer-products/${encodeSegment(inputProductId)}/settings`,
  GODOWNS: '/inventory/godowns',
  GODOWN_DETAIL: (storeId: string) => `/inventory/godowns/${encodeSegment(storeId)}`,
  MOVEMENTS: '/inventory/movements',
  STOCK_IN: '/inventory/stock-in',
  STOCK_OUT: '/inventory/stock-out',
  TRANSFERS: '/inventory/transfers',
  TRANSFER_REQUESTS: '/inventory/transfers/requests',
  TRANSFER_SUMMARY: '/inventory/transfers/summary',
  TRANSFER_PREVIEW: '/inventory/transfers/preview',
  TRANSFER_BY_ID: (id: string) => `/inventory/transfers/${encodeSegment(id)}`,
  TRANSFER_SUBMIT: (id: string) => `/inventory/transfers/${encodeSegment(id)}/submit`,
  TRANSFER_APPROVE: (id: string) => `/inventory/transfers/${encodeSegment(id)}/approve`,
  TRANSFER_REJECT: (id: string) => `/inventory/transfers/${encodeSegment(id)}/reject`,
  TRANSFER_CANCEL: (id: string) => `/inventory/transfers/${encodeSegment(id)}/cancel`,
  TRANSFER_REVERSE: (id: string) => `/inventory/transfers/${encodeSegment(id)}/reverse`,
  TRANSFER_POLICY: '/inventory/transfer-policy',
  LOT_LINEAGE: (rootLotId: string) => `/inventory/lot-lineage/${encodeSegment(rootLotId)}`,
  RECONCILIATION: '/inventory/reconciliation',
} as const;
