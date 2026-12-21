import { computeLineTaxBreakdown, roundTaxAmount } from '../../../shared/utils/tax';
import type {
  CartPricingLine,
  CatalogueCategoryFilter,
  CatalogueItemDto,
  InputProductCategory,
  PurchaseOrderDocumentDto,
  PurchaseOrderListItemDto,
  PurchaseOrderSummaryDto,
  ReceivableLineDto,
  SupplyType,
} from '../../supplier-procurement/types/supplierProcurement.types';
import { roundQuantity } from '../../supplier-procurement/utils/supplierProcurement.utils';
import type {
  DemoCartItem,
  DemoGoodsReceipt,
  DemoGoodsReceiptBatch,
  DemoGoodsReceiptLine,
  DemoInputProduct,
  DemoPurchaseOrder,
  DemoPurchaseOrderLine,
  DemoStore,
  DemoSupplier,
  Flow03DemoState,
} from './demo.types';

/**
 * Pure in-memory demo service for Flow 03.
 * ZERO network calls, ZERO RTK Query hooks, ZERO localStorage/sessionStorage persistence.
 */

export function resolveDemoSupplyType(
  supplier: DemoSupplier | undefined,
  store: DemoStore | undefined
): SupplyType {
  if (!supplier || !store) return 'IntraState';
  return supplier.state.trim().toLowerCase() === store.state.trim().toLowerCase()
    ? 'IntraState'
    : 'InterState';
}

export function getPreferredOffer(product: DemoInputProduct, preferredSupplierId?: string) {
  if (preferredSupplierId) {
    const exact = product.supplierLinks.find((l) => l.supplierId === preferredSupplierId);
    if (exact) return exact;
  }
  return product.supplierLinks.find((l) => l.isPreferred) ?? product.supplierLinks[0] ?? null;
}

export function toCatalogueItems(
  products: ReadonlyArray<DemoInputProduct>,
  supplier: DemoSupplier | undefined,
  store: DemoStore | undefined,
  search: string,
  category: CatalogueCategoryFilter
): CatalogueItemDto[] {
  const q = search.trim().toLowerCase();
  const supplyType = resolveDemoSupplyType(supplier, store);

  return products
    .filter((p) => p.isActive && p.supplierLinks.length > 0)
    .filter((p) => category === 'All' || p.category === category)
    .filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.commodityName.toLowerCase().includes(q) ||
        p.supplierLinks.some((s) => s.supplierName.toLowerCase().includes(q))
      );
    })
    .map((product) => {
      const offer = getPreferredOffer(product, supplier?.id)!;
      const totalGst = product.gstConfigured
        ? supplyType === 'IntraState'
          ? roundTaxAmount(product.cgstRatePercent + product.sgstRatePercent)
          : roundTaxAmount(product.igstRatePercent)
        : 0;

      return {
        productId: product.id,
        name: product.name,
        category: product.category,
        packDescription: product.packDescription,
        sku: product.sku,
        unit: product.unit,
        unitPrice: offer.unitPrice,
        gstPercentage: totalGst,
        gstConfigured: product.gstConfigured,
        cgstRatePercent: product.cgstRatePercent,
        sgstRatePercent: product.sgstRatePercent,
        igstRatePercent: product.igstRatePercent,
        supplyType,
        availableQuantity: 999,
        availabilityLabel: 'Sample offer available',
        supplierId: offer.supplierId,
        supplierCode: offer.supplierCode,
        supplierName: offer.supplierName,
        supplierSku: offer.supplierSku,
        isActive: product.isActive,
        isBatchTracked: product.isBatchTracked,
        isExpiryTracked: product.isExpiryTracked,
        isManufacturingDateTracked: product.isManufacturingDateTracked,
        linkedSupplierCount: product.supplierLinks.length,
        storeOnHandQuantity: product.storeOnHandQuantity,
      };
    });
}

export function computeDemoCartPricing(
  state: Flow03DemoState
): {
  lines: CartPricingLine[];
  supplyType: SupplyType;
  subtotalAmount: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  hasUnconfiguredGst: boolean;
} {
  const supplier = state.suppliers.find((s) => s.id === state.selectedSupplierId);
  const store = state.stores.find((s) => s.id === state.selectedStoreId);
  const supplyType = resolveDemoSupplyType(supplier, store);

  const lines: CartPricingLine[] = [];
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let hasUnconfiguredGst = false;

  for (const item of state.cart) {
    const product = state.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const offer = getPreferredOffer(product, item.supplierId || supplier?.id);
    if (!offer) continue;

    if (!product.gstConfigured) {
      hasUnconfiguredGst = true;
    }

    const tax = computeLineTaxBreakdown({
      quantity: item.quantity,
      unitPrice: offer.unitPrice,
      cgstRatePercent: product.cgstRatePercent,
      sgstRatePercent: product.sgstRatePercent,
      igstRatePercent: product.igstRatePercent,
      supplyType,
      taxConfigured: product.gstConfigured,
    });

    totalCgst += tax.cgstAmount;
    totalSgst += tax.sgstAmount;
    totalIgst += tax.igstAmount;

    lines.push({
      productId: product.id,
      name: product.name,
      category: product.category,
      packDescription: product.packDescription,
      unit: product.unit,
      quantity: item.quantity,
      unitPrice: offer.unitPrice,
      gstPercentage: product.gstConfigured
        ? supplyType === 'IntraState'
          ? roundTaxAmount(tax.cgstRatePercent + tax.sgstRatePercent)
          : tax.igstRatePercent
        : 0,
      gstConfigured: product.gstConfigured,
      supplyType,
      taxableAmount: tax.taxableAmount,
      cgstRatePercent: tax.cgstRatePercent,
      cgstAmount: tax.cgstAmount,
      sgstRatePercent: tax.sgstRatePercent,
      sgstAmount: tax.sgstAmount,
      igstRatePercent: tax.igstRatePercent,
      igstAmount: tax.igstAmount,
      gstAmount: tax.totalGstAmount,
      lineTotalAmount: tax.lineTotalAmount,
    });
  }

  const subtotalAmount = roundTaxAmount(lines.reduce((sum, l) => sum + l.taxableAmount, 0));
  const totalGstAmount = roundTaxAmount(lines.reduce((sum, l) => sum + l.gstAmount, 0));
  const grandTotalAmount = roundTaxAmount(subtotalAmount + totalGstAmount);

  return {
    lines,
    supplyType,
    subtotalAmount,
    totalCgst: roundTaxAmount(totalCgst),
    totalSgst: roundTaxAmount(totalSgst),
    totalIgst: roundTaxAmount(totalIgst),
    totalGstAmount,
    grandTotalAmount,
    hasUnconfiguredGst,
  };
}

export interface AddDemoProductPayload {
  commodityId: string;
  name: string;
  category: InputProductCategory;
  packDescription: string;
  unit: string;
  isBatchTracked: boolean;
  isExpiryTracked: boolean;
  isManufacturingDateTracked: boolean;
}

export function buildDemoProduct(
  state: Flow03DemoState,
  payload: AddDemoProductPayload
): DemoInputProduct {
  const commodity = state.commodities.find((c) => c.id === payload.commodityId);
  const seq = String(state.nextProductSeq).padStart(4, '0');
  return {
    __demo: true,
    id: `demo-prod-${state.nextProductSeq}`,
    commodityId: payload.commodityId,
    commodityName: commodity?.name ?? 'Sample Commodity',
    name: payload.name.trim(),
    category: payload.category,
    packDescription: payload.packDescription.trim(),
    unit: payload.unit,
    sku: `DEMO-INP-${seq}`,
    isActive: true,
    gstConfigured: commodity?.gstConfigured ?? false,
    cgstRatePercent: commodity?.cgstRatePercent ?? 0,
    sgstRatePercent: commodity?.sgstRatePercent ?? 0,
    igstRatePercent: commodity?.igstRatePercent ?? 0,
    isBatchTracked: payload.isBatchTracked,
    isExpiryTracked: payload.isExpiryTracked,
    isManufacturingDateTracked: payload.isManufacturingDateTracked,
    storeOnHandQuantity: 0,
    supplierLinks: [],
  };
}

export function buildSimulatedPurchaseOrder(state: Flow03DemoState): DemoPurchaseOrder | null {
  if (state.cart.length === 0) return null;
  const supplier = state.suppliers.find((s) => s.id === state.selectedSupplierId);
  const store = state.stores.find((s) => s.id === state.selectedStoreId);
  if (!supplier || !store) return null;

  const pricing = computeDemoCartPricing(state);
  if (pricing.lines.length === 0) return null;

  const poSeq = String(state.nextPoSeq).padStart(4, '0');
  const poId = `demo-po-${state.nextPoSeq}`;
  const lines: DemoPurchaseOrderLine[] = pricing.lines.map((line, idx) => {
    const product = state.products.find((p) => p.id === line.productId)!;
    return {
      __demo: true,
      id: `${poId}-line-${idx + 1}`,
      inputProductId: line.productId,
      productName: line.name,
      category: line.category,
      packDescription: line.packDescription,
      unit: line.unit,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      gstConfigured: line.gstConfigured ?? false,
      supplyType: pricing.supplyType,
      cgstRatePercent: line.cgstRatePercent ?? 0,
      cgstAmount: line.cgstAmount ?? 0,
      sgstRatePercent: line.sgstRatePercent ?? 0,
      sgstAmount: line.sgstAmount ?? 0,
      igstRatePercent: line.igstRatePercent ?? 0,
      igstAmount: line.igstAmount ?? 0,
      gstPercentage: line.gstPercentage,
      taxableAmount: line.taxableAmount,
      gstAmount: line.gstAmount,
      lineTotalAmount: line.lineTotalAmount,
      receivedQuantity: 0,
      acceptedQuantity: 0,
      rejectedQuantity: 0,
      damagedQuantity: 0,
      isBatchTracked: product.isBatchTracked,
      isExpiryTracked: product.isExpiryTracked,
      isManufacturingDateTracked: product.isManufacturingDateTracked,
    };
  });

  return {
    __demo: true,
    id: poId,
    poNumber: `DEMO-PO-2026-${poSeq}`,
    orderDate: '2026-12-19',
    expectedDeliveryDate: state.expectedDeliveryDate || '2026-12-28',
    status: 'PendingDelivery',
    supplyType: pricing.supplyType,
    supplierId: supplier.id,
    supplierCode: supplier.code,
    supplierName: supplier.name,
    supplierGstin: supplier.gstin,
    supplierContactPerson: supplier.contactPerson,
    supplierPhone: supplier.phone,
    supplierAddress: supplier.address,
    paymentTermsDays: supplier.paymentTermsDays,
    storeId: store.id,
    storeCode: store.code,
    storeName: store.name,
    storeLocation: store.location,
    storeAddress: store.address,
    storeManagerName: store.managerName,
    storeContactPhone: store.contactPhone,
    remarks: state.remarks.trim() || 'DEMO ONLY — Simulated purchase order (not posted).',
    cancellationReason: null,
    subtotalAmount: pricing.subtotalAmount,
    gstAmount: pricing.totalGstAmount,
    grandTotalAmount: pricing.grandTotalAmount,
    lines,
    receipts: [],
  };
}

export interface SimulateGoodsReceiptPayload {
  orderId: string;
  challanNumber: string;
  receivingOfficer: string;
  inspectorName: string;
  notes: string;
  lines: Array<{
    purchaseOrderLineId: string;
    receivingNow: number;
    batches: Array<{
      batchNumber: string;
      manufacturingDate: string;
      expiryDate: string;
      receivedQuantity: number;
      acceptedQuantity: number;
      rejectedQuantity: number;
      damagedQuantity: number;
      rejectionReason: string;
    }>;
  }>;
}

export function applySimulatedGoodsReceipt(
  order: DemoPurchaseOrder,
  grnSeq: number,
  payload: SimulateGoodsReceiptPayload
): { updatedOrder: DemoPurchaseOrder; receipt: DemoGoodsReceipt } {
  const receiptId = `demo-grn-${grnSeq}`;
  const receiptNumber = `DEMO-GRN-2026-${String(grnSeq).padStart(4, '0')}`;

  const grnLines: DemoGoodsReceiptLine[] = [];
  const nextLines: DemoPurchaseOrderLine[] = order.lines.map((line) => {
    const incoming = payload.lines.find((l) => l.purchaseOrderLineId === line.id);
    if (!incoming || incoming.receivingNow <= 0) return line;

    const batches: DemoGoodsReceiptBatch[] = incoming.batches.map((b, idx) => ({
      __demo: true,
      id: `${receiptId}-${line.id}-b-${idx + 1}`,
      batchNumber: b.batchNumber.trim(),
      manufacturingDate: b.manufacturingDate || null,
      expiryDate: b.expiryDate || null,
      receivedQuantity: roundQuantity(b.receivedQuantity),
      acceptedQuantity: roundQuantity(b.acceptedQuantity),
      rejectedQuantity: roundQuantity(b.rejectedQuantity),
      damagedQuantity: roundQuantity(b.damagedQuantity),
      rejectionReason: b.rejectionReason.trim() || null,
    }));

    const rec = roundQuantity(batches.reduce((s, b) => s + b.receivedQuantity, 0));
    const acc = roundQuantity(batches.reduce((s, b) => s + b.acceptedQuantity, 0));
    const rej = roundQuantity(batches.reduce((s, b) => s + b.rejectedQuantity, 0));
    const dmg = roundQuantity(batches.reduce((s, b) => s + b.damagedQuantity, 0));

    grnLines.push({
      __demo: true,
      id: `${receiptId}-line-${line.id}`,
      purchaseOrderLineId: line.id,
      productName: line.productName,
      unit: line.unit,
      receivedQuantity: rec,
      acceptedQuantity: acc,
      rejectedQuantity: rej,
      damagedQuantity: dmg,
      batches,
    });

    return {
      ...line,
      receivedQuantity: roundQuantity(line.receivedQuantity + rec),
      acceptedQuantity: roundQuantity(line.acceptedQuantity + acc),
      rejectedQuantity: roundQuantity(line.rejectedQuantity + rej),
      damagedQuantity: roundQuantity(line.damagedQuantity + dmg),
    };
  });

  const allReceived = nextLines.every((l) => l.receivedQuantity >= l.quantity);
  const anyReceived = nextLines.some((l) => l.receivedQuantity > 0);
  const nextStatus = allReceived
    ? 'Received'
    : anyReceived
      ? 'PartiallyReceived'
      : order.status;

  const receipt: DemoGoodsReceipt = {
    __demo: true,
    id: receiptId,
    receiptNumber,
    challanNumber: payload.challanNumber.trim(),
    receiptDate: '2026-12-19',
    receivingOfficer: payload.receivingOfficer.trim() || 'Sample Receiving Officer',
    inspectorName: payload.inspectorName.trim() || 'Sample Quality Inspector',
    notes: payload.notes.trim(),
    lines: grnLines,
  };

  return {
    receipt,
    updatedOrder: {
      ...order,
      status: nextStatus,
      lines: nextLines,
      receipts: [receipt, ...order.receipts],
    },
  };
}

export function toDemoOrderSummary(orders: ReadonlyArray<DemoPurchaseOrder>): PurchaseOrderSummaryDto {
  return {
    totalOrders: orders.length,
    pendingDeliveryCount: orders.filter((o) => o.status === 'PendingDelivery').length,
    partiallyReceivedCount: orders.filter((o) => o.status === 'PartiallyReceived').length,
    receivedCount: orders.filter((o) => o.status === 'Received').length,
    cancelledCount: orders.filter((o) => o.status === 'Cancelled').length,
    totalValue: roundTaxAmount(
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.grandTotalAmount, 0)
    ),
  };
}

export function toOrderListItemViews(
  orders: ReadonlyArray<DemoPurchaseOrder>
): PurchaseOrderListItemDto[] {
  return orders.map((order) => ({
    id: order.id,
    poNumber: order.poNumber,
    orderDate: order.orderDate,
    supplierCode: order.supplierCode,
    supplierName: order.supplierName,
    storeCode: order.storeCode,
    storeName: order.storeName,
    storeLocation: order.storeLocation,
    grandTotalAmount: order.grandTotalAmount,
    expectedDeliveryDate: order.expectedDeliveryDate,
    status: order.status,
    hasOutstanding:
      order.status === 'PendingDelivery' || order.status === 'PartiallyReceived',
  }));
}

export function toReceivableLineViews(order: DemoPurchaseOrder): ReceivableLineDto[] {
  return order.lines.map((line) => ({
    lineId: line.id,
    inputProductId: line.inputProductId,
    productName: line.productName,
    category: line.category,
    packDescription: line.packDescription,
    quantity: line.quantity,
    unit: line.unit,
    receivedQuantity: line.receivedQuantity,
    remainingQuantity: Math.max(0, roundQuantity(line.quantity - line.receivedQuantity)),
    isBatchTracked: line.isBatchTracked,
    isExpiryTracked: line.isExpiryTracked,
    isManufacturingDateTracked: line.isManufacturingDateTracked,
  }));
}

export function toPurchaseOrderDocumentView(order: DemoPurchaseOrder): PurchaseOrderDocumentDto {
  return {
    documentTitle: 'SAMPLE PURCHASE ORDER (DEMO ONLY · NOT POSTED)',
    seller: {
      fpcName: 'Sample Producer Company Ltd (DEMO ONLY)',
      registeredOffice: 'Demo Industrial Park, Sample District, Odisha',
      cin: 'U00000DEMO2026PTC000001',
      gstin: '21DEMOF0000Z1Z0',
      pan: 'DEMO00000A',
      email: 'demo@example.invalid',
      phone: '0000000000',
    },
    order: {
      id: order.id,
      poNumber: order.poNumber,
      financialYear: '2026-27',
      orderDate: order.orderDate,
      expectedDeliveryDate: order.expectedDeliveryDate,
      status: order.status,
      subtotalAmount: order.subtotalAmount,
      gstAmount: order.gstAmount,
      grandTotalAmount: order.grandTotalAmount,
      grandTotalInWords: 'DEMO ONLY — Simulated amount (not posted)',
      hasUnconfiguredTaxWarning: order.lines.some((l) => !l.gstConfigured),
      remarks: order.remarks,
      cancellationReason: order.cancellationReason,
      createdAtUtc: '2026-12-19T00:00:00Z',
      supplyType: order.supplyType,
      supplier: {
        id: order.supplierId,
        code: order.supplierCode,
        name: order.supplierName,
        gstin: order.supplierGstin,
        contactPerson: order.supplierContactPerson,
        phone: order.supplierPhone,
        address: order.supplierAddress,
        paymentTermsDays: order.paymentTermsDays,
      },
      store: {
        id: order.storeId,
        code: order.storeCode,
        name: order.storeName,
        location: order.storeLocation,
        address: order.storeAddress,
        managerName: order.storeManagerName,
        contactPhone: order.storeContactPhone,
      },
      lines: order.lines.map((line, index) => ({
        id: line.id,
        inputProductId: line.inputProductId,
        productName: line.productName,
        category: line.category,
        packDescription: line.packDescription,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: line.unitPrice,
        gstPercentage: line.gstPercentage,
        taxableAmount: line.taxableAmount,
        gstAmount: line.gstAmount,
        lineTotalAmount: line.lineTotalAmount,
        receivedQuantity: line.receivedQuantity,
        remainingQuantity: Math.max(0, roundQuantity(line.quantity - line.receivedQuantity)),
        displayOrder: index + 1,
        cgstRatePercent: line.cgstRatePercent,
        cgstAmount: line.cgstAmount,
        sgstRatePercent: line.sgstRatePercent,
        sgstAmount: line.sgstAmount,
        igstRatePercent: line.igstRatePercent,
        igstAmount: line.igstAmount,
        acceptedQuantity: line.acceptedQuantity,
        rejectedQuantity: line.rejectedQuantity,
      })),
      receipts: order.receipts.map((receipt) => ({
        id: receipt.id,
        deliveryChallanNumber: receipt.challanNumber,
        receivingOfficer: receipt.receivingOfficer,
        inspectorName: receipt.inspectorName,
        inspectionNotes: receipt.notes,
        receivedAtUtc: `${receipt.receiptDate}T00:00:00Z`,
        lines: receipt.lines.map((l) => ({
          id: l.id,
          purchaseOrderLineId: l.purchaseOrderLineId,
          productName: l.productName,
          unit: l.unit,
          receivedQuantity: l.receivedQuantity,
          acceptedQuantity: l.acceptedQuantity,
          rejectedQuantity: l.rejectedQuantity,
          damagedQuantity: l.damagedQuantity,
          batches: l.batches.map((b) => ({
            id: b.id,
            batchNumber: b.batchNumber,
            manufacturingDate: b.manufacturingDate,
            expiryDate: b.expiryDate,
            receivedQuantity: b.receivedQuantity,
            acceptedQuantity: b.acceptedQuantity,
            rejectedQuantity: b.rejectedQuantity,
            damagedQuantity: b.damagedQuantity,
            rejectionReason: b.rejectionReason,
          })),
        })),
      })),
    },
  };
}

export function buildDemoCartQuantities(cart: ReadonlyArray<DemoCartItem>): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of cart) {
    map[item.productId] = item.quantity;
  }
  return map;
}
