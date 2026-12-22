export type InventoryItemType = 'Commodity' | 'FarmerProduct';
export type InventoryMovementKind = 'StockIn' | 'StockOut' | 'Transfer';

export interface InventoryFilterParams {
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  sortDescending?: boolean;
  thenBy?: string;
  thenDirection?: 'asc' | 'desc';
}

export interface InventoryItemFilterParams extends InventoryFilterParams {
  itemType?: InventoryItemType;
  search?: string;
  storeId?: string;
  isActive?: boolean;
  fpcId?: string;
}

export interface InventoryMovementFilterParams extends InventoryFilterParams {
  itemType?: InventoryItemType;
  search?: string;
  itemId?: string;
}

export interface InventoryItemStockDto {
  storeId: string;
  storeName: string;
  storeCode: string;
  quantityOnHand: number;
}

export interface InventoryItemDto {
  id: string;
  fpcId: string;
  itemType: InventoryItemType;
  code: string;
  name: string;
  category: string;
  unit: string;
  unitPrice: number;
  lowStockThreshold: number;
  quantityOnHand: number;
  stockValue: number;
  isLowStock: boolean;
  isActive: boolean;
  stocks: InventoryItemStockDto[];
  createdAtUtc: string;
  lastModifiedAtUtc: string | null;
}

export interface CreateInventoryItemRequest {
  itemType: InventoryItemType;
  name: string;
  category?: string;
  unit: string;
  unitPrice: number;
  lowStockThreshold: number;
  openingQuantity?: number;
  storeId?: string;
  isActive?: boolean;
}

export interface UpdateInventoryItemRequest {
  name: string;
  category?: string;
  unit: string;
  unitPrice: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface CreateInventoryMovementRequest {
  itemId: string;
  movementType: InventoryMovementKind;
  quantity: number;
  storeId?: string;
  fromStoreId?: string;
  toStoreId?: string;
  note?: string;
}

export interface InventoryMovementDto {
  id: string;
  referenceNumber: string;
  itemId: string;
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
  createdAtUtc: string;
}

export interface InventoryCommodityDistributionDto {
  name: string;
  quantity: number;
  unit: string;
}

export interface InventoryFarmerProductUnitDto {
  unit: string;
  totalQuantity: number;
  items: InventoryCommodityDistributionDto[];
}

export interface InventoryTrendPointDto {
  date: string;
  label: string;
  inQuantity: number;
  outQuantity: number;
}

export interface InventoryGodownDistributionDto {
  storeId: string;
  storeName: string;
  commodityQuantity: number;
  commodityUnit: string;
  farmerProductQuantity: number;
  farmerProductUnit: string;
}

export interface InventoryOverviewDto {
  totalCommodityItems: number;
  totalCommodityQuantity: number;
  commodityUnit: string;
  lowStockCommodityCount: number;
  totalFarmerProducts: number;
  lowStockFarmerProductCount: number;
  totalGodowns: number;
  activeGodowns: number;
  pendingStockOperations: number;
  pendingReceipts: number;
  pendingTransfers: number;
  commodityInventoryValue: number;
  farmerProductInventoryValue: number;
  stockInTodayQuantity: number;
  stockOutTodayQuantity: number;
  todayUnit: string;
  farmerProductUnit: string;
  farmerProductStockInTodayQuantity: number;
  farmerProductStockOutTodayQuantity: number;
  pendingFarmerProductReceipts: number;
  commodityDistribution: InventoryCommodityDistributionDto[];
  farmerProductsByUnit: InventoryFarmerProductUnitDto[];
  movementTrend: InventoryTrendPointDto[];
  godownDistribution: InventoryGodownDistributionDto[];
  recentOperations: InventoryMovementDto[];
  selectedDays: number;
}
