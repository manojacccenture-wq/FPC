import type { InputProductDto, PurchaseOrderDetailDto } from '../../../supplier-procurement/types/supplierProcurement.types';
import { DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import { findSupplier } from './demoPartnerHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, numberWords, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';

export function productGst(product: InputProductDto): { gstPercentage: number; cgst: number; sgst: number; igst: number } {
  const cgst = product.cgstRatePercent ?? 0;
  const sgst = product.sgstRatePercent ?? 0;
  const igst = product.igstRatePercent ?? cgst + sgst;
  return { gstPercentage: cgst + sgst || igst, cgst, sgst, igst };
}

export function supplierLinkFor(product: InputProductDto, supplierId?: string) {
  if (supplierId) return product.supplierLinks.find((l) => l.supplierId === supplierId) ?? product.supplierLinks[0];
  return product.supplierLinks.find((l) => l.isPreferred) ?? product.supplierLinks[0];
}

export function supplierUnitPrice(product: InputProductDto, supplierId?: string): number {
  const pricing = state.farmerPricing.find((p) => p.inputProductId === product.id && p.isActive);
  if (pricing) return pricing.effectiveInclusivePrice;
  return supplierLinkFor(product, supplierId)?.unitPrice ?? 0;
}

function catalogueItemFor(product: InputProductDto, supplierId?: string) {
  const link = supplierLinkFor(product, supplierId);
  const gst = productGst(product);
  const availableQuantity = product.batches.reduce((sum, b) => sum + (b.availableToOrderQuantity ?? b.availableQuantity), 0);
  const supplier = state.suppliers.find((s) => s.id === link?.supplierId);
  const storeOnHand = state.storeBatches
    .filter((b) => b.inputProductId === product.id)
    .reduce((sum, b) => sum + b.remainingQuantity, 0);
  return {
    productId: product.id,
    name: product.name,
    category: product.category,
    packDescription: product.packDescription,
    sku: product.sku,
    unit: product.unit,
    unitPrice: supplierUnitPrice(product, link?.supplierId),
    gstPercentage: gst.gstPercentage,
    gstConfigured: product.gstConfigured ?? true,
    cgstRatePercent: gst.cgst,
    sgstRatePercent: gst.sgst,
    igstRatePercent: gst.igst,
    supplyType: 'IntraState' as const,
    availableQuantity,
    availabilityLabel: `${availableQuantity} ${product.unit}(s) available`,
    supplierId: link?.supplierId ?? null,
    supplierCode: supplier?.supplierCode ?? link?.supplierCode ?? 'DEMO-SUP-0001',
    supplierName: supplier?.partner.businessName ?? link?.supplierName ?? 'Sample Supplier (Demo)',
    supplierSku: link?.supplierSku ?? `DEMO-SKU-${product.id}`,
    batchNumber: product.batches[0]?.batchNumber ?? null,
    expiryDate: product.batches[0]?.expiryDate ?? null,
    isActive: product.isActive,
    isBatchTracked: product.isBatchTracked ?? true,
    isExpiryTracked: product.isExpiryTracked ?? true,
    isManufacturingDateTracked: product.isManufacturingDateTracked ?? false,
    linkedSupplierCount: product.supplierLinks.length,
    storeOnHandQuantity: storeOnHand,
  };
}

export function handleSupplierProcurement(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/supplier-procurement/catalogue') {
    const search = queryText(query, 'search');
    const category = queryText(query, 'category');
    const supplierId = queryText(query, 'supplierId');
    let items = state.inputProducts.flatMap((product) => {
      if (supplierId && !product.supplierLinks.some((l) => l.supplierId === supplierId)) return [];
      const item = catalogueItemFor(product, supplierId || undefined);
      if (!supplierId) return [item];
      const link = supplierLinkFor(product, supplierId);
      return [
        {
          ...item,
          supplierId: link?.supplierId ?? supplierId,
          supplierSku: link?.supplierSku ?? item.supplierSku,
          unitPrice: supplierUnitPrice(product, supplierId),
        },
      ];
    });
    if (search) {
      items = items.filter((p) => [p.name, p.sku, p.category, p.supplierName].some((v) => includesText(v, search)));
    }
    if (category && category !== 'All') items = items.filter((p) => p.category === category);
    return ok(pageResult(items, query, 24));
  }
  if ((m = path.match(/^\/supplier-procurement\/catalogue\/([^/]+)$/)) && method === 'GET') {
    if (m![1] === 'validate-cart') return null;
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    const item = catalogueItemFor(product);
    const gst = productGst(product);
    const availability = state.storeBatches
      .filter((b) => b.inputProductId === product.id)
      .map((b) => ({ storeId: b.storeId, storeName: b.storeName, onHandQuantity: b.remainingQuantity, unit: b.unit }));
    return ok({
      productId: product.id,
      commodityId: product.commodityId,
      name: product.name,
      category: product.category,
      packDescription: product.packDescription,
      sku: product.sku,
      unit: product.unit,
      isActive: product.isActive,
      gstPercentage: gst.gstPercentage,
      gstConfigured: product.gstConfigured ?? true,
      cgstRatePercent: gst.cgst,
      sgstRatePercent: gst.sgst,
      igstRatePercent: gst.igst,
      suppliers: product.supplierLinks,
      batches: product.batches,
      storeAvailability: availability,
      totalAvailableToOrder: item.availableQuantity,
      isBatchTracked: product.isBatchTracked ?? true,
      isExpiryTracked: product.isExpiryTracked ?? true,
      isManufacturingDateTracked: product.isManufacturingDateTracked ?? false,
    });
  }
  if (method === 'POST' && path === '/supplier-procurement/catalogue/validate-cart') {
    const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    const items = rawItems.map((raw) => {
      const product = state.inputProducts.find((p) => p.id === toStringValue(raw.productId));
      const item = product ? catalogueItemFor(product, toStringValue(raw.supplierId, '') || undefined) : null;
      const requestedQuantity = toNumber(raw.quantity, 0);
      const available = item?.availableQuantity ?? 0;
      const clampedQuantity = Math.min(requestedQuantity, available);
      return {
        productId: toStringValue(raw.productId),
        product: item,
        requestedQuantity,
        clampedQuantity,
        isValid: Boolean(item) && requestedQuantity > 0 && clampedQuantity === requestedQuantity,
        issueCode: !item ? 'PRODUCT_NOT_FOUND' : clampedQuantity < requestedQuantity ? 'QUANTITY_CLAMPED' : null,
        issueMessage: !item ? 'Sample product not found.' : clampedQuantity < requestedQuantity ? 'Sample quantity adjusted to available stock.' : null,
      };
    });
    const issues = items
      .filter((i) => !i.isValid)
      .map((i) => ({ code: i.issueCode ?? 'INVALID_ITEM', message: i.issueMessage ?? 'Sample invalid item.', productId: i.productId }));
    return ok({ items, issues });
  }
  if (method === 'GET' && path === '/supplier-procurement/next-po-number') {
    const count = state.purchaseOrders.length + 1;
    return ok({ poNumber: `DEMO-PO-2026-${String(count).padStart(4, '0')}` });
  }
  if (method === 'POST' && path === '/supplier-procurement/purchase-orders/eligible-suppliers/lookup') {
    const productIds = Array.isArray(body.productIds) ? body.productIds.map((id) => toStringValue(id)) : [];
    const search = toStringValue(body.search);
    const grouped = new Map<string, Array<{ inputProductId: string; supplierSku: string; unitPrice: number; isPreferred: boolean }>>();
    for (const productId of productIds) {
      const product = state.inputProducts.find((p) => p.id === productId);
      if (!product) continue;
      for (const link of product.supplierLinks) {
        const list = grouped.get(link.supplierId) ?? [];
        list.push({
          inputProductId: product.id,
          supplierSku: link.supplierSku,
          unitPrice: supplierUnitPrice(product, link.supplierId),
          isPreferred: link.isPreferred,
        });
        grouped.set(link.supplierId, list);
      }
    }
    const suppliers = [...grouped.entries()]
      .filter(([, lines]) => lines.length >= new Set(productIds).size)
      .flatMap(([supplierId, lines]) => {
        const supplier = findSupplier(supplierId);
        if (!supplier || supplier.status !== 'Active') return [];
        if (
          search &&
          ![supplier.supplierCode, supplier.partner.businessName, supplier.partner.gstin].some((v) =>
            includesText(v, search)
          )
        ) {
          return [];
        }
        return [
          {
            supplierId,
            supplierCode: supplier.supplierCode,
            supplierName: supplier.partner.businessName,
            gstin: supplier.partner.gstin,
            state: supplier.partner.state,
            preferredLineCount: lines.filter((l) => l.isPreferred).length,
            lines,
          },
        ];
      });
    const pageNum = Math.max(1, Number(body.pageNumber) || 1);
    const pageSize = Math.max(1, Math.min(100, Number(body.pageSize) || 20));
    const lookupQuery = new URLSearchParams({ pageNumber: String(pageNum), pageSize: String(pageSize) });
    return ok(pageResult(suppliers, lookupQuery, 20));
  }
  if (method === 'POST' && path === '/supplier-procurement/purchase-orders/eligible-suppliers') {
    const productIds = Array.isArray(body.productIds) ? body.productIds.map((id) => toStringValue(id)) : [];
    const grouped = new Map<string, Array<{ inputProductId: string; supplierSku: string; unitPrice: number; isPreferred: boolean }>>();
    for (const productId of productIds) {
      const product = state.inputProducts.find((p) => p.id === productId);
      if (!product) continue;
      for (const link of product.supplierLinks) {
        const list = grouped.get(link.supplierId) ?? [];
        list.push({
          inputProductId: product.id,
          supplierSku: link.supplierSku,
          unitPrice: supplierUnitPrice(product, link.supplierId),
          isPreferred: link.isPreferred,
        });
        grouped.set(link.supplierId, list);
      }
    }
    const suppliers = [...grouped.entries()].flatMap(([supplierId, lines]) => {
      const supplier = findSupplier(supplierId);
      if (!supplier) return [];
      return [
        {
          supplierId,
          supplierCode: supplier.supplierCode,
          supplierName: supplier.partner.businessName,
          gstin: supplier.partner.gstin,
          state: supplier.partner.state,
          preferredLineCount: lines.filter((l) => l.isPreferred).length,
          lines,
        },
      ];
    });
    return ok({ suppliers });
  }
  if (method === 'POST' && path === '/supplier-procurement/purchase-orders/preview-tax') {
    const supplier = findSupplier(toStringValue(body.supplierId, '')) ?? state.suppliers[0];
    const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
    const supplyType = supplier.partner.state === state.fpc.state ? ('IntraState' as const) : ('InterState' as const);
    const lines = rawLines.map((raw) => {
      const product = state.inputProducts.find((p) => p.id === toStringValue(raw.inputProductId)) ?? state.inputProducts[0];
      const quantity = toNumber(raw.quantity, 0);
      const unitPrice = supplierUnitPrice(product, supplier.id);
      const gst = productGst(product);
      const taxableAmount = quantity * unitPrice;
      const cgstAmount = supplyType === 'IntraState' ? (taxableAmount * gst.cgst) / 100 : 0;
      const sgstAmount = supplyType === 'IntraState' ? (taxableAmount * gst.sgst) / 100 : 0;
      const igstAmount = supplyType === 'InterState' ? (taxableAmount * gst.igst) / 100 : 0;
      const gstAmount = cgstAmount + sgstAmount + igstAmount;
      return {
        inputProductId: product.id,
        productName: product.name,
        quantity,
        unit: toStringValue(raw.unit, product.unit),
        unitPrice,
        gstConfigured: product.gstConfigured ?? true,
        supplyType,
        cgstRatePercent: supplyType === 'IntraState' ? gst.cgst : 0,
        cgstAmount,
        sgstRatePercent: supplyType === 'IntraState' ? gst.sgst : 0,
        sgstAmount,
        igstRatePercent: supplyType === 'InterState' ? gst.igst : 0,
        igstAmount,
        gstPercentage: supplyType === 'IntraState' ? gst.cgst + gst.sgst : gst.igst,
        taxableAmount,
        gstAmount,
        lineTotalAmount: taxableAmount + gstAmount,
      };
    });
    const subtotalAmount = lines.reduce((sum, l) => sum + l.taxableAmount, 0);
    const gstAmount = lines.reduce((sum, l) => sum + l.gstAmount, 0);
    const grandTotalAmount = subtotalAmount + gstAmount;
    return ok({
      supplyType,
      hasUnconfiguredTaxWarning: lines.some((l) => !l.gstConfigured),
      subtotalAmount,
      gstAmount,
      grandTotalAmount,
      grandTotalInWords: numberWords(grandTotalAmount),
      lines,
      canCreate: true,
      blockingIssues: [],
    });
  }
  if (method === 'GET' && path === '/supplier-procurement/purchase-orders/summary') {
    const orders = state.purchaseOrders;
    return ok({
      totalOrders: orders.length,
      pendingDeliveryCount: orders.filter((o) => o.status === 'PendingDelivery').length,
      partiallyReceivedCount: orders.filter((o) => o.status === 'PartiallyReceived').length,
      receivedCount: orders.filter((o) => o.status === 'Received').length,
      cancelledCount: orders.filter((o) => o.status === 'Cancelled').length,
      totalValue: orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.grandTotalAmount, 0),
    });
  }
  if (method === 'GET' && path === '/supplier-procurement/purchase-orders') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const supplierId = queryText(query, 'supplierId');
    const storeId = queryText(query, 'storeId');
    let items = state.purchaseOrders.map((po) => ({
      id: po.id,
      poNumber: po.poNumber,
      orderDate: po.orderDate,
      supplierCode: po.supplier.code,
      supplierName: po.supplier.name,
      storeCode: po.store.code,
      storeName: po.store.name,
      storeLocation: po.store.location,
      grandTotalAmount: po.grandTotalAmount,
      expectedDeliveryDate: po.expectedDeliveryDate,
      status: po.status,
      hasOutstanding: po.status !== 'Received' && po.status !== 'Cancelled',
    }));
    if (search) {
      items = items.filter((po) =>
        [po.poNumber, po.supplierName, po.storeName, po.supplierCode].some((v) => includesText(v, search))
      );
    }
    if (status && status !== 'All') items = items.filter((po) => po.status === status);
    if (supplierId) items = items.filter((po) => po.supplierCode === findSupplier(supplierId)?.supplierCode);
    if (storeId) items = items.filter((po) => po.storeCode === state.stores.find((s) => s.id === storeId)?.storeCode);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/supplier-procurement/purchase-orders') {
    const supplier = findSupplier(toStringValue(body.supplierId, '')) ?? state.suppliers[0];
    const store = state.stores.find((s) => s.id === toStringValue(body.storeId, state.stores[0].id)) ?? state.stores[0];
    const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
    const supplyType = supplier.partner.state === state.fpc.state ? ('IntraState' as const) : ('InterState' as const);
    const lines = rawLines.map((raw, index) => {
      const product = state.inputProducts.find((p) => p.id === toStringValue(raw.inputProductId)) ?? state.inputProducts[0];
      const quantity = toNumber(raw.quantity, 0);
      const unitPrice = supplierUnitPrice(product, supplier.id);
      const gst = productGst(product);
      const taxableAmount = quantity * unitPrice;
      const cgst = supplyType === 'IntraState' ? (taxableAmount * gst.cgst) / 100 : 0;
      const sgst = supplyType === 'IntraState' ? (taxableAmount * gst.sgst) / 100 : 0;
      const igst = supplyType === 'InterState' ? (taxableAmount * gst.igst) / 100 : 0;
      const gstAmount = cgst + sgst + igst;
      return {
        id: `demo-po-line-${index + 1}`,
        inputProductId: product.id,
        productName: product.name,
        category: product.category,
        packDescription: product.packDescription,
        quantity,
        unit: toStringValue(raw.unit, product.unit),
        unitPrice,
        gstPercentage: supplyType === 'IntraState' ? gst.cgst + gst.sgst : gst.igst,
        taxableAmount,
        gstAmount,
        lineTotalAmount: taxableAmount + gstAmount,
        receivedQuantity: 0,
        remainingQuantity: quantity,
        displayOrder: index + 1,
        cgstRatePercent: supplyType === 'IntraState' ? gst.cgst : 0,
        cgstAmount: cgst,
        sgstRatePercent: supplyType === 'IntraState' ? gst.sgst : 0,
        sgstAmount: sgst,
        igstRatePercent: supplyType === 'InterState' ? gst.igst : 0,
        igstAmount: igst,
        acceptedQuantity: 0,
        rejectedQuantity: 0,
      };
    });
    const subtotalAmount = lines.reduce((sum, l) => sum + l.taxableAmount, 0);
    const gstAmount = lines.reduce((sum, l) => sum + l.gstAmount, 0);
    const grandTotalAmount = subtotalAmount + gstAmount;
    const count = state.purchaseOrders.length + 1;
    const po: PurchaseOrderDetailDto = {
      id: `demo-po-${count}`,
      poNumber: `DEMO-PO-2026-${String(count).padStart(4, '0')}`,
      financialYear: '2026-27',
      status: 'PendingDelivery',
      orderDate: toStringValue(body.orderDate, sampleDate),
      expectedDeliveryDate: toStringValue(body.expectedDeliveryDate, '2026-04-20'),
      subtotalAmount,
      gstAmount,
      grandTotalAmount,
      grandTotalInWords: numberWords(grandTotalAmount),
      remarks: toStringValue(body.remarks, '') || null,
      hasUnconfiguredTaxWarning: false,
      supplier: {
        id: supplier.id,
        code: supplier.supplierCode,
        name: supplier.partner.businessName,
        gstin: supplier.partner.gstin,
        contactPerson: supplier.partner.contactPerson,
        phone: supplier.partner.maskedMobileNumber,
        address: supplier.partner.address,
        paymentTermsDays: supplier.paymentTermsDays,
      },
      store: {
        id: store.id,
        code: store.storeCode,
        name: store.storeName,
        location: `${store.district}, ${store.state}`,
        address: store.addressLine,
        managerName: store.managerName,
        contactPhone: store.contactNumber,
      },
      lines,
      receipts: [],
      createdAtUtc: DEMO_TS,
      createdByUserId: 'demo-user-1',
      supplyType,
      supplierStateCode: supplier.partner.stateCode,
      placeOfSupplyStateCode: state.fpc.stateCode ?? 21,
      cancelledAtUtc: null,
      cancelledByUserId: null,
      cancellationReason: null,
    };
    state.purchaseOrders = [po, ...state.purchaseOrders];
    return ok(po, 'Sample demo purchase order created in memory.');
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)\/document$/)) && method === 'GET') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    if (!po) return fail(404, 'Sample demo purchase order not found.');
    return ok({
      documentTitle: 'Purchase Order (Sample Demo)',
      order: po,
      seller: {
        fpcName: state.fpc.name,
        registeredOffice: 'Plot 00, Demo Industrial Park, Sample District, Odisha - 750001',
        cin: state.fpc.cin ?? '',
        gstin: state.fpc.gstin ?? '',
        pan: state.fpc.pan ?? '',
        email: state.fpc.primaryEmail ?? '',
        phone: state.fpc.primaryMobile ?? '',
      },
    });
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)\/receivable-lines$/)) && method === 'GET') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    if (!po) return fail(404, 'Sample demo purchase order not found.');
    return ok({
      purchaseOrderId: po.id,
      poNumber: po.poNumber,
      supplierName: po.supplier.name,
      storeName: po.store.name,
      status: po.status,
      lines: po.lines.map((l) => ({
        lineId: l.id,
        inputProductId: l.inputProductId,
        productName: l.productName,
        category: l.category,
        packDescription: l.packDescription,
        quantity: l.quantity,
        unit: l.unit,
        receivedQuantity: l.receivedQuantity,
        remainingQuantity: l.remainingQuantity,
        isBatchTracked: true,
        isExpiryTracked: true,
        isManufacturingDateTracked: false,
      })),
    });
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)\/receipts$/)) && method === 'GET') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    if (!po) return fail(404, 'Sample demo purchase order not found.');
    return ok(po.receipts);
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)\/receipts$/)) && method === 'POST') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    if (!po) return fail(404, 'Sample demo purchase order not found.');
    const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
    const resultLines = rawLines.map((raw) => {
      const line = po.lines.find((l) => l.id === toStringValue(raw.purchaseOrderLineId)) ?? po.lines[0];
      const receivedNow = toNumber(raw.receivingNow, 0);
      const previouslyReceived = line.receivedQuantity;
      const newReceived = Math.min(line.quantity, previouslyReceived + receivedNow);
      const remaining = Math.max(0, line.quantity - newReceived);
      const acceptedNow = toNumber(raw.acceptedQuantity, receivedNow);
      const rejectedNow = toNumber(raw.rejectedQuantity, 0);
      const damagedNow = toNumber(raw.damagedQuantity, 0);
      line.receivedQuantity = newReceived;
      line.remainingQuantity = remaining;
      line.acceptedQuantity = (line.acceptedQuantity ?? 0) + acceptedNow;
      line.rejectedQuantity = (line.rejectedQuantity ?? 0) + rejectedNow;
      return {
        purchaseOrderLineId: line.id,
        productName: line.productName,
        ordered: line.quantity,
        previouslyReceived,
        receivedNow,
        newReceived,
        remaining,
        acceptedNow,
        rejectedNow,
        damagedNow,
        rejectionReason: toStringValue(raw.rejectionReason, '') || null,
        batchCount: Array.isArray(raw.batches) ? raw.batches.length : 0,
        batches: [],
      };
    });
    const allReceived = po.lines.every((l) => l.remainingQuantity <= 0);
    po.status = allReceived ? 'Received' : 'PartiallyReceived';
    if (po.lines[0]) {
      const batch = state.storeBatches.find((b) => b.inputProductId === po.lines[0].inputProductId && b.storeId === po.store.id);
      const receivedNow = resultLines.reduce((sum, l) => sum + l.receivedNow, 0);
      if (batch) {
        batch.receivedQuantity += receivedNow;
        batch.remainingQuantity += receivedNow;
      }
    }
    const receipt = {
      id: `demo-receipt-${po.id}-${po.receipts.length + 1}`,
      deliveryChallanNumber: toStringValue(body.deliveryChallanNumber, 'DEMO-DC-0001'),
      receivingOfficer: toStringValue(body.receivingOfficer, 'Sample Receiving Officer') || null,
      inspectionNotes: toStringValue(body.inspectionNotes, '') || null,
      receivedAtUtc: DEMO_TS,
      receivedByUserId: 'demo-user-1',
      lines: resultLines.map((l) => ({
        id: `demo-receipt-line-${l.purchaseOrderLineId}`,
        purchaseOrderLineId: l.purchaseOrderLineId,
        productName: l.productName,
        receivedQuantity: l.receivedNow,
        unit: 'unit',
        acceptedQuantity: l.acceptedNow,
        rejectedQuantity: l.rejectedNow,
        damagedQuantity: l.damagedNow,
        rejectionReason: l.rejectionReason,
        isBatchTracked: true,
        isExpiryTracked: true,
        isManufacturingDateTracked: false,
      })),
      inspectionStatus: (toStringValue(body.inspectionStatus, 'Completed') as 'Completed' | 'PendingInspection' | 'PartiallyAccepted'),
      inspectedAtUtc: DEMO_TS,
      inspectedByUserId: 'demo-user-1',
      inspectorName: toStringValue(body.inspectorName, 'Sample Inspector') || null,
    };
    po.receipts = [...po.receipts, receipt];
    return ok(
      {
        receiptId: receipt.id,
        purchaseOrderId: po.id,
        poNumber: po.poNumber,
        newStatus: po.status,
        lines: resultLines,
        stockUpdated: true,
        inventoryEventCount: resultLines.length,
        inspectionStatus: receipt.inspectionStatus,
      },
      'Sample demo goods receipt recorded (not posted).'
    );
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)\/cancel$/)) && method === 'POST') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    if (!po) return fail(404, 'Sample demo purchase order not found.');
    po.status = 'Cancelled';
    po.cancellationReason = toStringValue(body.reason, 'Sample demo cancellation reason.');
    po.cancelledAtUtc = DEMO_TS;
    po.cancelledByUserId = 'demo-user-1';
    return ok(po, 'Sample demo purchase order cancelled.');
  }
  if ((m = path.match(/^\/supplier-procurement\/purchase-orders\/([^/]+)$/)) && method === 'GET') {
    const po = state.purchaseOrders.find((p) => p.id === m![1]);
    return po ? ok(po) : fail(404, 'Sample demo purchase order not found.');
  }

  if (method === 'GET' && path === '/supplier-procurement/input-products') {
    const search = queryText(query, 'search');
    const category = queryText(query, 'category');
    let items = state.inputProducts;
    if (search) {
      items = items.filter((p) => [p.name, p.sku, p.category, p.commodityName].some((v) => includesText(v, search)));
    }
    if (category && category !== 'All') items = items.filter((p) => p.category === category);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/supplier-procurement/input-products') {
    const creation = createInputProduct(body);
    state.inputProducts = [creation, ...state.inputProducts];
    return ok(creation, 'Sample demo input product created in memory.');
  }
  if ((m = path.match(/^\/supplier-procurement\/input-products\/([^/]+)\/suppliers\/([^/]+)$/)) && method === 'DELETE') {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    product.supplierLinks = product.supplierLinks.filter((l) => l.id !== m![2]);
    return direct({ success: true, message: 'Sample demo supplier link removed.' });
  }
  if ((m = path.match(/^\/supplier-procurement\/input-products\/([^/]+)\/suppliers$/))) {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    if (method === 'GET') return ok(product.supplierLinks);
    if (method === 'POST') {
      const supplier = findSupplier(toStringValue(body.supplierId, '')) ?? state.suppliers[0];
      const link = {
        id: `demo-link-${product.supplierLinks.length + 1}`,
        supplierId: supplier.id,
        supplierCode: supplier.supplierCode,
        supplierName: supplier.partner.businessName,
        supplierSku: toStringValue(body.supplierSku, `DEMO-SKU-${product.id}`),
        unitPrice: toNumber(body.unitPrice, 0),
        isPreferred: Boolean(body.isPreferred),
      };
      product.supplierLinks = [...product.supplierLinks, link];
      return ok(link);
    }
  }
  if ((m = path.match(/^\/supplier-procurement\/input-products\/([^/]+)\/batches\/([^/]+)$/))) {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    if (method === 'PUT' || method === 'PATCH') {
      product.batches = product.batches.map((b) =>
        b.id === m![2]
          ? {
              ...b,
              batchNumber: toStringValue(body.batchNumber, b.batchNumber),
              expiryDate: toStringValue(body.expiryDate, b.expiryDate ?? '') || null,
              availableQuantity: toNumber(body.availableQuantity, b.availableQuantity),
            }
          : b
      );
      return ok(product.batches.find((b) => b.id === m![2]));
    }
    if (method === 'DELETE') {
      product.batches = product.batches.filter((b) => b.id !== m![2]);
      return direct({ success: true, message: 'Sample demo batch removed.' });
    }
  }
  if ((m = path.match(/^\/supplier-procurement\/input-products\/([^/]+)\/batches$/))) {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    if (method === 'GET') return ok(product.batches);
    if (method === 'POST') {
      const batch = {
        id: `demo-batch-${product.batches.length + 1}-${Date.now()}`,
        batchNumber: toStringValue(body.batchNumber, `DEMO-BATCH-${product.batches.length + 1}`),
        expiryDate: toStringValue(body.expiryDate, '') || null,
        availableQuantity: toNumber(body.availableQuantity, 0),
        supplierId: toStringValue(body.supplierId, state.suppliers[0]?.id ?? '') || null,
        supplierName: findSupplier(toStringValue(body.supplierId, ''))?.partner.businessName ?? null,
        reservedQuantity: 0,
        availableToOrderQuantity: toNumber(body.availableQuantity, 0),
      };
      product.batches = [...product.batches, batch];
      return ok(batch);
    }
  }
  if ((m = path.match(/^\/supplier-procurement\/input-products\/([^/]+)$/))) {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    if (method === 'GET') return ok(product);
    if (method === 'PUT' || method === 'PATCH') {
      const updated: InputProductDto = {
        ...product,
        name: toStringValue(body.name, product.name),
        category: (toStringValue(body.category, product.category) as InputProductDto['category']),
        packDescription: toStringValue(body.packDescription, product.packDescription),
        unit: toStringValue(body.unit, product.unit),
        sku: toStringValue(body.sku, product.sku),
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : product.isActive,
        commodityId: toStringValue(body.commodityId, product.commodityId),
        gstConfigured: body.gstConfigured !== undefined ? Boolean(body.gstConfigured) : product.gstConfigured,
      };
      state.inputProducts = state.inputProducts.map((p) => (p.id === updated.id ? updated : p));
      return ok(updated, 'Sample demo input product updated.');
    }
    if (method === 'DELETE') {
      state.inputProducts = state.inputProducts.filter((p) => p.id !== m![1]);
      return direct({ success: true, message: 'Sample demo input product removed.' });
    }
  }
  return null;
}

function createInputProduct(body: Record<string, unknown>): InputProductDto {
  const commodityId = toStringValue(body.commodityId, state.catalogue.commodities[0].id);
  const commodity = state.catalogue.commodities.find((c) => c.id === commodityId);
  return {
    id: `demo-input-${state.inputProducts.length + 1}`,
    commodityId,
    name: toStringValue(body.name, 'Sample Input Product (Demo)'),
    category: (toStringValue(body.category, 'FarmingInputs') as InputProductDto['category']),
    packDescription: toStringValue(body.packDescription, '1 unit'),
    unit: toStringValue(body.unit, 'bag'),
    sku: toStringValue(body.sku, `DEMO-INP-${String(state.inputProducts.length + 1).padStart(4, '0')}`),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    supplierLinks: [],
    batches: [],
    createdAtUtc: DEMO_TS,
    commodityCode: commodity?.code,
    commodityName: commodity?.displayName,
    commodityItemKind: commodity?.itemKind,
    gstConfigured: body.gstConfigured !== undefined ? Boolean(body.gstConfigured) : true,
    cgstRatePercent: toNumber(body.cgstRatePercent, 0),
    sgstRatePercent: toNumber(body.sgstRatePercent, 0),
    igstRatePercent: toNumber(body.igstRatePercent, 0),
    isBatchTracked: body.isBatchTracked !== undefined ? Boolean(body.isBatchTracked) : true,
    isExpiryTracked: body.isExpiryTracked !== undefined ? Boolean(body.isExpiryTracked) : true,
    isManufacturingDateTracked: body.isManufacturingDateTracked !== undefined ? Boolean(body.isManufacturingDateTracked) : false,
  };
}
