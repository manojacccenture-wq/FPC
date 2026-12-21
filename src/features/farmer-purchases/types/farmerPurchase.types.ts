import type { PaginationParams } from '../../../shared/types/pagination.types';

export type FarmerPricingMethod = 'Manual' | 'MarginPercentage';
export type FarmerReversalType = 'Full' | 'Partial';
export type FarmerSalePaymentMethod = 'FarmerWallet' | 'Cash' | 'Upi';
export type InputProductApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Revoked';
export type FarmerPurchaseStatus = 'Issued' | 'PartiallyCancelled' | 'Cancelled';
export type FarmerRefundStatus = 'NotApplicable' | 'PendingRefund' | 'RefundCompleted';

export interface FarmerCatalogueFilterParams extends Partial<PaginationParams> {
  search?: string;
  category?: string;
  storeId?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface FarmerCatalogueItemDto {
  productId: string;
  name: string;
  sku: string;
  category: string;
  packDescription: string;
  unit: string;
  unitPrice: number | null;
  requiresStoreSelection?: boolean;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
  supplyType: 'IntraState' | 'InterState';
  availableQuantity: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
}

export interface FarmerPurchaseLineRequest {
  inputProductId: string;
  quantity: number;
  unit?: string | null;
}

export interface FarmerPurchaseQuoteRequest {
  farmerId: string;
  storeId: string;
  lines: FarmerPurchaseLineRequest[];
}

export interface FarmerQuoteBatchAllocationDto {
  storeInputBatchId: string;
  batchNumber: string;
  expiryDate?: string | null;
  allocatedQuantity: number;
}

export interface FarmerPurchaseQuoteLineDto {
  inputProductId: string;
  name: string;
  sku: string;
  category: string;
  packDescription: string;
  unit: string;
  requestedQuantity: number;
  availableStoreQuantity: number;
  unitPrice: number;
  gstRatePercent: number;
  gstConfigured: boolean;
  supplyType: string;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
  isAvailable: boolean;
  inclusiveUnitPrice: number;
  batchAllocations: FarmerQuoteBatchAllocationDto[];
}

export interface FarmerQuoteBlockingIssueDto {
  code: string;
  field: string;
  message: string;
  inputProductId?: string | null;
}

export interface FarmerPurchaseQuoteDto {
  farmerId: string;
  farmerCode: string;
  farmerName: string;
  storeId: string;
  storeCode: string;
  storeName: string;
  farmerEligible: boolean;
  subtotalAmount: number;
  gstAmount: number;
  grandTotalAmount: number;
  grandTotalInWords: string;
  hasUnconfiguredTaxWarning: boolean;
  postedWalletBalance: number;
  activeWalletHolds: number;
  availableWalletBalance: number;
  walletSufficient: boolean;
  lines: FarmerPurchaseQuoteLineDto[];
  blockingIssues: FarmerQuoteBlockingIssueDto[];
  canSubmit: boolean;
  supplyType: string;
}

export interface CreateFarmerPurchaseRequest {
  farmerId: string;
  storeId: string;
  paymentMethod: FarmerSalePaymentMethod;
  upiReference?: string | null;
  remarks?: string | null;
  lines: FarmerPurchaseLineRequest[];
  idempotencyKey?: string | null;
}

export interface FarmerPurchaseLineBatchAllocationDto {
  id: string;
  storeInputBatchId: string;
  batchNumber: string;
  expiryDate?: string | null;
  allocatedQuantity: number;
  returnedQuantity: number;
  remainingReturnableQuantity: number;
}

export interface FarmerPurchaseLineDto {
  id: string;
  inputProductId: string;
  productName: string;
  sku: string;
  category: string;
  packDescription: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRatePercent: number;
  gstConfigured: boolean;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
  displayOrder: number;
  inclusiveUnitPrice: number;
  returnedQuantity: number;
  batchAllocations: FarmerPurchaseLineBatchAllocationDto[];
}

export interface FarmerPurchasePaymentDto {
  id: string;
  method: string;
  amount: number;
  reference?: string | null;
  collectedAtUtc: string;
  collectedByUserId?: string | null;
}

export interface FarmerPurchaseFarmerDto {
  id: string;
  memberCode: string;
  fullName: string;
  mobileNumber: string;
  village: string;
  district: string;
  state: string;
  address: string;
}

export interface FarmerPurchaseStoreDto {
  id: string;
  code: string;
  name: string;
  address: string;
  managerName: string;
  contactPhone: string;
}

export interface FarmerPurchaseActorDto {
  userId?: string | null;
  displayName: string;
}

export interface FarmerPurchaseReversalSummaryDto {
  id: string;
  reversalNumber: string;
  reversalType: string;
  reversedAtUtc: string;
  reason: string;
  reversedTotalAmount: number;
  refundStatus: FarmerRefundStatus | string;
  refundMethod?: string | null;
  refundAmount: number;
  refundReference?: string | null;
  refundedAtUtc?: string | null;
}

export interface FarmerPurchaseDetailDto {
  id: string;
  transactionNumber: string;
  receiptNumber: string;
  financialYear: string;
  transactionDate: string;
  issuedAtUtc: string;
  status: FarmerPurchaseStatus | string;
  paymentStatus: string;
  paymentMethod: string;
  paymentReference?: string | null;
  subtotalAmount: number;
  gstAmount: number;
  grandTotalAmount: number;
  grandTotalInWords: string;
  remarks?: string | null;
  hasUnconfiguredTaxWarning: boolean;
  supplyType: string;
  farmer: FarmerPurchaseFarmerDto;
  store: FarmerPurchaseStoreDto;
  issuedBy: FarmerPurchaseActorDto;
  lines: FarmerPurchaseLineDto[];
  payment?: FarmerPurchasePaymentDto | null;
  walletOpeningBalance: number;
  walletDebitAmount: number;
  walletClosingBalance: number;
  reversedSubtotalAmount: number;
  reversedGstAmount: number;
  reversedTotalAmount: number;
  cancelledAtUtc?: string | null;
  lastReversedAtUtc?: string | null;
  cancellationWindowEndsAtUtc: string;
  canCancel: boolean;
  reversals: FarmerPurchaseReversalSummaryDto[];
}

export interface FarmerPurchaseFilterParams extends Partial<PaginationParams> {
  search?: string;
  farmerId?: string;
  storeId?: string;
  paymentMethod?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface FarmerPurchaseListItemDto {
  id: string;
  transactionNumber: string;
  receiptNumber: string;
  transactionDate: string;
  issuedAtUtc: string;
  farmerCode: string;
  farmerName: string;
  storeCode: string;
  storeName: string;
  grandTotalAmount: number;
  paymentMethod: string;
  status: FarmerPurchaseStatus | string;
  paymentStatus: string;
  reversedTotalAmount: number;
  cancellationWindowEndsAtUtc: string;
  canCancel: boolean;
  reversalCount: number;
}

export interface FpcLetterheadDto {
  fpcName: string;
  registeredOffice: string;
  cin: string;
  gstin: string;
  pan: string;
  email: string;
  phone: string;
}

export interface FarmerPurchaseDocumentDto {
  documentTitle: string;
  purchase: FarmerPurchaseDetailDto;
  seller: FpcLetterheadDto;
}

export interface FarmerPurchaseReversalBatchAllocationDto {
  id: string;
  farmerPurchaseLineBatchAllocationId: string;
  storeInputBatchId: string;
  batchNumber: string;
  expiryDate?: string | null;
  returnedQuantity: number;
  saleableReturnedQuantity: number;
  damagedOrUnsaleableQuantity: number;
  restoredToBatchQuantity: number;
}

export interface FarmerPurchaseReversalLineDto {
  id: string;
  farmerPurchaseLineId: string;
  productName: string;
  sku: string;
  category: string;
  packDescription: string;
  unit: string;
  quantity: number;
  inclusiveUnitPrice: number;
  unitPrice: number;
  gstRatePercent: number;
  gstConfigured: boolean;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
  saleableReturnedQuantity: number;
  damagedOrUnsaleableQuantity: number;
  restockCondition: string;
  inspectionNotes?: string | null;
  displayOrder: number;
  batchAllocations: FarmerPurchaseReversalBatchAllocationDto[];
}

export interface ExpiredBatchWriteOffDto {
  id: string;
  farmerPurchaseReversalId: string;
  farmerPurchaseReversalLineId: string;
  farmerPurchaseReversalBatchAllocationId: string;
  storeInputBatchId: string;
  batchNumber: string;
  expiryDate?: string | null;
  unit: string;
  quantity: number;
  originalUnitCost: number;
  totalWriteOffCost: number;
  costBasisSource: string;
  reason: string;
  approvedByUserId?: string | null;
  approvedByDisplayName: string;
  approvedAtUtc: string;
  status: string;
}

export interface FarmerPurchaseReversalDto {
  id: string;
  farmerPurchaseId: string;
  reversalNumber: string;
  financialYear: string;
  reversalType: FarmerReversalType | string;
  reversedAtUtc: string;
  reversedByUserId?: string | null;
  reversedByDisplayName: string;
  reason: string;
  reversedSubtotalAmount: number;
  reversedGstAmount: number;
  reversedTotalAmount: number;
  reversedTotalInWords: string;
  paymentMethod: string;
  walletOpeningBalance: number;
  walletCreditAmount: number;
  walletClosingBalance: number;
  refundStatus: FarmerRefundStatus | string;
  refundMethod?: string | null;
  refundAmount: number;
  refundReference?: string | null;
  refundedAtUtc?: string | null;
  refundProcessedByUserId?: string | null;
  refundRemarks?: string | null;
  transactionNumber: string;
  receiptNumber: string;
  transactionDate: string;
  issuedAtUtc: string;
  purchaseStatus: string;
  farmer: FarmerPurchaseFarmerDto;
  store: FarmerPurchaseStoreDto;
  lines: FarmerPurchaseReversalLineDto[];
  expiredWriteOffs?: ExpiredBatchWriteOffDto[];
}

export interface FarmerPurchaseReversalVoucherDto {
  documentTitle: string;
  reversal: FarmerPurchaseReversalDto;
  seller: FpcLetterheadDto;
}

export interface CancelFarmerPurchaseLineRequest {
  lineId: string;
  returnQty: number;
  saleableQty: number;
  damagedQty: number;
  condition?: string | null;
  notes?: string | null;
}

export interface CancelFarmerPurchaseRequest {
  reversalType: FarmerReversalType;
  reason: string;
  lines?: CancelFarmerPurchaseLineRequest[] | null;
  confirmImmediateRefund?: boolean;
  refundReference?: string | null;
  refundRemarks?: string | null;
  idempotencyKey?: string | null;
  writeOffReason?: string | null;
}

export interface ConfirmFarmerRefundRequest {
  refundReference: string;
  refundedAtUtc?: string | null;
  refundRemarks?: string | null;
  idempotencyKey?: string | null;
  writeOffReason?: string | null;
}

export interface FarmerSellingPriceFilterParams extends Partial<PaginationParams> {
  search?: string;
  storeId?: string;
  productId?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface FarmerSellingPriceConfigDto {
  id: string;
  inputProductId: string;
  productName: string;
  sku: string;
  category: string;
  unit: string;
  storeId?: string | null;
  storeName?: string | null;
  pricingMethod: FarmerPricingMethod | string;
  manualInclusivePrice?: number | null;
  benchmarkCostPrice?: number | null;
  costBasisSource?: string | null;
  marginPercent?: number | null;
  effectiveInclusivePrice: number;
  effectiveFromDate: string;
  effectiveToDate?: string | null;
  isActive: boolean;
  updatedAtUtc: string;
}

export interface UpsertFarmerSellingPriceRequest {
  storeId?: string | null;
  pricingMethod: FarmerPricingMethod;
  manualInclusivePrice?: number | null;
  benchmarkCostPrice?: number | null;
  marginPercent?: number | null;
  effectiveFromDate?: string | null;
  costBasisSource?: string | null;
  effectiveToDate?: string | null;
  remarks?: string | null;
}

export interface InputProductApprovalFilterParams extends Partial<PaginationParams> {
  approvalStatus?: string;
  hasSupplierLink?: boolean;
  search?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface InputProductApprovalItemDto {
  productId: string;
  commodityId: string;
  name: string;
  sku: string;
  category: string;
  packDescription: string;
  unit: string;
  isActive: boolean;
  farmerApprovalStatus: InputProductApprovalStatus | string;
  hasActiveSupplierLink: boolean;
  eligibleStoreStockQuantity: number;
  farmerApprovalUpdatedAtUtc?: string | null;
  farmerApprovalUpdatedByUserId?: string | null;
  farmerApprovalReason?: string | null;
}

export interface UpdateInputProductApprovalRequest {
  toStatus: Exclude<InputProductApprovalStatus, 'Pending'>;
  reason?: string | null;
}

export interface InputProductApprovalHistoryDto {
  id: string;
  inputProductId: string;
  fromStatus: string;
  toStatus: string;
  actionByUserId?: string | null;
  actionByDisplayName: string;
  reason?: string | null;
  createdAtUtc: string;
}

export interface StoreInputBatchFilterParams extends Partial<PaginationParams> {
  storeId?: string;
  inputProductId?: string;
  includeExpired?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

export interface StoreInputBatchDto {
  id: string;
  storeId: string;
  storeName: string;
  inputProductId: string;
  productName: string;
  sku: string;
  commodityId: string;
  unit: string;
  batchNumber: string;
  expiryDate?: string | null;
  sourceInputProductBatchId?: string | null;
  sourceGoodsReceiptId?: string | null;
  receivedQuantity: number;
  issuedQuantity: number;
  returnedSaleableQuantity: number;
  remainingQuantity: number;
  isActive: boolean;
  isExpired: boolean;
  createdAtUtc: string;
}

export interface CreateStoreInputBatchRequest {
  storeId: string;
  inputProductId: string;
  batchNumber: string;
  expiryDate?: string | null;
  quantity: number;
}

export interface FarmerCartItemState {
  productId: string;
  name: string;
  sku: string;
  category: string;
  packDescription: string;
  unit: string;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
  supplyType: 'IntraState' | 'InterState';
  availableQuantity: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
  quantity: number;
}
