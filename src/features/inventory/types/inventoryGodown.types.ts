import type { InventoryMovementDto, InventoryUnitTotalDto } from './inventoryCommon.types';

export interface InventoryGodownSummaryDto {
  totalGodowns: number;
  activeGodowns: number;
  inactiveGodowns: number;
}

export interface InventoryGodownCardDto {
  storeId: string;
  fpcId: string;
  storeName: string;
  storeCode: string;
  storeType: string;
  managerName: string;
  status: string;
  isQuarantineLocation?: boolean;
  commodityQuantityKg: number;
  farmerProductsByUnit: InventoryUnitTotalDto[];
  itemCount: number;
  lowStockAlertCount: number;
  reorderConfiguredItemCount: number;
  lastMovementAtUtc: string | null;
}

export interface InventoryGodownsDto {
  summary: InventoryGodownSummaryDto;
  godowns: InventoryGodownCardDto[];
}

export interface InventoryGodownStockRowDto {
  itemId: string;
  itemType: 'Commodity' | 'FarmerProduct';
  sku: string;
  name: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  unit: string;
  value: number | null;
  isPartialValue: boolean;
  status: 'Active' | 'LowStock' | 'OutOfStock' | 'Inactive';
  lastMovementAtUtc: string | null;
  lastMovementReference: string | null;
}

export interface InventoryGodownDetailDto {
  storeId: string;
  fpcId: string;
  storeName: string;
  storeCode: string;
  storeType: string;
  managerName: string;
  status: string;
  isQuarantineLocation?: boolean;
  addressLine: string;
  district: string;
  state: string;
  pinCode: string;
  contactNumber: string;
  capacityValue: number | null;
  capacityUnit: string | null;
  openingDate: string;
  lastAuditAtUtc: string | null;
  lastAuditStatus: string | null;
  commodityQuantityKg: number;
  commodityItemCount: number;
  commodityValue: number | null;
  commodityValuationPartial: boolean;
  commodityUnvaluedCount: number;
  farmerProductsByUnit: InventoryUnitTotalDto[];
  farmerProductItemCount: number;
  farmerProductValue: number | null;
  farmerProductValuationPartial: boolean;
  farmerProductUnvaluedCount: number;
  totalStoredItems: number;
  stockItems: InventoryGodownStockRowDto[];
  recentMovements: InventoryMovementDto[];
}
