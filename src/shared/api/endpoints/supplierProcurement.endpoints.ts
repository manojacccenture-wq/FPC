import { encodeSegment } from '../utils/urlBuilder';

export const SUPPLIER_PROCUREMENT_ENDPOINTS = {
  CATALOGUE: '/supplier-procurement/catalogue',
  CATALOGUE_PRODUCT: (productId: string) =>
    `/supplier-procurement/catalogue/${encodeSegment(productId)}`,
  VALIDATE_CART: '/supplier-procurement/catalogue/validate-cart',
  NEXT_PO_NUMBER: '/supplier-procurement/next-po-number',
  ELIGIBLE_SUPPLIERS: '/supplier-procurement/purchase-orders/eligible-suppliers',
  ELIGIBLE_SUPPLIERS_LOOKUP: '/supplier-procurement/purchase-orders/eligible-suppliers/lookup',
  PURCHASE_ORDER_PREVIEW_TAX: '/supplier-procurement/purchase-orders/preview-tax',
  PURCHASE_ORDERS: '/supplier-procurement/purchase-orders',
  PURCHASE_ORDER_SUMMARY: '/supplier-procurement/purchase-orders/summary',
  PURCHASE_ORDER_BY_ID: (id: string) =>
    `/supplier-procurement/purchase-orders/${encodeSegment(id)}`,
  PURCHASE_ORDER_CANCEL: (id: string) =>
    `/supplier-procurement/purchase-orders/${encodeSegment(id)}/cancel`,
  PURCHASE_ORDER_DOCUMENT: (id: string) =>
    `/supplier-procurement/purchase-orders/${encodeSegment(id)}/document`,
  RECEIVABLE_LINES: (id: string) =>
    `/supplier-procurement/purchase-orders/${encodeSegment(id)}/receivable-lines`,
  GOODS_RECEIPTS: (id: string) =>
    `/supplier-procurement/purchase-orders/${encodeSegment(id)}/receipts`,
  INPUT_PRODUCTS: '/supplier-procurement/input-products',
  INPUT_PRODUCT_BY_ID: (id: string) =>
    `/supplier-procurement/input-products/${encodeSegment(id)}`,
  INPUT_PRODUCT_SUPPLIERS: (id: string) =>
    `/supplier-procurement/input-products/${encodeSegment(id)}/suppliers`,
  INPUT_PRODUCT_SUPPLIER_BY_ID: (id: string, linkId: string) =>
    `/supplier-procurement/input-products/${encodeSegment(id)}/suppliers/${encodeSegment(linkId)}`,
  INPUT_PRODUCT_BATCHES: (id: string) =>
    `/supplier-procurement/input-products/${encodeSegment(id)}/batches`,
  INPUT_PRODUCT_BATCH_BY_ID: (id: string, batchId: string) =>
    `/supplier-procurement/input-products/${encodeSegment(id)}/batches/${encodeSegment(batchId)}`,
} as const;
