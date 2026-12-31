import type {
  InventoryCommodityDistributionDto,
  InventoryMovementDto,
} from './inventoryCommon.types';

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
  farmerProductLowStockConfigured: boolean;
  totalGodowns: number;
  activeGodowns: number;
  activeReservationCount: number;
  totalReservedQuantity: number;
  commodityInventoryValue: number | null;
  commodityValuationPartial: boolean;
  unconfiguredCommodityValuationCount: number;
  farmerProductInventoryValue: number | null;
  stockInTodayQuantity: number;
  stockOutTodayQuantity: number;
  todayUnit: string;
  farmerProductUnit: string;
  farmerProductStockInTodayQuantity: number;
  farmerProductStockOutTodayQuantity: number;
  commodityDistribution: InventoryCommodityDistributionDto[];
  farmerProductsByUnit: InventoryFarmerProductUnitDto[];
  movementTrend: InventoryTrendPointDto[];
  godownDistribution: InventoryGodownDistributionDto[];
  recentOperations: InventoryMovementDto[];
  selectedDays: number;
}

export interface InventoryReconciliationIssueDto {
  checkCode: string;
  severity: string;
  storeId: string | null;
  storeName: string | null;
  itemRefId: string | null;
  itemName: string | null;
  unit: string | null;
  expectedValue: number | null;
  actualValue: number | null;
  difference: number | null;
  message: string;
}

export interface InventoryReconciliationReportDto {
  fpcId: string;
  generatedAtUtc: string;
  isHealthy: boolean;
  totalChecksRun: number;
  issueCount: number;
  issues: InventoryReconciliationIssueDto[];
}
