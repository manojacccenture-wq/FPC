import type {
  InputProductCategory,
  PurchaseOrderStatus,
  SupplyType,
} from '../../supplier-procurement/types/supplierProcurement.types';

export type DemoBrand = { readonly __demo: true };

export type DemoFlow03View =
  | 'manage'
  | 'catalogue'
  | 'checkout'
  | 'orders'
  | 'document'
  | 'summary';

export interface DemoStore extends DemoBrand {
  id: string;
  code: string;
  name: string;
  state: string;
  location: string;
  address: string;
  managerName: string;
  contactPhone: string;
}

export interface DemoSupplier extends DemoBrand {
  id: string;
  code: string;
  name: string;
  gstin: string;
  state: string;
  contactPerson: string;
  phone: string;
  address: string;
  paymentTermsDays: number;
}

export interface DemoSupplierLink extends DemoBrand {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierSku: string;
  unitPrice: number;
  isPreferred: boolean;
}

export interface DemoGlobalCommodity extends DemoBrand {
  id: string;
  code: string;
  name: string;
  gstConfigured: boolean;
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
}

export interface DemoInputProduct extends DemoBrand {
  id: string;
  commodityId: string;
  commodityName: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  sku: string;
  isActive: boolean;
  gstConfigured: boolean;
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
  isBatchTracked: boolean;
  isExpiryTracked: boolean;
  isManufacturingDateTracked: boolean;
  storeOnHandQuantity: number;
  supplierLinks: DemoSupplierLink[];
}

export interface DemoCartItem extends DemoBrand {
  productId: string;
  quantity: number;
  supplierId: string;
}

export interface DemoPurchaseOrderLine extends DemoBrand {
  id: string;
  inputProductId: string;
  productName: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  quantity: number;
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
  receivedQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  isBatchTracked: boolean;
  isExpiryTracked: boolean;
  isManufacturingDateTracked: boolean;
}

export interface DemoGoodsReceiptBatch extends DemoBrand {
  id: string;
  batchNumber: string;
  manufacturingDate: string | null;
  expiryDate: string | null;
  receivedQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  rejectionReason: string | null;
}

export interface DemoGoodsReceiptLine extends DemoBrand {
  id: string;
  purchaseOrderLineId: string;
  productName: string;
  unit: string;
  receivedQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  batches: DemoGoodsReceiptBatch[];
}

export interface DemoGoodsReceipt extends DemoBrand {
  id: string;
  receiptNumber: string;
  challanNumber: string;
  receiptDate: string;
  receivingOfficer: string;
  inspectorName: string;
  notes: string;
  lines: DemoGoodsReceiptLine[];
}

export interface DemoPurchaseOrder extends DemoBrand {
  id: string;
  poNumber: string;
  orderDate: string;
  expectedDeliveryDate: string;
  status: PurchaseOrderStatus;
  supplyType: SupplyType;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierGstin: string;
  supplierContactPerson: string;
  supplierPhone: string;
  supplierAddress: string;
  paymentTermsDays: number;
  storeId: string;
  storeCode: string;
  storeName: string;
  storeLocation: string;
  storeAddress: string;
  storeManagerName: string;
  storeContactPhone: string;
  remarks: string;
  cancellationReason: string | null;
  subtotalAmount: number;
  gstAmount: number;
  grandTotalAmount: number;
  lines: DemoPurchaseOrderLine[];
  receipts: DemoGoodsReceipt[];
}

export interface Flow03DemoState {
  activeView: DemoFlow03View;
  stores: DemoStore[];
  suppliers: DemoSupplier[];
  commodities: DemoGlobalCommodity[];
  products: DemoInputProduct[];
  cart: DemoCartItem[];
  selectedSupplierId: string;
  selectedStoreId: string;
  expectedDeliveryDate: string;
  remarks: string;
  orders: DemoPurchaseOrder[];
  activeDocumentOrderId: string | null;
  latestGrnId: string | null;
  nextProductSeq: number;
  nextPoSeq: number;
  nextGrnSeq: number;
  simulatedEvents: string[];
}
