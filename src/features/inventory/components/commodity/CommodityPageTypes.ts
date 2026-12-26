export type CommodityTabKey =
  | 'register'
  | 'stock-in'
  | 'stock-out'
  | 'transfers'
  | 'movements'
  | 'valuation'
  | 'reorder';

export interface CommodityRegisterFilters {
  search: string;
  storeId: string;
  stockStatus: '' | 'InStock' | 'LowStock' | 'OutOfStock' | 'ReorderNotConfigured';
}

export interface CommodityMovementFilters {
  search: string;
  movementType: '' | 'StockIn' | 'StockOut' | 'Transfer';
}
