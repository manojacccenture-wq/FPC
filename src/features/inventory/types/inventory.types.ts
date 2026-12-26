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
  movementType?: '' | InventoryMovementKind;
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

export interface InventoryItemStockDto {
  storeId: string;
  storeName: string;
  storeCode: string;
  quantityOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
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

export interface InventoryCommodityDistributionDto {
  commodityId?: string;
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

export interface InventoryUnitTotalDto {
  unit: string;
  quantity: number;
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

// =========================================================================
// Inter-Godown Stock Transfers (Produce + Input FEFO + Maker-Checker)
// =========================================================================

export type StockDomain = 'Produce' | 'Input';
export type TransferPurpose = 'Standard' | 'QuarantineDisposal';
export type StockTransferStatus =
  | 'Draft'
  | 'Pending'
  | 'Completed'
  | 'PartiallyReversed'
  | 'Reversed'
  | 'Rejected'
  | 'Cancelled';

export interface StockTransferFilterParams extends InventoryFilterParams {
  search?: string;
  stockDomain?: '' | StockDomain;
  status?: '' | StockTransferStatus;
  transferPurpose?: '' | TransferPurpose;
  fromStoreId?: string;
  toStoreId?: string;
  storeId?: string;
  dateFrom?: string;
  dateTo?: string;
  fpcId?: string;
}

export interface StockTransferFiltersState {
  search: string;
  stockDomain: '' | StockDomain;
  fromStoreId: string;
  toStoreId: string;
  status: '' | StockTransferStatus;
  dateFrom: string;
  dateTo: string;
}

export interface StockTransferFormState {
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  itemRefId: string;
  itemLabel: string;
  itemUnit: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: string;
  expiredExceptionReason: string;
  remarks: string;
}

export interface StockTransferSummaryDto {
  totalTransfers: number;
  draftCount: number;
  pendingCount: number;
  completedCount: number;
  partiallyReversedCount: number;
  reversedCount: number;
  rejectedCount: number;
  cancelledCount: number;
  thisMonthCount: number;
}

export interface StockTransferListItemDto {
  id: string;
  fpcId: string;
  referenceNumber: string;
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  isQuarantineTransfer: boolean;
  itemRefId: string;
  commodityId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  quantity: number;
  reversedQuantity: number;
  netTransferredQuantity: number;
  status: StockTransferStatus;
  createdByUserId: string | null;
  createdByName: string | null;
  createdAtUtc: string;
  lastModifiedAtUtc: string | null;
  submittedByUserId: string | null;
  submittedByName: string | null;
  submittedAtUtc: string | null;
  reviewedByUserId: string | null;
  reviewedByName: string | null;
  reviewedAtUtc: string | null;
  isSelfApproved: boolean;
}

export interface StockTransferRegisterDto {
  items: StockTransferListItemDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex: number;
  lastItemIndex: number;
}

export interface StockTransferStatusHistoryDto {
  id: string;
  fromStatus: StockTransferStatus | null;
  toStatus: StockTransferStatus;
  action: string;
  actorUserId: string | null;
  actorName: string;
  reason: string | null;
  quantityAffected: number | null;
  isSelfApproved: boolean;
  selfApprovalJustification: string | null;
  eligibleApproverCountSnapshot: number | null;
  createdAtUtc: string;
}

export interface StockTransferLineageEdgeDto {
  id: string;
  rootLotId: string;
  parentBatchId: string | null;
  parentBatchNumber: string | null;
  childBatchId: string | null;
  childBatchNumber: string | null;
  edgeKind: string;
  transferRequestId: string | null;
  originalEdgeId: string | null;
  movementReferenceType: string;
  movementReferenceId: string;
  quantity: number;
  unit: string;
  unitCostSnapshot: number | null;
  allocatedValue: number | null;
  createdAtUtc: string;
}

export interface StockTransferDetailDto {
  id: string;
  fpcId: string;
  referenceNumber: string;
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  isQuarantineTransfer: boolean;
  expiredExceptionReason: string | null;
  itemRefId: string;
  commodityId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  toStoreIsQuarantine: boolean;
  quantity: number;
  reversedQuantity: number;
  reversibleQuantity: number;
  batchSelectionMode: 'FEFO';
  status: StockTransferStatus;
  createdByUserId: string | null;
  createdByName: string | null;
  createdAtUtc: string;
  lastModifiedByUserId: string | null;
  lastModifiedByName: string | null;
  lastModifiedAtUtc: string | null;
  submittedByUserId: string | null;
  submittedByName: string | null;
  submittedAtUtc: string | null;
  reviewedByUserId: string | null;
  reviewedByName: string | null;
  reviewedAtUtc: string | null;
  cancelledByUserId: string | null;
  cancelledByName: string | null;
  cancelledAtUtc: string | null;
  reversedByUserId: string | null;
  reversedByName: string | null;
  reversedAtUtc: string | null;
  isSelfApproved: boolean;
  selfApprovalJustification: string | null;
  eligibleApproverCountSnapshot: number | null;
  remarks: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  reversalReason: string | null;
  linkedOriginalTransferId: string | null;
  statusHistory: StockTransferStatusHistoryDto[];
  lineageEdges: StockTransferLineageEdgeDto[];
  posting: StockTransferPostingDto | null;
}

export interface StockTransferPostingDto {
  postedAtUtc: string | null;
  sourceOnHandBefore: number | null;
  sourceOnHandAfter: number | null;
  destinationOnHandBefore: number | null;
  destinationOnHandAfter: number | null;
  sourceMovementId: string | null;
  destinationMovementId: string | null;
}

export interface StockTransferPreviewRequest {
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  itemRefId: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: number;
  batchSelectionMode?: 'FEFO';
  includeExpired?: boolean;
  expiredExceptionReason?: string;
}

export interface StockTransferPreviewChecksDto {
  sourceSufficient: boolean;
  batchPoolSufficient: boolean;
  destinationValid: boolean;
  referenceUnique: boolean;
}

export interface StockTransferPreviewDto {
  stockDomain: StockDomain;
  itemRefId: string;
  itemName: string;
  itemCode: string;
  unit: string;
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  sourceOnHand: number;
  sourceReserved: number;
  sourceAvailable: number;
  sourceRemainingOnHand: number;
  sourceRemainingAvailable: number;
  destinationOnHand: number;
  destinationProjectedOnHand: number;
  transferableQuantity: number;
  batchPoolAvailable: number | null;
  isValid: boolean;
  failureCode: string | null;
  failureMessage: string | null;
  checks: StockTransferPreviewChecksDto;
}

export interface CreateStockTransferDraftRequest {
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  itemRefId: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: number;
  batchSelectionMode?: 'FEFO';
  includeExpired?: boolean;
  expiredExceptionReason?: string;
  remarks?: string;
  idempotencyKey?: string;
}

export interface UpdateStockTransferDraftRequest {
  transferPurpose: TransferPurpose;
  itemRefId: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: number;
  batchSelectionMode?: 'FEFO';
  includeExpired?: boolean;
  expiredExceptionReason?: string;
  remarks?: string;
}

export interface StockTransferPolicyDto {
  fpcId: string;
  requireIndependentApprover: boolean;
  allowSingleAdminSelfApproval: boolean;
  liveEligibleApproverCount: number;
  makerCheckerMandatory: boolean;
  updatedByUserId: string | null;
  updatedByName: string | null;
  updatedReason: string | null;
  updatedAtUtc: string | null;
}

export interface UpdateStockTransferPolicyRequest {
  allowSingleAdminSelfApproval: boolean;
  reason?: string;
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

export interface LotLineageReportDto {
  rootLotId: string;
  fpcId: string;
  batchNumber: string;
  unit: string;
  originQuantity: number;
  originValue: number | null;
  activeRemainingQuantity: number;
  activeRemainingValue: number | null;
  edges: StockTransferLineageEdgeDto[];
}
