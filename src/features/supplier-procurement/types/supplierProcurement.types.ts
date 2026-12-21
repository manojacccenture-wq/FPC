export type PurchaseOrderStatus =
  | 'PendingDelivery'
  | 'PartiallyReceived'
  | 'Received'
  | 'Cancelled';

import type { PaginationParams } from '../../../shared/types/pagination.types';

export type InputProductCategory =
  | 'Seeds'
  | 'Fertiliser'
  | 'Pesticide'
  | 'Equipment'
  | 'Tools'
  | 'FarmingInputs';

export type CatalogueCategoryFilter = 'All' | InputProductCategory;

export interface CatalogueFilterParams extends Partial<PaginationParams> {
  search?: string;
  category?: CatalogueCategoryFilter;
  supplierId?: string;
  pageNumber?: number;
  pageSize?: number;
}

export type SupplyType = 'IntraState' | 'InterState';

export interface CatalogueItemDto {
  productId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  sku: string;
  unit: string;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent?: number;
  sgstRatePercent?: number;
  igstRatePercent?: number;
  supplyType?: SupplyType;
  availableQuantity: number;
  availabilityLabel: string;
  supplierId?: string | null;
  supplierCode: string;
  supplierName: string;
  supplierSku: string;
  batchNumber?: string | null;
  expiryDate?: string | null;
  isActive: boolean;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
  linkedSupplierCount?: number;
  storeOnHandQuantity?: number;
}

export interface CatalogueStoreAvailabilityDto {
  storeId: string;
  storeName: string;
  onHandQuantity: number;
  unit: string;
}

export interface InputProductSupplierDto {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierSku: string;
  unitPrice: number;
  isPreferred: boolean;
}

export interface InputProductBatchDto {
  id: string;
  batchNumber: string;
  expiryDate?: string | null;
  availableQuantity: number;
  supplierId?: string | null;
  supplierName?: string | null;
  reservedQuantity?: number;
  availableToOrderQuantity?: number;
}

export interface CatalogueProductDetailDto {
  productId: string;
  commodityId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  sku: string;
  unit: string;
  isActive: boolean;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent?: number;
  sgstRatePercent?: number;
  igstRatePercent?: number;
  suppliers: InputProductSupplierDto[];
  batches: InputProductBatchDto[];
  storeAvailability: CatalogueStoreAvailabilityDto[];
  totalAvailableToOrder?: number;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
}

export interface InputProductDto {
  id: string;
  commodityId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  sku: string;
  isActive: boolean;
  supplierLinks: InputProductSupplierDto[];
  batches: InputProductBatchDto[];
  createdAtUtc: string;
  commodityCode?: string;
  commodityName?: string;
  commodityItemKind?: string;
  gstConfigured?: boolean;
  cgstRatePercent?: number;
  sgstRatePercent?: number;
  igstRatePercent?: number;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
}

export interface NextPoNumberDto {
  poNumber: string;
}

export interface CreatePurchaseOrderLineRequest {
  inputProductId: string;
  quantity: number;
  unit?: string;
}

export interface CreatePurchaseOrderRequest {
  supplierId: string;
  storeId: string;
  orderDate: string;
  expectedDeliveryDate: string;
  remarks?: string | null;
  lines: CreatePurchaseOrderLineRequest[];
  idempotencyKey?: string | null;
}

export interface PreviewPurchaseOrderTaxRequest {
  supplierId: string;
  storeId: string;
  orderDate: string;
  lines: CreatePurchaseOrderLineRequest[];
}

export interface PurchaseOrderTaxPreviewLineDto {
  inputProductId: string;
  productName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstConfigured: boolean;
  supplyType: SupplyType;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  gstPercentage: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

export interface TaxBlockingIssueDto {
  code: string;
  field: string;
  message: string;
  inputProductId?: string | null;
}

export interface PurchaseOrderTaxPreviewDto {
  supplyType: SupplyType;
  hasUnconfiguredTaxWarning: boolean;
  subtotalAmount: number;
  gstAmount: number;
  grandTotalAmount: number;
  grandTotalInWords: string;
  lines: PurchaseOrderTaxPreviewLineDto[];
  canCreate?: boolean;
  blockingIssues?: TaxBlockingIssueDto[];
}

export interface PurchaseOrderSupplierDto {
  id: string;
  code: string;
  name: string;
  gstin: string;
  contactPerson: string;
  phone: string;
  address: string;
  paymentTermsDays: number;
}

export interface PurchaseOrderStoreDto {
  id: string;
  code: string;
  name: string;
  location: string;
  address: string;
  managerName: string;
  contactPhone: string;
}

export interface PurchaseOrderLineDto {
  id: string;
  inputProductId: string;
  productName: string;
  category: InputProductCategory;
  packDescription: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstPercentage: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
  receivedQuantity: number;
  remainingQuantity: number;
  displayOrder: number;
  cgstRatePercent?: number;
  cgstAmount?: number;
  sgstRatePercent?: number;
  sgstAmount?: number;
  igstRatePercent?: number;
  igstAmount?: number;
  acceptedQuantity?: number;
  rejectedQuantity?: number;
}

export type ReceiptInspectionStatus = 'PendingInspection' | 'Completed' | 'PartiallyAccepted';

export interface GoodsReceiptLineBatchDto {
  id: string;
  batchNumber?: string | null;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  isExpiredAtReceipt?: boolean;
  receivedQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  rejectionReason?: string | null;
  storeInputBatchId?: string | null;
}

export interface GoodsReceiptLineDto {
  id: string;
  purchaseOrderLineId: string;
  productName: string;
  receivedQuantity: number;
  unit: string;
  batchNumber?: string | null;
  acceptedQuantity?: number;
  rejectedQuantity?: number;
  damagedQuantity?: number;
  rejectionReason?: string | null;
  batches?: GoodsReceiptLineBatchDto[];
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
}

export interface GoodsReceiptDto {
  id: string;
  deliveryChallanNumber: string;
  receivingOfficer?: string | null;
  inspectionNotes?: string | null;
  receivedAtUtc: string;
  receivedByUserId?: string | null;
  lines: GoodsReceiptLineDto[];
  inspectionStatus?: ReceiptInspectionStatus;
  inspectedAtUtc?: string | null;
  inspectedByUserId?: string | null;
  inspectorName?: string | null;
}

export interface PurchaseOrderDetailDto {
  id: string;
  poNumber: string;
  financialYear: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  subtotalAmount: number;
  gstAmount: number;
  grandTotalAmount: number;
  grandTotalInWords: string;
  remarks?: string | null;
  hasUnconfiguredTaxWarning: boolean;
  supplier: PurchaseOrderSupplierDto;
  store: PurchaseOrderStoreDto;
  lines: PurchaseOrderLineDto[];
  receipts: GoodsReceiptDto[];
  createdAtUtc: string;
  createdByUserId?: string | null;
  supplyType?: SupplyType | null;
  supplierStateCode?: number | null;
  placeOfSupplyStateCode?: number | null;
  cancelledAtUtc?: string | null;
  cancelledByUserId?: string | null;
  cancellationReason?: string | null;
}

export interface PurchaseOrderListItemDto {
  id: string;
  poNumber: string;
  orderDate: string;
  supplierCode: string;
  supplierName: string;
  storeCode: string;
  storeName: string;
  storeLocation: string;
  grandTotalAmount: number;
  expectedDeliveryDate: string;
  status: PurchaseOrderStatus;
  hasOutstanding: boolean;
}

export interface PurchaseOrderFilterParams extends Partial<PaginationParams> {
  status?: PurchaseOrderStatus | 'All' | '';
  search?: string;
  supplierId?: string;
  storeId?: string;
  fromDate?: string;
  toDate?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface PurchaseOrderSummaryDto {
  totalOrders: number;
  pendingDeliveryCount: number;
  partiallyReceivedCount: number;
  receivedCount: number;
  cancelledCount: number;
  totalValue: number;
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

export interface PurchaseOrderDocumentDto {
  documentTitle: string;
  order: PurchaseOrderDetailDto;
  seller: FpcLetterheadDto;
}

export interface ReceivableLineDto {
  lineId: string;
  inputProductId: string;
  productName: string;
  category: InputProductCategory;
  packDescription: string;
  quantity: number;
  unit: string;
  receivedQuantity: number;
  remainingQuantity: number;
  isBatchTracked: boolean;
  isExpiryTracked: boolean;
  isManufacturingDateTracked: boolean;
}

export interface PurchaseOrderReceivableDto {
  purchaseOrderId: string;
  poNumber: string;
  supplierName: string;
  storeName: string;
  status: PurchaseOrderStatus;
  lines: ReceivableLineDto[];
}

export interface CreateGoodsReceiptBatchRequest {
  batchNumber?: string | null;
  expiryDate?: string | null;
  manufacturingDate?: string | null;
  receivedQuantity: number;
  acceptedQuantity?: number;
  rejectedQuantity?: number;
  damagedQuantity?: number;
  rejectionReason?: string | null;
}

export interface CreateGoodsReceiptLineRequest {
  purchaseOrderLineId: string;
  receivingNow: number;
  acceptedQuantity?: number;
  rejectedQuantity?: number;
  damagedQuantity?: number;
  rejectionReason?: string | null;
  batches?: CreateGoodsReceiptBatchRequest[];
}

export interface CreateGoodsReceiptRequest {
  deliveryChallanNumber: string;
  receivingOfficer?: string | null;
  inspectionNotes?: string | null;
  lines: CreateGoodsReceiptLineRequest[];
  idempotencyKey?: string | null;
  inspectorName?: string | null;
  inspectionStatus?: ReceiptInspectionStatus | null;
}

export interface GoodsReceiptResultLineDto {
  purchaseOrderLineId: string;
  productName: string;
  ordered: number;
  previouslyReceived: number;
  receivedNow: number;
  newReceived: number;
  remaining: number;
  acceptedNow?: number;
  rejectedNow?: number;
  damagedNow?: number;
  rejectionReason?: string | null;
  batchCount?: number;
  batches?: GoodsReceiptLineBatchDto[];
}

export interface GoodsReceiptResultDto {
  receiptId: string;
  purchaseOrderId: string;
  poNumber: string;
  newStatus: PurchaseOrderStatus;
  lines: GoodsReceiptResultLineDto[];
  stockUpdated: boolean;
  inventoryEventCount: number;
  inspectionStatus?: ReceiptInspectionStatus;
}

export interface EligibleSuppliersRequest {
  productIds: string[];
}

export interface EligibleSupplierLineDto {
  inputProductId: string;
  supplierSku: string;
  unitPrice: number;
  isPreferred: boolean;
}

export interface EligibleSupplierDto {
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  gstin: string;
  state: string;
  preferredLineCount: number;
  lines: EligibleSupplierLineDto[];
}

export interface EligibleSupplierListDto {
  suppliers: EligibleSupplierDto[];
}

export interface CancelPurchaseOrderRequest {
  reason: string;
}

export interface ValidateCartLineRequest {
  productId: string;
  quantity: number;
  supplierId?: string | null;
}

export interface ValidateCartRequest {
  items: ValidateCartLineRequest[];
}

export interface CartValidationIssueDto {
  code: string;
  message: string;
  productId: string;
}

export interface ValidatedCartItemDto {
  productId: string;
  product?: CatalogueItemDto | null;
  requestedQuantity: number;
  clampedQuantity: number;
  isValid: boolean;
  issueCode?: string | null;
  issueMessage?: string | null;
}

export interface CartValidationResultDto {
  items: ValidatedCartItemDto[];
  issues: CartValidationIssueDto[];
}

export interface CartItemState {
  productId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  sku: string;
  unit: string;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent?: number;
  sgstRatePercent?: number;
  igstRatePercent?: number;
  supplyType?: SupplyType;
  availableQuantity: number;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierSku: string;
  quantity: number;
}

export interface CartPricingLine {
  productId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured: boolean;
  cgstRatePercent?: number;
  cgstAmount?: number;
  sgstRatePercent?: number;
  sgstAmount?: number;
  igstRatePercent?: number;
  igstAmount?: number;
  supplyType?: SupplyType;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

export interface CartTotals {
  lines: CartPricingLine[];
  totalItems: number;
  totalUnits: number;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
}

export interface CreateInputProductRequest {
  commodityId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
}

export interface UpdateInputProductRequest extends CreateInputProductRequest {
  isActive: boolean;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
  linkedSupplierCount?: number;
  storeOnHandQuantity?: number;
}

export interface LinkInputProductSupplierRequest {
  supplierId: string;
  supplierSku?: string | null;
  unitPrice: number;
  isPreferred?: boolean;
}

export interface AddInputProductBatchRequest {
  batchNumber: string;
  expiryDate?: string | null;
  availableQuantity: number;
  supplierId?: string | null;
}
