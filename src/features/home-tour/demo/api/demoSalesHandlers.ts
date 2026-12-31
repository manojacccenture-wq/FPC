import type { SalesOrderDetailDto } from '../../../sales/types/sales.types';
import { DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import { findBuyer } from './demoPartnerHandlers';
import { unitToKg } from './demoProcurementHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { fail, numberWords, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';

function salesProductOptions(storeId?: string): Array<{
  skuId: string;
  commodityId: string;
  commodityName: string;
  sku: string;
  gradeLabel: string;
  baseUnit: 'Kg';
  baseSellingRate: number;
  gstRatePercent: number;
  gstRateConfigured: boolean;
  onHandQuantityKg: number;
  reservedQuantityKg: number;
  availableQuantityKg: number;
}> {
  void storeId;
  return [
    {
      skuId: 'demo-sku-1',
      commodityId: 'commodity-paddy',
      commodityName: 'Sample Paddy (Demo)',
      sku: 'DEMO-SKU-PADDY',
      gradeLabel: 'Grade A',
      baseUnit: 'Kg',
      baseSellingRate: 35,
      gstRatePercent: 0,
      gstRateConfigured: true,
      onHandQuantityKg: 500,
      reservedQuantityKg: 0,
      availableQuantityKg: 500,
    },
    {
      skuId: 'demo-sku-2',
      commodityId: 'commodity-maize',
      commodityName: 'Sample Maize (Demo)',
      sku: 'DEMO-SKU-MAIZE',
      gradeLabel: 'Grade A',
      baseUnit: 'Kg',
      baseSellingRate: 28,
      gstRatePercent: 0,
      gstRateConfigured: true,
      onHandQuantityKg: 800,
      reservedQuantityKg: 0,
      availableQuantityKg: 800,
    },
  ];
}

function buildSalesOrder(req: ParsedRequest): SalesOrderDetailDto {
  const { body } = req;
  const existingId = toStringValue(body.orderId, '');
  const existing = state.salesOrders.find((o) => o.id === existingId);
  const buyer = findBuyer(toStringValue(body.buyerId, existing?.buyerId ?? state.buyers[0].id)) ?? state.buyers[0];
  const store = state.stores.find((s) => s.id === toStringValue(body.dispatchStoreId, existing?.dispatchStoreId ?? state.stores[0].id)) ?? state.stores[0];
  const options = salesProductOptions();
  const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
  const lines = rawLines.map((line, index) => {
    const skuId = toStringValue(line.salesProductSkuId, options[0].skuId);
    const option = options.find((o) => o.skuId === skuId) ?? options[0];
    const enteredQuantity = toNumber(line.enteredQuantity, 0);
    const enteredUnit = toStringValue(line.enteredUnit, 'Kg');
    const baseQuantityKg = unitToKg(enteredQuantity, enteredUnit);
    const unitRate = option.baseSellingRate;
    const taxableAmount = baseQuantityKg * unitRate;
    const gstAmount = (taxableAmount * option.gstRatePercent) / 100;
    return {
      id: `demo-so-line-${index + 1}`,
      commodityId: option.commodityId,
      salesProductSkuId: option.skuId,
      productNameSnapshot: option.commodityName,
      skuSnapshot: option.sku,
      gradeLabelSnapshot: option.gradeLabel,
      baseRateUnitSnapshot: option.baseUnit,
      baseSellingRateSnapshot: option.baseSellingRate,
      enteredQuantity,
      enteredUnit: enteredUnit as SalesOrderDetailDto['lines'][number]['enteredUnit'],
      baseQuantityKg,
      unitRate,
      taxableAmount,
      gstRatePercent: option.gstRatePercent,
      gstAmount,
      lineTotalAmount: taxableAmount + gstAmount,
      lineStatus: 'Confirmed' as const,
      displayOrder: index + 1,
    };
  });
  const subtotalAmount = lines.reduce((sum, l) => sum + l.taxableAmount, 0);
  const totalGstAmount = lines.reduce((sum, l) => sum + l.gstAmount, 0);
  const grandTotalAmount = subtotalAmount + totalGstAmount;
  const count = state.salesOrders.length;
  const creditExceeded = grandTotalAmount > buyer.creditLimit;
  return {
    id: existing?.id ?? `demo-sales-order-${count + 1}`,
    orderNumber: existing?.orderNumber ?? `DEMO-SO-2026-${String(count + 1).padStart(4, '0')}`,
    financialYear: '2026-27',
    buyerId: buyer.id,
    buyerNameSnapshot: buyer.partner.businessName,
    buyerCodeSnapshot: buyer.buyerCode,
    buyerGstinSnapshot: buyer.partner.gstin,
    buyerAddressSnapshot: buyer.partner.address,
    buyerBusinessTypeSnapshot: buyer.buyerType,
    buyerContactPersonSnapshot: buyer.partner.contactPerson,
    buyerMobileSnapshot: buyer.partner.maskedMobileNumber,
    buyerCreditLimitSnapshot: buyer.creditLimit,
    buyerReference: toStringValue(body.buyerReference, `DEMO-BUY-REF-${String(count + 1).padStart(4, '0')}`),
    dispatchStoreId: store?.id ?? '',
    dispatchStoreCodeSnapshot: store?.storeCode ?? '',
    dispatchStoreNameSnapshot: store?.storeName ?? '',
    orderDate: toStringValue(body.orderDate, existing?.orderDate ?? sampleDate),
    paymentTermsDays: buyer.paymentTermsDays,
    dueDate: existing?.dueDate ?? '2026-05-01',
    remarks: toStringValue(body.remarks, existing?.remarks ?? '') || null,
    status: existing?.status ?? 'Draft',
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
    grandTotalInWords: numberWords(grandTotalAmount),
    creditLimitExceededWarning: creditExceeded,
    creditExposureAmount: grandTotalAmount,
    creditExcessAmount: Math.max(0, grandTotalAmount - buyer.creditLimit),
    duplicateBuyerRefWarning: false,
    hasUnconfiguredTaxWarning: lines.some((l) => l.gstRatePercent === 0 && l.commodityId !== 'commodity-paddy' && l.commodityId !== 'commodity-maize'),
    submittedAtUtc: existing?.submittedAtUtc ?? null,
    createdAtUtc: existing?.createdAtUtc ?? DEMO_TS,
    lines,
  };
}

export function handleSales(req: ParsedRequest): DemoResult | null {
  const { method, path, query } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/sales/buyers/lookup') {
    const search = queryText(query, 'search');
    const items = state.buyers
      .filter((b) => b.status === 'Active')
      .filter(
        (b) =>
          !search ||
          [b.buyerCode, b.partner.businessName, b.partner.contactPerson].some((v) =>
            includesText(v, search)
          )
      )
      .map((b) => ({
        buyerId: b.id,
        buyerCode: b.buyerCode,
        businessName: b.partner.businessName,
        label: `${b.buyerCode} — ${b.partner.businessName}`,
        creditLimit: b.creditLimit,
        paymentTermsDays: b.paymentTermsDays,
        status: b.status,
      }));
    return ok(pageResult(items, query, 20));
  }
  if (method === 'GET' && path === '/sales/buyers/options') {
    const search = queryText(query, 'search');
    const items = state.buyers
      .filter((b) => b.status === 'Active')
      .filter((b) => !search || [b.buyerCode, b.partner.businessName].some((v) => includesText(v, search)))
      .map((b) => ({
        buyerId: b.id,
        buyerCode: b.buyerCode,
        businessName: b.partner.businessName,
        label: `${b.buyerCode} — ${b.partner.businessName}`,
        creditLimit: b.creditLimit,
        paymentTermsDays: b.paymentTermsDays,
        status: b.status,
      }));
    return ok(items);
  }
  if (method === 'GET' && path === '/sales/products/options') {
    const search = queryText(query, 'search');
    const storeId = queryText(query, 'storeId');
    const items = salesProductOptions(storeId).filter(
      (p) => !search || [p.commodityName, p.sku, p.gradeLabel].some((v) => includesText(v, search))
    );
    return ok(items);
  }
  if (method === 'GET' && path === '/sales/stock/availability') {
    const storeId = queryText(query, 'storeId');
    const commodityId = queryText(query, 'commodityId');
    const option = salesProductOptions(storeId).find((p) => p.commodityId === commodityId) ?? salesProductOptions(storeId)[0];
    return ok({
      storeId: storeId || state.stores[0].id,
      commodityId: commodityId || option.commodityId,
      onHandQuantityKg: option.onHandQuantityKg,
      reservedQuantityKg: option.reservedQuantityKg,
      availableQuantityKg: option.availableQuantityKg,
      unit: 'Kg',
    });
  }
  if (method === 'GET' && path === '/sales/skus') {
    return ok(salesProductOptions(queryText(query, 'storeId')));
  }
  if (method === 'PUT' && path === '/sales/orders/draft') {
    const order = buildSalesOrder(req);
    const idx = state.salesOrders.findIndex((o) => o.id === order.id);
    if (idx >= 0) state.salesOrders = state.salesOrders.map((o) => (o.id === order.id ? order : o));
    else state.salesOrders = [order, ...state.salesOrders];
    return ok(order, 'Sample demo sales order draft saved in memory.');
  }
  if (method === 'POST' && path === '/sales/orders') {
    const order = buildSalesOrder(req);
    state.salesOrders = [order, ...state.salesOrders];
    return ok(order);
  }
  if ((m = path.match(/^\/sales\/orders\/([^/]+)\/submit$/)) && method === 'POST') {
    const existing = state.salesOrders.find((o) => o.id === m![1]);
    if (!existing) return fail(404, 'Sample demo sales order not found.');
    const updated: SalesOrderDetailDto = {
      ...existing,
      status: 'PendingDelivery',
      submittedAtUtc: DEMO_TS,
    };
    state.salesOrders = state.salesOrders.map((o) => (o.id === updated.id ? updated : o));
    return ok(
      {
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        status: updated.status,
        grandTotalAmount: updated.grandTotalAmount,
        grandTotalInWords: updated.grandTotalInWords,
        creditLimitExceededWarning: updated.creditLimitExceededWarning,
        duplicateBuyerRefWarning: updated.duplicateBuyerRefWarning,
      },
      'Sample demo sales order submitted (not posted).'
    );
  }
  if ((m = path.match(/^\/sales\/orders\/([^/]+)\/document$/)) && method === 'GET') {
    const existing = state.salesOrders.find((o) => o.id === m![1]);
    if (!existing) return fail(404, 'Sample demo sales order not found.');
    return ok({
      documentTitle: 'Sales Order / Tax Invoice (Sample Demo)',
      order: existing,
      seller: {
        fpcName: state.fpc.name,
        registeredOffice: 'Plot 00, Demo Industrial Park, Sample District, Odisha - 750001',
        cin: state.fpc.cin ?? '',
        gstin: state.fpc.gstin ?? '',
        pan: state.fpc.pan ?? '',
        email: state.fpc.primaryEmail ?? '',
        phone: state.fpc.primaryMobile ?? '',
      },
      stockReservations: {
        storeId: existing.dispatchStoreId,
        storeName: existing.dispatchStoreNameSnapshot,
        activeReservationCount: existing.lines.length,
        activeReservedQuantityKg: existing.lines.reduce((sum, l) => sum + l.baseQuantityKg, 0),
        lines: existing.lines.map((l) => ({
          lineId: l.id,
          commodityId: l.commodityId,
          productName: l.productNameSnapshot,
          sku: l.skuSnapshot,
          gradeLabel: l.gradeLabelSnapshot,
          reservedQuantityKg: l.baseQuantityKg,
          status: 'Reserved',
        })),
      },
    });
  }
  if ((m = path.match(/^\/sales\/orders\/([^/]+)$/)) && method === 'GET') {
    const existing = state.salesOrders.find((o) => o.id === m![1]);
    return existing ? ok(existing) : fail(404, 'Sample demo sales order not found.');
  }
  return null;
}
