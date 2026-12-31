import type {
  InventoryFilterParams,
  InventoryItemStockDto,
  InventoryMovementDto,
  InventoryUnitTotalDto,
} from './inventoryCommon.types';

export type FarmerProductStockStatus = 'Active' | 'LowStock' | 'OutOfStock' | 'Inactive';
export type FarmerProductStatusFilter =
  | ''
  | 'Active'
  | 'LowStock'
  | 'OutOfStock'
  | 'Inactive'
  | 'ReorderNotConfigured';
export type FarmerProductDatePreset =
  | 'all'
  | 'today'
  | 'last7'
  | 'last30'
  | 'thisFy'
  | 'custom';

export interface InventoryFarmerProductFilterParams extends InventoryFilterParams {
  search?: string;
  category?: string;
  storeId?: string;
  stockStatus?: FarmerProductStatusFilter;
  supplierId?: string;
  unit?: string;
  dateFrom?: string;
  dateTo?: string;
  fpcId?: string;
}

export interface InventoryFarmerProductUnitItemDto {
  inputProductId: string;
  name: string;
  quantity: number;
  unit: string;
}

export interface InventoryFarmerProductUnitGroupDto {
  groupKey: 'KG' | 'BAGS' | 'OTHER_UNITS';
  title: string;
  subtitle: string;
  unit: string | null;
  totalQuantity: number | null;
  items: InventoryFarmerProductUnitItemDto[];
}

export interface InventoryFarmerProductRowDto {
  inputProductId: string;
  fpcId: string;
  sku: string;
  name: string;
  category: string;
  packDescription: string;
  unit: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  purchaseValue: number | null;
  unitCost: number | null;
  costBasis:
    | 'ZeroStock'
    | 'BatchCost'
    | 'BatchPlusManualRate'
    | 'PartialBatchCost'
    | 'ManualRate'
    | 'NotConfigured';
  isPartialCost: boolean;
  reorderLevel: number | null;
  manualValuationRate: number | null;
  supplierId: string | null;
  supplierName: string | null;
  supplierCount: number;
  isActive: boolean;
  isLowStock: boolean;
  isOutOfStock: boolean;
  stockStatus: FarmerProductStockStatus;
  godownCount: number;
  lastMovementAtUtc: string | null;
}

export interface InventoryFarmerProductSummaryDto {
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingReceiptsCount: number;
  periodLabel: string;
  isCustomDateRange: boolean;
  stockInByUnit: InventoryUnitTotalDto[];
  stockOutByUnit: InventoryUnitTotalDto[];
  totalInventoryValue: number | null;
  valuationPartial: boolean;
  valuationConfiguredCount: number;
  unconfiguredValuationCount: number;
  reorderConfiguredCount: number;
  reorderNotConfiguredCount: number;
}

export interface InventoryFarmerProductRegisterDto {
  items: InventoryFarmerProductRowDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex: number;
  lastItemIndex: number;
  summary: InventoryFarmerProductSummaryDto;
  unitGroups: InventoryFarmerProductUnitGroupDto[];
  availableUnits: string[];
}

export interface InventoryFarmerProductBatchDto {
  batchId: string;
  rootLotId: string;
  storeId: string;
  storeName: string;
  batchNumber: string;
  supplierId: string | null;
  supplierName: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  remainingQuantity: number;
  unit: string;
  originalUnitCost: number | null;
  lineValue: number | null;
}

export interface InventoryFarmerProductSupplierDto {
  supplierId: string;
  supplierName: string;
  supplierSku: string;
  unitPrice: number;
  isPreferred: boolean;
}

export interface InventoryFarmerProductDetailDto {
  inputProductId: string;
  fpcId: string;
  sku: string;
  name: string;
  category: string;
  packDescription: string;
  unit: string;
  isActive: boolean;
  isBatchTracked: boolean;
  isExpiryTracked: boolean;
  isManufacturingDateTracked: boolean;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderLevel: number | null;
  manualValuationRate: number | null;
  unitCost: number | null;
  purchaseValue: number | null;
  costBasis: InventoryFarmerProductRowDto['costBasis'];
  isPartialCost: boolean;
  isLowStock: boolean;
  isOutOfStock: boolean;
  stockStatus: FarmerProductStockStatus;
  stocks: InventoryItemStockDto[];
  batches: InventoryFarmerProductBatchDto[];
  suppliers: InventoryFarmerProductSupplierDto[];
  recentMovements: InventoryMovementDto[];
}

export interface UpdateInventoryFarmerProductSettingsRequest {
  reorderLevel: number | null;
  valuationRate: number | null;
}

export interface InventoryFarmerProductSettingDto {
  inputProductId: string;
  fpcId: string;
  sku: string;
  name: string;
  unit: string;
  reorderLevel: number | null;
  valuationRate: number | null;
  lastModifiedAtUtc: string | null;
  lastModifiedByUserId: string | null;
}
