export type InventoryItemType = 'Commodity' | 'FarmerProduct';
export type InventoryMovementKind = 'StockIn' | 'StockOut' | 'Transfer';
export type CommodityStockStatus = 'InStock' | 'LowStock' | 'OutOfStock';

export interface InventoryFilterParams {
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  sortDescending?: boolean;
  thenBy?: string;
  thenDirection?: 'asc' | 'desc';
}

export interface InventoryItemStockDto {
  storeId: string;
  storeName: string;
  storeCode: string;
  quantityOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface InventoryMovementDto {
  id: string;
  referenceNumber: string;
  itemId: string;
  commodityId: string;
  itemType: InventoryItemType;
  itemName: string;
  unit: string;
  movementType: InventoryMovementKind;
  movementLabel: string;
  quantity: number;
  fromStoreId: string | null;
  fromStoreName: string | null;
  toStoreId: string | null;
  toStoreName: string | null;
  godownLabel: string;
  status: string;
  note: string | null;
  sourceType: string;
  createdAtUtc: string;
}

export interface InventoryUnitTotalDto {
  unit: string;
  quantity: number;
}

export interface InventoryCommodityDistributionDto {
  commodityId?: string;
  name: string;
  quantity: number;
  unit: string;
}
