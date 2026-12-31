import type { FarmerPurchaseDetailDto } from '../../../farmer-purchases/types/farmerPurchase.types';
import { DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import { findFarmer } from './demoFarmerHandlers';
import { productGst, supplierUnitPrice } from './demoSupplierProcurementHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { fail, numberWords, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';


function farmerCatalogueItems(storeId?: string) {
  return state.inputProducts
    .filter((p) => p.isActive)
    .map((product) => {
      const pricing = state.farmerPricing.find(
        (p) => p.inputProductId === product.id && p.isActive && (!storeId || p.storeId === storeId || !p.storeId)
      ) ?? state.farmerPricing.find((p) => p.inputProductId === product.id && p.isActive);
      const batch = state.storeBatches.find((b) => b.inputProductId === product.id && (!storeId || b.storeId === storeId));
      const gst = productGst(product);
      const availableQuantity = batch
        ? batch.remainingQuantity
        : product.batches.reduce((sum, b) => sum + (b.availableToOrderQuantity ?? b.availableQuantity), 0);
      return {
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        packDescription: product.packDescription,
        unit: product.unit,
        unitPrice: pricing?.effectiveInclusivePrice ?? supplierUnitPrice(product),
        gstPercentage: gst.gstPercentage,
        gstConfigured: product.gstConfigured ?? true,
        cgstRatePercent: gst.cgst,
        sgstRatePercent: gst.sgst,
        igstRatePercent: gst.igst,
        supplyType: 'IntraState' as const,
        availableQuantity,
        batchNumber: batch?.batchNumber ?? product.batches[0]?.batchNumber ?? null,
        expiryDate: batch?.expiryDate ?? product.batches[0]?.expiryDate ?? null,
      };
    });
}

function farmerPurchaseQuote(farmerId: string, storeId: string, rawLines: Array<Record<string, unknown>>) {
  const farmer = findFarmer(farmerId) ?? state.farmers[0];
  const store = state.stores.find((s) => s.id === storeId) ?? state.stores[0];
  const catalogue = farmerCatalogueItems(store.id);
  const balance = state.farmerBalances[farmer.id] ?? {
    farmerId: farmer.id,
    farmerMemberCode: farmer.memberCode,
    farmerFullName: farmer.fullName,
    postedBalance: 0,
    activeHolds: 0,
    availableBalance: 0,
    approvedPurchasesCount: 0,
    pendingSettlementsCount: 0,
  };
  const lines = rawLines.map((raw) => {
    const id = toStringValue(raw.inputProductId);
    const item = catalogue.find((c) => c.productId === id) ?? catalogue[0];
    const product = state.inputProducts.find((p) => p.id === id) ?? state.inputProducts[0];
    const quantity = toNumber(raw.quantity, 0);
    const inclusiveUnitPrice = item?.unitPrice ?? 0;
    const total = quantity * inclusiveUnitPrice;
    const gstRatePercent = item?.gstPercentage ?? 0;
    const taxable = gstRatePercent > 0 ? total / (1 + gstRatePercent / 100) : total;
    const gst = total - taxable;
    const cgst = gst / 2;
    const sgst = gst / 2;
    const batch = state.storeBatches.find((b) => b.inputProductId === id && b.storeId === store.id);
    const available = item?.availableQuantity ?? 0;
    return {
      inputProductId: product.id,
      name: item?.name ?? product.name,
      sku: item?.sku ?? product.sku,
      category: item?.category ?? product.category,
      packDescription: item?.packDescription ?? product.packDescription,
      unit: item?.unit ?? product.unit,
      requestedQuantity: quantity,
      availableStoreQuantity: available,
      unitPrice: taxable / Math.max(1, quantity),
      gstRatePercent,
      gstConfigured: item?.gstConfigured ?? true,
      supplyType: 'IntraState',
      cgstRatePercent: gstRatePercent / 2,
      cgstAmount: cgst,
      sgstRatePercent: gstRatePercent / 2,
      sgstAmount: sgst,
      igstRatePercent: 0,
      igstAmount: 0,
      taxableAmount: taxable,
      gstAmount: gst,
      lineTotalAmount: total,
      isAvailable: quantity <= available,
      inclusiveUnitPrice,
      batchAllocations: batch
        ? [
            {
              storeInputBatchId: batch.id,
              batchNumber: batch.batchNumber,
              expiryDate: batch.expiryDate,
              allocatedQuantity: Math.min(quantity, available),
            },
          ]
        : [],
    };
  });
  const grandTotalAmount = lines.reduce((sum, l) => sum + l.lineTotalAmount, 0);
  const subtotalAmount = lines.reduce((sum, l) => sum + l.taxableAmount, 0);
  const gstAmount = lines.reduce((sum, l) => sum + l.gstAmount, 0);
  const walletSufficient = balance.availableBalance >= grandTotalAmount;
  const allAvailable = lines.every((l) => l.isAvailable);
  const blockingIssues = [
    ...lines
      .filter((l) => !l.isAvailable)
      .map((l) => ({ code: 'INSUFFICIENT_STOCK', field: 'quantity', message: `Sample stock is less than requested for ${l.name}.`, inputProductId: l.inputProductId })),
  ];
  return {
    farmerId: farmer.id,
    farmerCode: farmer.memberCode,
    farmerName: farmer.fullName,
    storeId: store.id,
    storeCode: store.storeCode,
    storeName: store.storeName,
    farmerEligible: farmer.status === 'Approved' && farmer.isActive,
    subtotalAmount,
    gstAmount,
    grandTotalAmount,
    grandTotalInWords: numberWords(grandTotalAmount),
    hasUnconfiguredTaxWarning: lines.some((l) => !l.gstConfigured),
    postedWalletBalance: balance.postedBalance,
    activeWalletHolds: balance.activeHolds,
    availableWalletBalance: balance.availableBalance,
    walletSufficient,
    lines,
    blockingIssues,
    canSubmit: farmer.status === 'Approved' && allAvailable && lines.length > 0,
    supplyType: 'IntraState',
  };
}

export function handleFarmerPurchases(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/farmer-purchases/catalogue') {
    const search = queryText(query, 'search');
    const category = queryText(query, 'category');
    const storeId = queryText(query, 'storeId');
    let items = farmerCatalogueItems(storeId || undefined);
    if (search) items = items.filter((p) => [p.name, p.sku, p.category].some((v) => includesText(v, search)));
    if (category && category !== 'All') items = items.filter((p) => p.category === category);
    return ok(pageResult(items, query, 24));
  }
  if (method === 'POST' && path === '/farmer-purchases/quote') {
    const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
    return ok(
      farmerPurchaseQuote(
        toStringValue(body.farmerId, state.farmers[0].id),
        toStringValue(body.storeId, state.stores[0].id),
        rawLines
      )
    );
  }
  if (method === 'GET' && path === '/farmer-purchases/pricing') {
    const search = queryText(query, 'search');
    const storeId = queryText(query, 'storeId');
    const productId = queryText(query, 'productId');
    let items = state.farmerPricing;
    if (search) items = items.filter((p) => [p.productName, p.sku, p.category].some((v) => includesText(v, search)));
    if (storeId) items = items.filter((p) => !p.storeId || p.storeId === storeId);
    if (productId) items = items.filter((p) => p.inputProductId === productId);
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/farmer-purchases\/products\/([^/]+)\/price$/)) && method === 'PUT') {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    const storeId = toStringValue(body.storeId, '') || null;
    const store = storeId ? state.stores.find((s) => s.id === storeId) : null;
    const methodPricing = toStringValue(body.pricingMethod, 'Manual') === 'MarginPercentage' ? 'MarginPercentage' : 'Manual';
    const benchmarkCostPrice = body.benchmarkCostPrice !== undefined ? toNumber(body.benchmarkCostPrice, 0) : null;
    const marginPercent = body.marginPercent !== undefined ? toNumber(body.marginPercent, 0) : null;
    const manualInclusivePrice = body.manualInclusivePrice !== undefined ? toNumber(body.manualInclusivePrice, 0) : null;
    const effectiveInclusivePrice =
      methodPricing === 'Manual'
        ? manualInclusivePrice ?? 0
        : Math.round((benchmarkCostPrice ?? 0) * (1 + (marginPercent ?? 0) / 100));
    const existing = state.farmerPricing.find(
      (p) => p.inputProductId === product.id && (p.storeId ?? null) === storeId
    );
    const config = {
      id: existing?.id ?? `demo-price-${state.farmerPricing.length + 1}`,
      inputProductId: product.id,
      productName: product.name,
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      storeId,
      storeName: store?.storeName ?? null,
      pricingMethod: methodPricing,
      manualInclusivePrice: methodPricing === 'Manual' ? manualInclusivePrice ?? 0 : null,
      benchmarkCostPrice: methodPricing === 'MarginPercentage' ? benchmarkCostPrice ?? 0 : null,
      costBasisSource: toStringValue(body.costBasisSource, 'Sample cost basis') || null,
      marginPercent: methodPricing === 'MarginPercentage' ? marginPercent ?? 0 : null,
      effectiveInclusivePrice,
      effectiveFromDate: toStringValue(body.effectiveFromDate, sampleDate),
      effectiveToDate: toStringValue(body.effectiveToDate, '') || null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      updatedAtUtc: DEMO_TS,
    };
    if (existing) {
      state.farmerPricing = state.farmerPricing.map((p) => (p.id === existing.id ? config : p));
    } else {
      state.farmerPricing = [config, ...state.farmerPricing];
    }
    return ok(config, 'Sample demo farmer selling price saved in memory.');
  }
  if (method === 'GET' && path === '/farmer-purchases/products/approvals') {
    const search = queryText(query, 'search');
    const approvalStatus = queryText(query, 'approvalStatus');
    const hasSupplierLink = queryText(query, 'hasSupplierLink');
    let items = state.inputProducts.map((p) => ({
      productId: p.id,
      commodityId: p.commodityId,
      name: p.name,
      sku: p.sku,
      category: p.category,
      packDescription: p.packDescription,
      unit: p.unit,
      isActive: p.isActive,
      farmerApprovalStatus: state.inputProductApprovals[p.id] ?? 'Pending',
      hasActiveSupplierLink: p.supplierLinks.length > 0,
      eligibleStoreStockQuantity: state.storeBatches
        .filter((b) => b.inputProductId === p.id)
        .reduce((sum, b) => sum + b.remainingQuantity, 0),
      farmerApprovalUpdatedAtUtc: DEMO_TS,
      farmerApprovalUpdatedByUserId: 'demo-user-1',
      farmerApprovalReason: null,
    }));
    if (search) items = items.filter((p) => [p.name, p.sku, p.category].some((v) => includesText(v, search)));
    if (approvalStatus && approvalStatus !== 'All') items = items.filter((p) => p.farmerApprovalStatus === approvalStatus);
    if (hasSupplierLink === 'true') items = items.filter((p) => p.hasActiveSupplierLink);
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/farmer-purchases\/products\/([^/]+)\/approval-history$/)) && method === 'GET') {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    const current = state.inputProductApprovals[product.id] ?? 'Pending';
    const history = [
      {
        id: `demo-approval-history-${product.id}`,
        inputProductId: product.id,
        fromStatus: 'Pending',
        toStatus: current,
        actionByUserId: 'demo-user-1',
        actionByDisplayName: 'Sample FPC Admin (Demo)',
        reason: 'Sample initial approval (Demo).',
        createdAtUtc: DEMO_TS,
      },
    ];
    return ok(pageResult(history, query, 10));
  }
  if ((m = path.match(/^\/farmer-purchases\/products\/([^/]+)\/approval$/)) && method === 'POST') {
    const product = state.inputProducts.find((p) => p.id === m![1]);
    if (!product) return fail(404, 'Sample demo input product not found.');
    const toStatus = toStringValue(body.toStatus, 'Approved');
    const previous = state.inputProductApprovals[product.id] ?? 'Pending';
    state.inputProductApprovals[product.id] = toStatus;
    return ok(
      {
        productId: product.id,
        commodityId: product.commodityId,
        name: product.name,
        sku: product.sku,
        category: product.category,
        packDescription: product.packDescription,
        unit: product.unit,
        isActive: product.isActive,
        farmerApprovalStatus: toStatus,
        hasActiveSupplierLink: product.supplierLinks.length > 0,
        eligibleStoreStockQuantity: state.storeBatches
          .filter((b) => b.inputProductId === product.id)
          .reduce((sum, b) => sum + b.remainingQuantity, 0),
        farmerApprovalUpdatedAtUtc: DEMO_TS,
        farmerApprovalUpdatedByUserId: 'demo-user-1',
        farmerApprovalReason: toStringValue(body.reason, '') || null,
        previousStatus: previous,
      },
      'Sample demo approval updated in memory.'
    );
  }
  if (method === 'GET' && path === '/farmer-purchases/store-batches') {
    const storeId = queryText(query, 'storeId');
    const inputProductId = queryText(query, 'inputProductId');
    const includeExpired = queryText(query, 'includeExpired');
    let items = state.storeBatches;
    if (storeId) items = items.filter((b) => b.storeId === storeId);
    if (inputProductId) items = items.filter((b) => b.inputProductId === inputProductId);
    if (includeExpired !== 'true') items = items.filter((b) => !b.isExpired);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/farmer-purchases/store-batches') {
    const product = state.inputProducts.find((p) => p.id === toStringValue(body.inputProductId)) ?? state.inputProducts[0];
    const store = state.stores.find((s) => s.id === toStringValue(body.storeId)) ?? state.stores[0];
    const quantity = toNumber(body.quantity, 0);
    const batch = {
      id: `demo-store-batch-${state.storeBatches.length + 1}-${Date.now()}`,
      storeId: store.id,
      storeName: store.storeName,
      inputProductId: product.id,
      productName: product.name,
      sku: product.sku,
      commodityId: product.commodityId,
      unit: product.unit,
      batchNumber: toStringValue(body.batchNumber, `DEMO-BATCH-${state.storeBatches.length + 1}`),
      expiryDate: toStringValue(body.expiryDate, '') || null,
      sourceInputProductBatchId: null,
      sourceGoodsReceiptId: null,
      receivedQuantity: quantity,
      issuedQuantity: 0,
      returnedSaleableQuantity: 0,
      remainingQuantity: quantity,
      isActive: true,
      isExpired: false,
      createdAtUtc: DEMO_TS,
    };
    state.storeBatches = [batch, ...state.storeBatches];
    return ok(batch, 'Sample demo store batch created in memory.');
  }
  if (method === 'POST' && path === '/farmer-purchases') {
    const farmerId = toStringValue(body.farmerId, state.farmers[0].id);
    const storeId = toStringValue(body.storeId, state.stores[0].id);
    const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
    const quote = farmerPurchaseQuote(farmerId, storeId, rawLines);
    const farmer = findFarmer(farmerId) ?? state.farmers[0];
    const store = state.stores.find((s) => s.id === storeId) ?? state.stores[0];
    const count = state.farmerPurchases.length + 1;
    const lines = quote.lines.map((l, index) => {
      const batch = state.storeBatches.find((b) => b.inputProductId === l.inputProductId && b.storeId === store.id);
      return {
        id: `demo-fp-line-${index + 1}`,
        inputProductId: l.inputProductId,
        productName: l.name,
        sku: l.sku,
        category: l.category,
        packDescription: l.packDescription,
        quantity: l.requestedQuantity,
        unit: l.unit,
        unitPrice: l.unitPrice,
        gstRatePercent: l.gstRatePercent,
        gstConfigured: l.gstConfigured,
        cgstRatePercent: l.cgstRatePercent,
        cgstAmount: l.cgstAmount,
        sgstRatePercent: l.sgstRatePercent,
        sgstAmount: l.sgstAmount,
        igstRatePercent: l.igstRatePercent,
        igstAmount: l.igstAmount,
        taxableAmount: l.taxableAmount,
        gstAmount: l.gstAmount,
        lineTotalAmount: l.lineTotalAmount,
        displayOrder: index + 1,
        inclusiveUnitPrice: l.inclusiveUnitPrice,
        returnedQuantity: 0,
        batchAllocations: batch
          ? [
              {
                id: `demo-fp-batch-alloc-${index + 1}`,
                storeInputBatchId: batch.id,
                batchNumber: batch.batchNumber,
                expiryDate: batch.expiryDate,
                allocatedQuantity: l.requestedQuantity,
                returnedQuantity: 0,
                remainingReturnableQuantity: l.requestedQuantity,
              },
            ]
          : [],
      };
    });
    const balance = state.farmerBalances[farmer.id];
    const paymentMethod = toStringValue(body.paymentMethod, 'Cash');
    const walletDebit = paymentMethod === 'FarmerWallet' ? quote.grandTotalAmount : 0;
    const opening = balance?.postedBalance ?? 0;
    if (balance) {
      state.farmerBalances[farmer.id] = {
        ...balance,
        postedBalance: balance.postedBalance - walletDebit,
        availableBalance: balance.availableBalance - walletDebit,
        approvedPurchasesCount: balance.approvedPurchasesCount + 1,
      };
    }
    for (const line of lines) {
      const batch = state.storeBatches.find((b) => b.inputProductId === line.inputProductId && b.storeId === store.id);
      if (batch) {
        batch.issuedQuantity += line.quantity;
        batch.remainingQuantity = Math.max(0, batch.remainingQuantity - line.quantity);
      }
    }
    const purchase: FarmerPurchaseDetailDto = {
      id: `demo-farmer-purchase-${count}`,
      transactionNumber: `DEMO-FP-2026-${String(count).padStart(4, '0')}`,
      receiptNumber: `DEMO-FP-RCPT-${String(count).padStart(4, '0')}`,
      financialYear: '2026-27',
      transactionDate: sampleDate,
      issuedAtUtc: DEMO_TS,
      status: 'Issued',
      paymentStatus: 'Paid',
      paymentMethod,
      paymentReference: toStringValue(body.upiReference, '') || null,
      subtotalAmount: quote.subtotalAmount,
      gstAmount: quote.gstAmount,
      grandTotalAmount: quote.grandTotalAmount,
      grandTotalInWords: quote.grandTotalInWords,
      remarks: toStringValue(body.remarks, '') || null,
      hasUnconfiguredTaxWarning: quote.hasUnconfiguredTaxWarning,
      supplyType: 'IntraState',
      farmer: {
        id: farmer.id,
        memberCode: farmer.memberCode,
        fullName: farmer.fullName,
        mobileNumber: farmer.mobileNumber,
        village: farmer.village,
        district: farmer.district ?? 'Sample District',
        state: farmer.state ?? 'Odisha',
        address: `${farmer.postalAddress ?? 'Sample Village'}, ${farmer.district ?? 'Sample District'}, ${farmer.state ?? 'Odisha'}`,
      },
      store: {
        id: store.id,
        code: store.storeCode,
        name: store.storeName,
        address: store.addressLine,
        managerName: store.managerName,
        contactPhone: store.contactNumber,
      },
      issuedBy: { userId: 'demo-user-1', displayName: 'Sample FPC Admin (Demo)' },
      lines,
      payment: {
        id: `demo-fp-payment-${count}`,
        method: paymentMethod,
        amount: quote.grandTotalAmount,
        reference: toStringValue(body.upiReference, '') || null,
        collectedAtUtc: DEMO_TS,
        collectedByUserId: 'demo-user-1',
      },
      walletOpeningBalance: opening,
      walletDebitAmount: walletDebit,
      walletClosingBalance: opening - walletDebit,
      reversedSubtotalAmount: 0,
      reversedGstAmount: 0,
      reversedTotalAmount: 0,
      cancelledAtUtc: null,
      lastReversedAtUtc: null,
      cancellationWindowEndsAtUtc: '2026-12-20T09:00:00.000Z',
      canCancel: true,
      reversals: [],
    };
    state.farmerPurchases = [purchase, ...state.farmerPurchases];
    return ok(purchase, 'Sample demo farmer purchase issued in memory (not posted).');
  }
  if ((m = path.match(/^\/farmer-purchases\/reversals\/([^/]+)\/voucher$/)) && method === 'GET') {
    return ok({
      documentTitle: 'Farmer Purchase Reversal Voucher (Sample Demo)',
      reversal: {
        id: m![1],
        farmerPurchaseId: state.farmerPurchases[0]?.id ?? '',
        reversalNumber: 'DEMO-REV-0001',
        financialYear: '2026-27',
        reversalType: 'Full',
        reversedAtUtc: DEMO_TS,
        reason: 'Sample reversal reason (Demo).',
        reversedSubtotalAmount: 1260,
        reversedGstAmount: 0,
        reversedTotalAmount: 1260,
        reversedTotalInWords: numberWords(1260),
        paymentMethod: 'Cash',
        walletOpeningBalance: 18500,
        walletCreditAmount: 0,
        walletClosingBalance: 18500,
        refundStatus: 'PendingRefund',
        refundMethod: 'Cash',
        refundAmount: 1260,
        transactionNumber: state.farmerPurchases[0]?.transactionNumber ?? 'DEMO-FP-2026-0001',
        receiptNumber: state.farmerPurchases[0]?.receiptNumber ?? 'DEMO-FP-RCPT-0001',
        transactionDate: sampleDate,
        issuedAtUtc: DEMO_TS,
        purchaseStatus: 'Cancelled',
        farmer: state.farmerPurchases[0]?.farmer,
        store: state.farmerPurchases[0]?.store,
        lines: [],
      },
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
  if ((m = path.match(/^\/farmer-purchases\/reversals\/([^/]+)\/confirm-refund$/)) && method === 'POST') {
    return ok(
      {
        id: m![1],
        reversalNumber: 'DEMO-REV-0001',
        reversalType: 'Full',
        reversedAtUtc: DEMO_TS,
        reason: 'Sample reversal reason (Demo).',
        reversedTotalAmount: 1260,
        refundStatus: 'RefundCompleted',
        refundMethod: 'Cash',
        refundAmount: 1260,
        refundReference: toStringValue(body.refundReference, 'DEMO-REFUND-0001'),
        refundedAtUtc: DEMO_TS,
      },
      'Sample demo refund confirmed (not posted).'
    );
  }
  if ((m = path.match(/^\/farmer-purchases\/([^/]+)\/cancel$/)) && method === 'POST') {
    const purchase = state.farmerPurchases.find((p) => p.id === m![1]);
    if (!purchase) return fail(404, 'Sample demo farmer purchase not found.');
    const full = toStringValue(body.reversalType, 'Full') === 'Full';
    const refunded = Boolean(body.confirmImmediateRefund);
    const reversal = {
      id: `demo-reversal-${purchase.id}-${purchase.reversals.length + 1}`,
      reversalNumber: `DEMO-REV-${String(purchase.reversals.length + 1).padStart(4, '0')}`,
      reversalType: full ? 'Full' : 'Partial',
      reversedAtUtc: DEMO_TS,
      reason: toStringValue(body.reason, 'Sample cancellation reason (Demo).'),
      reversedTotalAmount: full ? purchase.grandTotalAmount : Math.round(purchase.grandTotalAmount / 2),
      refundStatus: refunded ? 'RefundCompleted' : 'PendingRefund',
      refundMethod: purchase.paymentMethod,
      refundAmount: full ? purchase.grandTotalAmount : Math.round(purchase.grandTotalAmount / 2),
      refundReference: toStringValue(body.refundReference, '') || null,
      refundedAtUtc: refunded ? DEMO_TS : null,
    };
    purchase.status = full ? 'Cancelled' : 'PartiallyCancelled';
    purchase.cancelledAtUtc = DEMO_TS;
    purchase.lastReversedAtUtc = DEMO_TS;
    purchase.canCancel = !full;
    purchase.reversedTotalAmount = reversal.reversedTotalAmount;
    purchase.reversedSubtotalAmount = full ? purchase.subtotalAmount : Math.round(purchase.subtotalAmount / 2);
    purchase.reversedGstAmount = full ? purchase.gstAmount : Math.round(purchase.gstAmount / 2);
    purchase.reversals = [...purchase.reversals, reversal];
    return ok(reversal, 'Sample demo purchase cancelled (not posted).');
  }
  if ((m = path.match(/^\/farmer-purchases\/([^/]+)\/document$/)) && method === 'GET') {
    const purchase = state.farmerPurchases.find((p) => p.id === m![1]);
    if (!purchase) return fail(404, 'Sample demo farmer purchase not found.');
    return ok({
      documentTitle: 'Farmer Input Purchase Receipt (Sample Demo)',
      purchase,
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
  if (method === 'GET' && path === '/farmer-purchases') {
    const search = queryText(query, 'search');
    const farmerId = queryText(query, 'farmerId');
    const storeId = queryText(query, 'storeId');
    const status = queryText(query, 'status');
    const paymentMethod = queryText(query, 'paymentMethod');
    let items = state.farmerPurchases.map((p) => ({
      id: p.id,
      transactionNumber: p.transactionNumber,
      receiptNumber: p.receiptNumber,
      transactionDate: p.transactionDate,
      issuedAtUtc: p.issuedAtUtc,
      farmerCode: p.farmer.memberCode,
      farmerName: p.farmer.fullName,
      storeCode: p.store.code,
      storeName: p.store.name,
      grandTotalAmount: p.grandTotalAmount,
      paymentMethod: p.paymentMethod,
      status: p.status,
      paymentStatus: p.paymentStatus,
      reversedTotalAmount: p.reversedTotalAmount,
      cancellationWindowEndsAtUtc: p.cancellationWindowEndsAtUtc,
      canCancel: p.canCancel,
      reversalCount: p.reversals.length,
    }));
    if (search) items = items.filter((p) => [p.transactionNumber, p.receiptNumber, p.farmerName, p.farmerCode].some((v) => includesText(v, search)));
    if (farmerId) items = items.filter((p) => p.farmerCode === findFarmer(farmerId)?.memberCode);
    if (storeId) items = items.filter((p) => p.storeCode === state.stores.find((s) => s.id === storeId)?.storeCode);
    if (status && status !== 'All') items = items.filter((p) => p.status === status);
    if (paymentMethod && paymentMethod !== 'All') items = items.filter((p) => p.paymentMethod === paymentMethod);
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/farmer-purchases\/([^/]+)$/)) && method === 'GET') {
    const purchase = state.farmerPurchases.find((p) => p.id === m![1]);
    return purchase ? ok(purchase) : fail(404, 'Sample demo farmer purchase not found.');
  }
  return null;
}
