import type { InventoryFilterParams } from './inventoryCommon.types';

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

export interface StockTransferPostingDto {
  postedAtUtc: string | null;
  sourceOnHandBefore: number | null;
  sourceOnHandAfter: number | null;
  destinationOnHandBefore: number | null;
  destinationOnHandAfter: number | null;
  sourceMovementId: string | null;
  destinationMovementId: string | null;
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
