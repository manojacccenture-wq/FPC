import type {
  CommodityStockStatus,
  InventoryFilterParams,
  InventoryItemStockDto,
  InventoryItemType,
} from './inventoryCommon.types';

export interface InventoryCommodityFilterParams extends InventoryFilterParams {
  search?: string;
  storeId?: string;
  stockStatus?: '' | 'InStock' | 'LowStock' | 'OutOfStock' | 'ReorderNotConfigured';
  fpcId?: string;
}

export interface InventoryMovementFilterParams extends InventoryFilterParams {
  itemType?: InventoryItemType;
  search?: string;
  itemId?: string;
  storeId?: string;
  movementType?: '' | 'StockIn' | 'StockOut' | 'Transfer';
  referenceId?: string;
  fpcId?: string;
}

export interface InventoryCommodityRowDto {
  commodityId: string;
  fpcId: string;
  fpcName: string;
  code: string;
  name: string;
  unit: string;
  godownCount: number;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  valuationRatePerKg: number | null;
  stockValue: number | null;
  reorderLevelKg: number | null;
  isOutOfStock: boolean;
  isLowStock: boolean;
  stockStatus: CommodityStockStatus;
  settingsUpdatedAtUtc: string | null;
}

export interface InventoryCommoditySummaryDto {
  totalCommodities: number;
  totalOnHandKg: number;
  totalReservedKg: number;
  totalAvailableKg: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  valuationConfiguredCount: number;
  valuationNotConfiguredCount: number;
  valuationPartial: boolean;
  totalStockValue: number;
  reorderConfiguredCount: number;
  reorderNotConfiguredCount: number;
}

export interface InventoryCommodityRegisterDto {
  items: InventoryCommodityRowDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex: number;
  lastItemIndex: number;
  summary: InventoryCommoditySummaryDto;
}

export interface InventoryCommoditySettingDto {
  commodityId: string;
  fpcId: string;
  commodityCode: string;
  commodityName: string;
  valuationRatePerKg: number | null;
  reorderLevelKg: number | null;
  lastModifiedAtUtc: string | null;
  lastModifiedByUserId: string | null;
}

export interface UpdateInventoryCommoditySettingsRequest {
  valuationRatePerKg: number | null;
  reorderLevelKg: number | null;
}

export interface ManualStockInRequest {
  commodityId: string;
  storeId: string;
  quantityKg: number;
  remarks?: string;
  idempotencyKey?: string;
}

export interface ManualStockOutRequest {
  commodityId: string;
  storeId: string;
  quantityKg: number;
  remarks?: string;
  idempotencyKey?: string;
}

export interface InventoryItemDto {
  id: string;
  fpcId: string;
  itemType: InventoryItemType;
  code: string;
  name: string;
  category: string;
  unit: string;
  quantityOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
  valuationRatePerKg: number | null;
  stockValue: number | null;
  reorderLevelKg: number | null;
  isLowStock: boolean;
  isOutOfStock: boolean;
  isActive: boolean;
  stocks: InventoryItemStockDto[];
  createdAtUtc: string | null;
  lastModifiedAtUtc: string | null;
}
