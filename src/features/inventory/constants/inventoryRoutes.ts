export const INVENTORY_ROUTES = {
  overview: '/fpc/inventory',
  commodity: '/fpc/inventory/commodity',
  farmerProducts: '/fpc/inventory/farmer-products',
  godowns: '/fpc/inventory/godowns',
  godownDetail: (storeId: string) => `/fpc/inventory/godowns/${storeId}`,
  transfers: '/fpc/inventory/transfers',
  newTransfer: '/fpc/inventory/transfers/new',
  transferDetail: (id: string) => `/fpc/inventory/transfers/${id}`,
  transferEdit: (id: string) => `/fpc/inventory/transfers/${id}/edit`,
} as const;
