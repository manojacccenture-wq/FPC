import type { PurchaseVoucherDetailDto } from '../../../procurement/types/procurement.types';
import { DEMO_FPC_ID, DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import { findFarmer } from './demoFarmerHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, numberWords, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toNumber, toStringValue } from './demoRequest';

export function unitToKg(quantity: number, unit: string): number {
  if (unit === 'Quintal') return quantity * 100;
  if (unit === 'Ton' || unit === 'Tonne') return quantity * 1000;
  if (unit === 'Gram') return quantity * 0.001;
  return quantity;
}

function taxForCommodity(commodityId: string): { rate: number; configured: boolean } {
  const config = state.taxConfigs.find((t) => t.commodityId === commodityId && t.isActive);
  if (!config) return { rate: 0, configured: false };
  return { rate: config.combinedIntraRatePercent, configured: true };
}

function buildVoucher(req: ParsedRequest): PurchaseVoucherDetailDto {
  const { body } = req;
  const existingId = toStringValue(body.voucherId, '');
  const existing = state.vouchers.find((v) => v.id === existingId);
  const farmer = findFarmer(toStringValue(body.farmerId, existing?.farmerId ?? state.farmers[0].id)) ?? state.farmers[0];
  const rawLines = Array.isArray(body.lines) ? (body.lines as Array<Record<string, unknown>>) : [];
  const lines = rawLines.map((line, index) => {
    const commodityId = toStringValue(line.commodityId, state.catalogue.commodities[0].id);
    const commodity = state.catalogue.commodities.find((c) => c.id === commodityId);
    const store = state.stores.find((s) => s.id === toStringValue(line.storeId, state.stores[0].id)) ?? state.stores[0];
    const enteredQuantity = toNumber(line.enteredQuantity, 0);
    const enteredUnit = toStringValue(line.enteredUnit, 'Kg');
    const normalizedQuantityKg = unitToKg(enteredQuantity, enteredUnit);
    const unitRate = toNumber(line.unitRate, 0);
    const taxableAmount = normalizedQuantityKg * unitRate;
    const tax = taxForCommodity(commodityId);
    const gstAmount = (taxableAmount * tax.rate) / 100;
    return {
      id: `demo-voucher-line-${index + 1}`,
      lineNumber: index + 1,
      commodityId,
      commodityName: commodity?.displayName ?? 'Sample Commodity (Demo)',
      storeId: store?.id ?? '',
      storeCode: store?.storeCode ?? '',
      storeName: store?.storeName ?? '',
      enteredQuantity,
      enteredUnit: enteredUnit as PurchaseVoucherDetailDto['lines'][number]['enteredUnit'],
      normalizedQuantityKg,
      unitRate,
      taxableAmount,
      gstRatePercent: tax.rate,
      gstRateConfigured: tax.configured,
      gstAmount,
      lineTotalAmount: taxableAmount + gstAmount,
      commodityCategory: commodity?.primarySectorName ?? 'Sample Category',
    };
  });
  const subtotalAmount = lines.reduce((sum, l) => sum + l.taxableAmount, 0);
  const totalGstAmount = lines.reduce((sum, l) => sum + l.gstAmount, 0);
  const grandTotalAmount = subtotalAmount + totalGstAmount;
  const count = state.vouchers.length;
  const bank = state.farmerBankAccounts[farmer.id]?.[0];
  return {
    id: existing?.id ?? `demo-voucher-${count + 1}`,
    fpcId: DEMO_FPC_ID,
    voucherNumber: existing?.voucherNumber ?? `DEMO-PV-2026-${String(count + 1).padStart(4, '0')}`,
    financialYear: '2026-27',
    farmerId: farmer.id,
    farmerName: farmer.fullName,
    farmerMemberCode: farmer.memberCode,
    purchaseDate: toStringValue(body.purchaseDate, existing?.purchaseDate ?? sampleDate),
    paymentMethod: (toStringValue(body.paymentMethod, existing?.paymentMethod ?? 'FarmerWallet') as PurchaseVoucherDetailDto['paymentMethod']),
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
    amountInWords: numberWords(grandTotalAmount),
    totalQuantityKg: lines.reduce((sum, l) => sum + l.normalizedQuantityKg, 0),
    status: existing?.status ?? 'Draft',
    settlementStatus: existing?.settlementStatus ?? 'Pending',
    hasUnconfiguredTax: lines.some((l) => !l.gstRateConfigured),
    rejectionRemarks: existing?.rejectionRemarks ?? null,
    submittedAtUtc: existing?.submittedAtUtc ?? null,
    approvedAtUtc: existing?.approvedAtUtc ?? null,
    createdAtUtc: existing?.createdAtUtc ?? DEMO_TS,
    lines,
    settlement: existing?.settlement ?? null,
    farmerAddress: `${farmer.postalAddress ?? 'Sample Village'}, ${farmer.district ?? 'Sample District'}, ${farmer.state ?? 'Odisha'}`,
    farmerMobile: farmer.mobileNumber,
    farmerBankName: bank?.bankName ?? 'Demo State Bank (Sample)',
    farmerMaskedAccount: bank?.maskedAccountNumber ?? 'XXXXXXXX0001',
    farmerIfsc: bank?.ifscCode ?? 'DEMO0000001',
    fpcName: state.fpc.name,
    fpcCin: state.fpc.cin,
    fpcGstin: state.fpc.gstin,
    fpcPan: state.fpc.pan,
    fpcAddress: 'Plot 00, Demo Industrial Park, Sample District, Odisha - 750001',
    fpcEmail: state.fpc.primaryEmail,
    fpcPhone: state.fpc.primaryMobile,
  };
}

export function handleProcurement(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/procurement/eligible-farmers/lookup') {
    const search = queryText(query, 'search');
    const items = state.farmers
      .filter((f) => f.status === 'Approved' && f.isActive)
      .filter((f) => !search || [f.fullName, f.memberCode, f.village].some((v) => includesText(v, search)))
      .map((f) => ({ id: f.id, memberCode: f.memberCode, fullName: f.fullName, village: f.village }));
    return ok(pageResult(items, query, 20));
  }
  if (method === 'GET' && path === '/procurement/eligible-farmers') {
    const search = queryText(query, 'search');
    const items = state.farmers
      .filter((f) => f.status === 'Approved' && f.isActive)
      .filter((f) => !search || [f.fullName, f.memberCode, f.village].some((v) => includesText(v, search)))
      .map((f) => ({ id: f.id, memberCode: f.memberCode, fullName: f.fullName, village: f.village }));
    return ok(items);
  }
  if (method === 'GET' && path === '/procurement/eligible-warehouses') {
    const items = state.stores
      .filter((s) => s.status === 'Active')
      .map((s) => ({ id: s.id, storeCode: s.storeCode, storeName: s.storeName }));
    return ok(items);
  }
  if (method === 'GET' && path === '/procurement/tax-configs') {
    const items = state.catalogue.commodities.map((c) => {
      const tax = state.taxConfigs.find((t) => t.commodityId === c.id && t.isActive);
      return {
        commodityId: c.id,
        gstRatePercent: tax?.combinedIntraRatePercent ?? 0,
        isConfigured: Boolean(tax),
      };
    });
    return ok(items);
  }
  if (method === 'GET' && path === '/procurement/vouchers') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const farmerId = queryText(query, 'farmerId');
    const settlementStatus = queryText(query, 'settlementStatus');
    let items = state.vouchers.map((v) => ({
      id: v.id,
      voucherNumber: v.voucherNumber,
      financialYear: v.financialYear,
      farmerId: v.farmerId,
      farmerName: v.farmerName,
      farmerMemberCode: v.farmerMemberCode,
      purchaseDate: v.purchaseDate,
      paymentMethod: v.paymentMethod,
      totalQuantityKg: v.totalQuantityKg,
      grandTotalAmount: v.grandTotalAmount,
      status: v.status,
      settlementStatus: v.settlementStatus,
      hasUnconfiguredTax: v.hasUnconfiguredTax,
      createdAtUtc: v.createdAtUtc,
    }));
    if (search) {
      items = items.filter((v) => [v.voucherNumber, v.farmerName, v.farmerMemberCode].some((x) => includesText(x, search)));
    }
    if (status && status !== 'All') items = items.filter((v) => v.status === status);
    if (farmerId) items = items.filter((v) => v.farmerId === farmerId);
    if (settlementStatus && settlementStatus !== 'All') items = items.filter((v) => v.settlementStatus === settlementStatus);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/procurement/vouchers/draft') {
    const voucher = buildVoucher(req);
    const idx = state.vouchers.findIndex((v) => v.id === voucher.id);
    if (idx >= 0) state.vouchers = state.vouchers.map((v) => (v.id === voucher.id ? voucher : v));
    else state.vouchers = [voucher, ...state.vouchers];
    return ok(voucher, 'Sample demo purchase voucher draft saved in memory.');
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)\/submit$/)) && method === 'POST') {
    const existing = state.vouchers.find((v) => v.id === m![1]);
    if (!existing) return fail(404, 'Sample demo voucher not found.');
    const updated: PurchaseVoucherDetailDto = { ...existing, status: 'PendingApproval', submittedAtUtc: DEMO_TS };
    state.vouchers = state.vouchers.map((v) => (v.id === updated.id ? updated : v));
    return ok(updated, 'Sample demo voucher submitted (not posted).');
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)\/approve$/)) && method === 'POST') {
    const existing = state.vouchers.find((v) => v.id === m![1]);
    if (!existing) return fail(404, 'Sample demo voucher not found.');
    const updated: PurchaseVoucherDetailDto = {
      ...existing,
      status: 'Approved',
      approvedAtUtc: DEMO_TS,
      settlementStatus: existing.paymentMethod === 'FarmerWallet' ? 'Settled' : 'Pending',
      settlement:
        existing.paymentMethod === 'FarmerWallet'
          ? {
              id: `demo-settlement-${existing.id}`,
              paymentMethod: 'FarmerWallet',
              amount: existing.grandTotalAmount,
              settlementDate: existing.purchaseDate,
              settledAtUtc: DEMO_TS,
            }
          : existing.settlement,
    };
    state.vouchers = state.vouchers.map((v) => (v.id === updated.id ? updated : v));
    return ok(updated, 'Sample demo voucher approved.');
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)\/reject$/)) && method === 'POST') {
    const existing = state.vouchers.find((v) => v.id === m![1]);
    if (!existing) return fail(404, 'Sample demo voucher not found.');
    const updated: PurchaseVoucherDetailDto = {
      ...existing,
      status: 'Rejected',
      rejectionRemarks: toStringValue(body.reason, 'Sample demo rejection reason.'),
    };
    state.vouchers = state.vouchers.map((v) => (v.id === updated.id ? updated : v));
    return ok(updated, 'Sample demo voucher rejected.');
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)\/settlement-proof$/)) && method === 'POST') {
    const info = fileUploadInfo(req.formData, body);
    return ok({
      proofStoragePublicId: `demo-proof-${Date.now()}`,
      proofFileName: info.fileName,
      proofContentType: info.contentType,
      sizeBytes: info.sizeBytes,
    });
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)\/settle$/)) && method === 'POST') {
    const existing = state.vouchers.find((v) => v.id === m![1]);
    if (!existing) return fail(404, 'Sample demo voucher not found.');
    const updated: PurchaseVoucherDetailDto = {
      ...existing,
      settlementStatus: 'Settled',
      settlement: {
        id: `demo-settlement-${existing.id}`,
        paymentMethod: existing.paymentMethod,
        amount: toNumber(body.amount, existing.grandTotalAmount),
        settlementDate: toStringValue(body.settlementDate, sampleDate),
        farmerBankAccountId: toStringValue(body.farmerBankAccountId, '') || null,
        utrReferenceNumber: toStringValue(body.utrReferenceNumber, '') || null,
        proofFileName: toStringValue(body.proofFileName, '') || null,
        settledAtUtc: DEMO_TS,
      },
    };
    state.vouchers = state.vouchers.map((v) => (v.id === updated.id ? updated : v));
    return ok(updated, 'Sample demo voucher settled (not posted).');
  }
  if ((m = path.match(/^\/procurement\/vouchers\/([^/]+)$/))) {
    const existing = state.vouchers.find((v) => v.id === m![1]);
    if (!existing) return fail(404, 'Sample demo voucher not found.');
    if (method === 'GET') return ok(existing);
    if (method === 'DELETE') {
      state.vouchers = state.vouchers.filter((v) => v.id !== m![1]);
      return direct({ success: true, message: 'Sample demo voucher draft discarded.' });
    }
  }

  if ((m = path.match(/^\/farmer-finance\/farmers\/([^/]+)\/balance$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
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
    return ok(balance);
  }
  if ((m = path.match(/^\/farmer-finance\/farmers\/([^/]+)\/ledger$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    return ok(state.farmerLedgers[farmer.id] ?? []);
  }
  if ((m = path.match(/^\/farmer-finance\/farmers\/([^/]+)\/withdrawals$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    return ok(state.farmerWithdrawals[farmer.id] ?? []);
  }
  if ((m = path.match(/^\/farmer-finance\/farmers\/([^/]+)\/bank-accounts$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    return ok(state.farmerBankAccounts[farmer.id] ?? []);
  }
  if (method === 'POST' && path === '/farmer-finance/withdrawals') {
    const farmerId = toStringValue(body.farmerId, state.farmers[0].id);
    const accounts = state.farmerBankAccounts[farmerId] ?? [];
    const account = accounts.find((a) => a.id === toStringValue(body.farmerBankAccountId)) ?? accounts[0];
    const amount = toNumber(body.amount, 0);
    const list = state.farmerWithdrawals[farmerId] ?? [];
    const withdrawal = {
      id: `demo-withdrawal-${farmerId}-${list.length + 1}`,
      requestNumber: `DEMO-WD-${String(list.length + 1).padStart(4, '0')}`,
      farmerId,
      farmerBankAccountId: account?.id ?? 'demo-farmer-bank',
      maskedBankAccount: account?.maskedAccountNumber ?? 'XXXXXXXX0001',
      bankName: account?.bankName ?? 'Demo State Bank (Sample)',
      amount,
      approvalStatus: 'Pending',
      paymentStatus: 'Pending' as const,
      utrReferenceNumber: null,
      requestedAtUtc: DEMO_TS,
      paidAtUtc: null,
      rejectionRemarks: null,
    };
    state.farmerWithdrawals[farmerId] = [withdrawal, ...list];
    const balance = state.farmerBalances[farmerId];
    if (balance) {
      state.farmerBalances[farmerId] = {
        ...balance,
        activeHolds: balance.activeHolds + amount,
        availableBalance: Math.max(0, balance.availableBalance - amount),
      };
    }
    return ok(withdrawal, 'Sample demo withdrawal requested (not posted).');
  }
  if ((m = path.match(/^\/farmer-finance\/withdrawals\/([^/]+)\/(approve|reject|mark-paid)$/)) && method === 'POST') {
    const action = m![2];
    for (const farmerId of Object.keys(state.farmerWithdrawals)) {
      const list = state.farmerWithdrawals[farmerId];
      const idx = list.findIndex((w) => w.id === m![1]);
      if (idx < 0) continue;
      const current = list[idx];
      const updated = {
        ...current,
        approvalStatus: action === 'reject' ? 'Rejected' : 'Approved',
        paymentStatus: action === 'reject' ? ('Rejected' as const) : action === 'mark-paid' ? ('Paid' as const) : current.paymentStatus,
        utrReferenceNumber: action === 'mark-paid' ? toStringValue(body.utrReferenceNumber, 'DEMOUTR0001') : current.utrReferenceNumber,
        paidAtUtc: action === 'mark-paid' ? DEMO_TS : current.paidAtUtc,
        rejectionRemarks: action === 'reject' ? toStringValue(body.rejectionRemarks, toStringValue(body.remarks, 'Sample demo rejection.')) : current.rejectionRemarks,
      };
      state.farmerWithdrawals[farmerId] = list.map((w) => (w.id === updated.id ? updated : w));
      return ok(updated, `Sample demo withdrawal ${action}.`);
    }
    return fail(404, 'Sample demo withdrawal not found.');
  }
  return null;
}
