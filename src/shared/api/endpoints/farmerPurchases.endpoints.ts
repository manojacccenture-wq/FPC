import { encodeSegment } from '../utils/urlBuilder';

export const FARMER_PURCHASES_ENDPOINTS = {
  CATALOGUE: '/farmer-purchases/catalogue',
  QUOTE: '/farmer-purchases/quote',
  PURCHASES: '/farmer-purchases',
  PURCHASE_BY_ID: (id: string) => `/farmer-purchases/${encodeSegment(id)}`,
  PURCHASE_DOCUMENT: (id: string) => `/farmer-purchases/${encodeSegment(id)}/document`,
  PURCHASE_CANCEL: (id: string) => `/farmer-purchases/${encodeSegment(id)}/cancel`,
  REVERSAL_VOUCHER: (reversalId: string) =>
    `/farmer-purchases/reversals/${encodeSegment(reversalId)}/voucher`,
  CONFIRM_REFUND: (reversalId: string) =>
    `/farmer-purchases/reversals/${encodeSegment(reversalId)}/confirm-refund`,
  PRICING: '/farmer-purchases/pricing',
  PRODUCT_PRICE: (productId: string) =>
    `/farmer-purchases/products/${encodeSegment(productId)}/price`,
  APPROVALS: '/farmer-purchases/products/approvals',
  PRODUCT_APPROVAL: (productId: string) =>
    `/farmer-purchases/products/${encodeSegment(productId)}/approval`,
  APPROVAL_HISTORY: (productId: string) =>
    `/farmer-purchases/products/${encodeSegment(productId)}/approval-history`,
  STORE_BATCHES: '/farmer-purchases/store-batches',
} as const;
