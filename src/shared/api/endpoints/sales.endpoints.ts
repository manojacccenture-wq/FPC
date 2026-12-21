export const SALES_ENDPOINTS = {
  BUYER_OPTIONS: '/sales/buyers/options',
  BUYER_LOOKUP: '/sales/buyers/lookup',
  PRODUCT_OPTIONS: '/sales/products/options',
  STOCK_AVAILABILITY: '/sales/stock/availability',
  ORDERS: '/sales/orders',
  ORDER_DRAFT: '/sales/orders/draft',
  ORDER_BY_ID: (id: string) => `/sales/orders/${id}`,
  ORDER_SUBMIT: (id: string) => `/sales/orders/${id}/submit`,
  ORDER_DOCUMENT: (id: string) => `/sales/orders/${id}/document`,
  SKUS: '/sales/skus',
  SKU_BY_ID: (id: string) => `/sales/skus/${id}`,
} as const;
