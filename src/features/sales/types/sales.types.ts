import type { QuantityUnit } from '../../../shared/utils/units';

export type SalesOrderStatus = 'Draft' | 'PendingDelivery' | 'Dispatched' | 'Cancelled';
export type SalesLineStatus = 'Confirmed';

export interface SalesBuyerOptionDto {
  buyerId: string;
  buyerCode: string;
  businessName: string;
  label: string;
  creditLimit: number;
  paymentTermsDays: number;
  status: string;
}

export interface SalesProductOptionDto {
  skuId: string;
  commodityId: string;
  commodityName: string;
  sku: string;
  gradeLabel: string;
  baseUnit: QuantityUnit;
  baseSellingRate: number;
  gstRatePercent: number;
  gstRateConfigured: boolean;
  onHandQuantityKg: number;
  reservedQuantityKg: number;
  availableQuantityKg: number;
}

export interface StockAvailabilityDto {
  storeId: string;
  commodityId: string;
  onHandQuantityKg: number;
  reservedQuantityKg: number;
  availableQuantityKg: number;
  unit: string;
}

export interface SalesOrderLineInput {
  salesProductSkuId: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
}

export interface SaveSalesOrderDraftRequest {
  orderId?: string | null;
  buyerId: string;
  dispatchStoreId: string;
  orderDate: string;
  remarks?: string | null;
  lines: SalesOrderLineInput[];
}

export interface SubmitSalesOrderRequest {
  idempotencyKey?: string | null;
}

export interface SalesOrderLineDto {
  id: string;
  commodityId: string;
  salesProductSkuId: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  gradeLabelSnapshot: string;
  baseRateUnitSnapshot: QuantityUnit;
  baseSellingRateSnapshot: number;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  baseQuantityKg: number;
  unitRate: number;
  taxableAmount: number;
  gstRatePercent: number;
  gstAmount: number;
  lineTotalAmount: number;
  lineStatus: SalesLineStatus;
  displayOrder: number;
}

export interface SalesOrderDetailDto {
  id: string;
  orderNumber: string;
  financialYear: string;
  buyerId: string;
  buyerNameSnapshot: string;
  buyerCodeSnapshot: string;
  buyerGstinSnapshot: string;
  buyerAddressSnapshot: string;
  buyerBusinessTypeSnapshot: string;
  buyerContactPersonSnapshot: string;
  buyerMobileSnapshot: string;
  buyerCreditLimitSnapshot: number;
  buyerReference: string;
  dispatchStoreId: string;
  dispatchStoreCodeSnapshot: string;
  dispatchStoreNameSnapshot: string;
  orderDate: string;
  paymentTermsDays: number;
  dueDate: string;
  remarks: string | null;
  status: SalesOrderStatus;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  grandTotalInWords: string;
  creditLimitExceededWarning: boolean;
  creditExposureAmount: number;
  creditExcessAmount: number;
  duplicateBuyerRefWarning: boolean;
  hasUnconfiguredTaxWarning: boolean;
  submittedAtUtc: string | null;
  createdAtUtc: string;
  lines: SalesOrderLineDto[];
}

export interface SalesDocumentFpcDto {
  fpcName: string;
  registeredOffice: string;
  cin: string;
  gstin: string;
  pan: string;
  email: string;
  phone: string;
}

export interface SalesStockReservationLineDto {
  lineId: string;
  commodityId: string;
  productName: string;
  sku: string;
  gradeLabel: string;
  reservedQuantityKg: number;
  status: string;
}

export interface SalesOrderStockReservationSummaryDto {
  storeId: string;
  storeName: string;
  activeReservationCount: number;
  activeReservedQuantityKg: number;
  lines: SalesStockReservationLineDto[];
}

export interface SalesDocumentDto {
  documentTitle: string;
  order: SalesOrderDetailDto;
  seller: SalesDocumentFpcDto;
  stockReservations?: SalesOrderStockReservationSummaryDto | null;
}

export interface SubmitSalesOrderResponse {
  orderId: string;
  orderNumber: string;
  status: SalesOrderStatus;
  grandTotalAmount: number;
  grandTotalInWords: string;
  creditLimitExceededWarning: boolean;
  duplicateBuyerRefWarning: boolean;
}

export interface SalesOrderLineDraft {
  clientId: string;
  skuId: string;
  commodityId: string;
  commodityName: string;
  sku: string;
  gradeLabel: string;
  baseUnit: QuantityUnit;
  baseSellingRate: number;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  gstRatePercent: number;
  gstRateConfigured: boolean;
  availableQuantityKg: number;
}

export interface SalesOrderHeaderState {
  buyerId: string;
  dispatchStoreId: string;
  orderDate: string;
  remarks: string;
}

export interface LineComposerState {
  skuId: string;
  quantity: string;
  unit: QuantityUnit;
  editingClientId: string | null;
}

export interface SalesFeedbackState {
  tone: 'danger' | 'success' | 'warning';
  message: string;
}
