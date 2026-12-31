import type {
  BuyerListItemDto,
  BuyerPaymentReceiptDto,
  BuyerProfileDto,
  BusinessPartnerSummaryDto,
  PartnerLookupDto,
  SupplierListItemDto,
  SupplierProfileDto,
} from '../../../business-partners/types/businessPartner.types';
import { DEMO_FPC_ID, DEMO_SALES_ORDER_ID, DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';


function allPartnerSummaries(): BusinessPartnerSummaryDto[] {
  const map = new Map<string, BusinessPartnerSummaryDto>();
  for (const b of state.buyers) map.set(b.partner.id, b.partner);
  for (const s of state.suppliers) map.set(s.partner.id, s.partner);
  return [...map.values()];
}

export function findBuyer(id: string): BuyerProfileDto | null {
  return state.buyers.find((b) => b.id === id) ?? null;
}

export function findSupplier(id: string): SupplierProfileDto | null {
  return state.suppliers.find((s) => s.id === id) ?? null;
}

function buyerOrderTotals(buyerId: string): { invoiced: number; paid: number; outstanding: number } {
  const orders = state.salesOrders.filter(
    (o) => o.buyerId === buyerId && o.status !== 'Cancelled' && o.status !== 'Draft'
  );
  const draftOrders = state.salesOrders.filter((o) => o.buyerId === buyerId && o.status === 'Draft');
  const all = orders.length ? orders : draftOrders;
  const invoiced = all.reduce((sum, o) => sum + o.grandTotalAmount, 0);
  const paid = state.buyerPaymentsTotal[buyerId] ?? 0;
  return { invoiced, paid, outstanding: Math.max(0, invoiced - paid) };
}

function buyerLedgerEntries(buyer: BuyerProfileDto) {
  const { invoiced, paid } = buyerOrderTotals(buyer.id);
  const entries = [];
  const order = state.salesOrders.find((o) => o.buyerId === buyer.id);
  if (invoiced > 0) {
    entries.push({
      id: `demo-buyer-ledger-${buyer.id}-1`,
      entryDate: order?.orderDate ?? sampleDate,
      entryType: 'Debit' as const,
      referenceType: 'SalesOrder',
      referenceId: order?.id ?? DEMO_SALES_ORDER_ID,
      referenceNumber: order?.orderNumber ?? 'DEMO-SO-2026-0001',
      description: 'Sample sales order invoice (Demo)',
      debitAmount: invoiced,
      creditAmount: 0,
      runningBalance: invoiced,
    });
  }
  if (paid > 0) {
    entries.push({
      id: `demo-buyer-ledger-${buyer.id}-2`,
      entryDate: sampleDate,
      entryType: 'Credit' as const,
      referenceType: 'BuyerPayment',
      referenceId: `demo-buyer-payment-${buyer.id}`,
      referenceNumber: 'DEMO-PAY-0001',
      description: 'Sample buyer payment received (Demo)',
      debitAmount: 0,
      creditAmount: paid,
      runningBalance: invoiced - paid,
    });
  }
  return entries;
}

function applyPartnerFields(partner: BusinessPartnerSummaryDto, body: Record<string, unknown>): BusinessPartnerSummaryDto {
  const raw = (body.partner && typeof body.partner === 'object' ? body.partner : body) as Record<string, unknown>;
  const mobile = toStringValue(raw.mobileNumber, '');
  return {
    ...partner,
    businessName: toStringValue(raw.businessName, partner.businessName),
    gstin: toStringValue(raw.gstin, partner.gstin),
    pan: toStringValue(raw.pan, partner.pan),
    contactPerson: toStringValue(raw.contactPerson, partner.contactPerson),
    maskedMobileNumber: mobile ? `XXXXXX${mobile.slice(-4)}` : partner.maskedMobileNumber,
    landlineNumber: toStringValue(raw.landlineNumber, partner.landlineNumber ?? '') || null,
    email: toStringValue(raw.email, partner.email),
    address: toStringValue(raw.address, partner.address),
    stateCode: raw.stateCode !== undefined ? toNumber(raw.stateCode, partner.stateCode) : partner.stateCode,
    districtCode: raw.districtCode !== undefined ? toNumber(raw.districtCode, partner.districtCode) : partner.districtCode,
    state: toStringValue(raw.state, partner.state),
    district: toStringValue(raw.district, partner.district),
    pinCode: toStringValue(raw.pinCode, partner.pinCode),
    status: toStringValue(raw.status, partner.status) === 'Inactive' ? 'Inactive' : 'Active',
    lastModifiedAtUtc: DEMO_TS,
  };
}

function buildNewPartner(body: Record<string, unknown>, roles: Array<'BUYER' | 'SUPPLIER'>): BusinessPartnerSummaryDto {
  const raw = (body.partner && typeof body.partner === 'object' ? body.partner : body) as Record<string, unknown>;
  const count = allPartnerSummaries().length;
  const id = `demo-partner-new-${count + 1}`;
  const mobile = toStringValue(raw.mobileNumber, '0000000000');
  const bank = (body.bankAccount && typeof body.bankAccount === 'object' ? body.bankAccount : null) as Record<string, unknown> | null;
  const accountNumber = toStringValue(bank?.accountNumber, '000000000000');
  const bankAccounts = bank
    ? [
        {
          id: `demo-bank-${id}`,
          businessPartnerId: id,
          accountHolderName: toStringValue(bank.accountHolderName, toStringValue(raw.businessName, 'Sample Business (Demo)')),
          bankName: toStringValue(bank.bankName, 'Demo State Bank (Sample)'),
          ifscCode: toStringValue(bank.ifscCode, 'DEMO0000001'),
          branchName: toStringValue(bank.branchName, 'Sample Branch'),
          accountType: toStringValue(bank.accountType, 'Current'),
          maskedAccountNumber: `XXXXXXXX${accountNumber.slice(-4)}`,
          accountNumberLastFour: accountNumber.slice(-4),
          isPrimary: true,
          createdAtUtc: DEMO_TS,
        },
      ]
    : [];
  const summary: BusinessPartnerSummaryDto = {
    id,
    fpcId: DEMO_FPC_ID,
    partnerCode: `DEMO-PTR-${String(2000 + count).slice(-4)}`,
    businessName: toStringValue(raw.businessName, 'Sample Business (Demo)'),
    gstin: toStringValue(raw.gstin, '21DEMOZ0001A1Z0'),
    pan: toStringValue(raw.pan, 'DEMOZ0001A'),
    contactPerson: toStringValue(raw.contactPerson, 'Sample Contact'),
    maskedMobileNumber: `XXXXXX${mobile.slice(-4)}`,
    landlineNumber: toStringValue(raw.landlineNumber, '') || null,
    email: toStringValue(raw.email, 'partner.demo@example.invalid'),
    address: toStringValue(raw.address, 'Plot 00, Sample Market Yard'),
    stateCode: toNumber(raw.stateCode, 21),
    districtCode: toNumber(raw.districtCode, 2101),
    state: toStringValue(raw.state, 'Odisha'),
    district: toStringValue(raw.district, 'Sample District'),
    pinCode: toStringValue(raw.pinCode, '750001'),
    status: toStringValue(raw.status, 'Active') === 'Inactive' ? 'Inactive' : 'Active',
    roles,
    bankAccounts,
    documents: [],
    createdAtUtc: DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
  };
  state.partnerBanks = [...state.partnerBanks, ...bankAccounts];
  return summary;
}

export function handlePartners(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/business-partners/lookup') {
    const search = queryText(query, 'search');
    const list: PartnerLookupDto[] = allPartnerSummaries()
      .filter((p) =>
        !search || [p.businessName, p.partnerCode, p.gstin, p.pan, p.contactPerson].some((v) => includesText(v, search))
      )
      .map((p) => ({
        businessPartnerId: p.id,
        partnerCode: p.partnerCode,
        businessName: p.businessName,
        gstin: p.gstin,
        pan: p.pan,
        contactPerson: p.contactPerson,
        maskedMobileNumber: p.maskedMobileNumber,
        email: p.email,
        address: p.address,
        stateCode: p.stateCode,
        districtCode: p.districtCode,
        state: p.state,
        district: p.district,
        pinCode: p.pinCode,
        maskedPrimaryBankAccount: p.bankAccounts[0]?.maskedAccountNumber ?? null,
        roles: p.roles,
      }));
    return ok(list);
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/reveal-mobile$/)) && method === 'POST') {
    return ok({ businessPartnerId: m![1], mobileNumber: '0000000000' });
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/bank-accounts\/([^/]+)\/reveal$/)) && method === 'POST') {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    const bank = partner?.bankAccounts.find((b) => b.id === m![2]);
    if (!bank) return fail(404, 'Sample demo bank account not found.');
    return ok({
      bankAccountId: bank.id,
      businessPartnerId: partner?.id ?? m![1],
      accountHolderName: bank.accountHolderName,
      bankName: bank.bankName,
      ifscCode: bank.ifscCode,
      accountNumber: `00000000${bank.accountNumberLastFour}`,
      maskedAccountNumber: bank.maskedAccountNumber,
    });
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/bank-accounts\/([^/]+)\/primary$/)) && method === 'PATCH') {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    if (!partner) return fail(404, 'Sample demo business partner not found.');
    partner.bankAccounts = partner.bankAccounts.map((b) => ({ ...b, isPrimary: b.id === m![2] }));
    return ok(partner);
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/bank-accounts$/))) {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    if (!partner) return fail(404, 'Sample demo business partner not found.');
    if (method === 'GET') return ok(partner.bankAccounts);
    if (method === 'POST') {
      const accountNumber = toStringValue(body.accountNumber, '000000000000');
      const bank = {
        id: `demo-bank-${partner.id}-${partner.bankAccounts.length + 1}`,
        businessPartnerId: partner.id,
        accountHolderName: toStringValue(body.accountHolderName, partner.businessName),
        bankName: toStringValue(body.bankName, 'Demo State Bank (Sample)'),
        ifscCode: toStringValue(body.ifscCode, 'DEMO0000001'),
        branchName: toStringValue(body.branchName, 'Sample Branch'),
        accountType: toStringValue(body.accountType, 'Current'),
        maskedAccountNumber: `XXXXXXXX${accountNumber.slice(-4)}`,
        accountNumberLastFour: accountNumber.slice(-4),
        isPrimary: partner.bankAccounts.length === 0,
        createdAtUtc: DEMO_TS,
      };
      partner.bankAccounts = [...partner.bankAccounts, bank];
      state.partnerBanks = [...state.partnerBanks, bank];
      return ok(bank);
    }
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/bank-accounts\/([^/]+)$/)) && method === 'DELETE') {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    if (!partner) return fail(404, 'Sample demo business partner not found.');
    partner.bankAccounts = partner.bankAccounts.filter((b) => b.id !== m![2]);
    return direct({ success: true, message: 'Sample demo bank account removed.' });
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/documents$/)) && method === 'GET') {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    return ok(partner?.documents ?? []);
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)\/documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo partner document (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/business-partners\/([^/]+)$/)) && method === 'GET') {
    const partner = allPartnerSummaries().find((p) => p.id === m![1]);
    return partner ? ok(partner) : fail(404, 'Sample demo business partner not found.');
  }

  if (method === 'GET' && path === '/buyers/lookup') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const buyerType = queryText(query, 'buyerType');
    let items = state.buyers.slice();
    if (status && status !== 'All') items = items.filter((b) => b.status === status);
    if (buyerType && buyerType !== 'All') items = items.filter((b) => b.buyerType === buyerType);
    if (search) {
      items = items.filter((b) =>
        [b.partner.businessName, b.buyerCode, b.partner.gstin, b.partner.contactPerson].some((v) =>
          includesText(v, search)
        )
      );
    }
    const mapped = items.map((b) => ({
      id: b.id,
      buyerCode: b.buyerCode,
      businessName: b.partner.businessName,
      buyerType: b.buyerType,
      district: b.partner.district,
      state: b.partner.state,
      status: b.status,
    }));
    return ok(pageResult(mapped, query, 20));
  }
  if (method === 'GET' && path === '/buyers') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const buyerType = queryText(query, 'buyerType');
    let items: BuyerListItemDto[] = state.buyers.map((b) => ({
      id: b.id,
      businessPartnerId: b.businessPartnerId,
      fpcId: b.fpcId,
      buyerCode: b.buyerCode,
      partnerCode: b.partner.partnerCode,
      businessName: b.partner.businessName,
      buyerType: b.buyerType,
      gstin: b.partner.gstin,
      contactPerson: b.partner.contactPerson,
      maskedMobileNumber: b.partner.maskedMobileNumber,
      state: b.partner.state,
      district: b.partner.district,
      paymentTermsDays: b.paymentTermsDays,
      creditLimit: b.creditLimit,
      maskedBankAccount: b.partner.bankAccounts[0]?.maskedAccountNumber ?? '—',
      status: b.status,
      partnerRoles: b.partner.roles,
      createdAtUtc: b.createdAtUtc,
    }));
    if (search) {
      items = items.filter((b) =>
        [b.businessName, b.buyerCode, b.partnerCode, b.gstin, b.contactPerson].some((v) => includesText(v, search))
      );
    }
    if (status && status !== 'All') items = items.filter((b) => b.status === status);
    if (buyerType && buyerType !== 'All') items = items.filter((b) => b.buyerType === buyerType);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/buyers') {
    const count = state.buyers.length;
    let partner = body.existingBusinessPartnerId
      ? allPartnerSummaries().find((p) => p.id === toStringValue(body.existingBusinessPartnerId))
      : undefined;
    if (!partner) {
      partner = buildNewPartner(body, ['BUYER']);
    } else if (!partner.roles.includes('BUYER')) {
      partner = { ...partner, roles: [...partner.roles, 'BUYER'] };
    }
    const profile: BuyerProfileDto = {
      id: `demo-buyer-${count + 1}`,
      businessPartnerId: partner.id,
      fpcId: DEMO_FPC_ID,
      buyerCode: `DEMO-BUY-${String(count + 1).padStart(4, '0')}`,
      buyerType: (toStringValue(body.buyerType, 'Wholesaler') as BuyerProfileDto['buyerType']),
      creditLimit: toNumber(body.creditLimit, 100000),
      paymentTermsDays: toNumber(body.paymentTermsDays, 30),
      status: toStringValue(body.status, 'Active') === 'Inactive' ? 'Inactive' : 'Active',
      partner,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    };
    state.buyers = [profile, ...state.buyers];
    return ok(profile, 'Sample demo buyer created in memory.');
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/overview$/)) && method === 'GET') {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    const totals = buyerOrderTotals(buyer.id);
    const order = state.salesOrders.find((o) => o.buyerId === buyer.id) ?? null;
    return ok({
      buyerId: buyer.id,
      openBalance: totals.outstanding,
      overdueAmount: 0,
      notYetDueAmount: totals.outstanding,
      creditLimit: buyer.creditLimit,
      creditUtilizationPercent: buyer.creditLimit ? Math.round((totals.outstanding / buyer.creditLimit) * 100) : 0,
      paymentTermsDays: buyer.paymentTermsDays,
      totalInvoiced: totals.invoiced,
      totalPaid: totals.paid,
      openInvoicesCount: totals.outstanding > 0 ? 1 : 0,
      overdueInvoicesCount: 0,
      lastPaymentDate: totals.paid > 0 ? sampleDate : null,
      lastPaymentAmount: totals.paid > 0 ? totals.paid : null,
      recentSale: order
        ? {
            salesOrderId: order.id,
            orderNumber: order.orderNumber,
            orderDate: order.orderDate,
            dueDate: order.dueDate,
            status: order.status,
            grandTotalAmount: order.grandTotalAmount,
            receivedAmount: totals.paid,
            outstandingAmount: totals.outstanding,
            isOverdue: false,
          }
        : null,
      recentActivity: buyerLedgerEntries(buyer).slice().reverse(),
    });
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/ledger$/)) && method === 'GET') {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    const entries = buyerLedgerEntries(buyer);
    const totalDebit = entries.reduce((sum, e) => sum + e.debitAmount, 0);
    const totalCredit = entries.reduce((sum, e) => sum + e.creditAmount, 0);
    return ok({
      buyerId: buyer.id,
      fromDate: queryText(query, 'fromDate') || null,
      toDate: queryText(query, 'toDate') || null,
      openingBalance: 0,
      closingBalance: totalDebit - totalCredit,
      totalDebit,
      totalCredit,
      entries,
    });
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/outstanding-dues$/)) && method === 'GET') {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    const totals = buyerOrderTotals(buyer.id);
    const order = state.salesOrders.find((o) => o.buyerId === buyer.id);
    const items = order && totals.outstanding > 0
      ? [
          {
            salesOrderId: order.id,
            orderNumber: order.orderNumber,
            orderDate: order.orderDate,
            dueDate: order.dueDate,
            status: order.status,
            grandTotalAmount: order.grandTotalAmount,
            receivedAmount: totals.paid,
            outstandingAmount: totals.outstanding,
            daysOverdue: 0,
            duesStatus: 'NotYetDue',
          },
        ]
      : [];
    return ok({
      buyerId: buyer.id,
      asOfDate: sampleDate,
      totalOutstanding: totals.outstanding,
      totalOverdue: 0,
      totalNotYetDue: totals.outstanding,
      openInvoicesCount: items.length,
      overdueInvoicesCount: 0,
      items,
    });
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/payments$/)) && method === 'GET') {
    return ok(state.buyerReceipts[m![1]] ?? []);
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/payments$/)) && method === 'POST') {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    const totals = buyerOrderTotals(buyer.id);
    const amount = toNumber(body.amount, totals.outstanding);
    const newPaid = Math.min(totals.invoiced, totals.paid + amount);
    state.buyerPaymentsTotal[buyer.id] = newPaid;
    const order = state.salesOrders.find((o) => o.buyerId === buyer.id);
    const receipt: BuyerPaymentReceiptDto = {
      paymentId: `demo-buyer-payment-${buyer.id}-${(state.buyerReceipts[buyer.id]?.length ?? 0) + 1}`,
      buyerId: buyer.id,
      paymentNumber: `DEMO-PAY-${String((state.buyerReceipts[buyer.id]?.length ?? 0) + 1).padStart(4, '0')}`,
      paymentDate: toStringValue(body.paymentDate, sampleDate),
      amount,
      paymentMethod: (toStringValue(body.paymentMethod, 'Cash') as BuyerPaymentReceiptDto['paymentMethod']),
      referenceNumber: toStringValue(body.referenceNumber, '') || null,
      notes: toStringValue(body.notes, '') || null,
      openBalanceAfter: Math.max(0, totals.invoiced - newPaid),
      createdAtUtc: DEMO_TS,
      allocations: order
        ? [
            {
              salesOrderId: order.id,
              orderNumber: order.orderNumber,
              dueDate: order.dueDate,
              allocatedAmount: amount,
              outstandingAfter: Math.max(0, totals.outstanding - amount),
            },
          ]
        : [],
    };
    state.buyerReceipts[buyer.id] = [receipt, ...(state.buyerReceipts[buyer.id] ?? [])];
    return ok(receipt, 'Sample demo buyer payment recorded (not posted).');
  }
  if ((m = path.match(/^\/buyers\/([^/]+)\/status$/)) && (method === 'PATCH' || method === 'PUT')) {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    const status = toStringValue(body.status, buyer.status) === 'Inactive' ? 'Inactive' : 'Active';
    const updated: BuyerProfileDto = { ...buyer, status, partner: { ...buyer.partner, status }, lastModifiedAtUtc: DEMO_TS };
    state.buyers = state.buyers.map((b) => (b.id === updated.id ? updated : b));
    return ok(updated);
  }
  if ((m = path.match(/^\/buyers\/([^/]+)$/))) {
    const buyer = findBuyer(m![1]);
    if (!buyer) return fail(404, 'Sample demo buyer not found.');
    if (method === 'GET') return ok(buyer);
    if (method === 'PUT' || method === 'PATCH') {
      const updated: BuyerProfileDto = {
        ...buyer,
        buyerType: toStringValue(body.buyerType, buyer.buyerType) as BuyerProfileDto['buyerType'],
        creditLimit: toNumber(body.creditLimit, buyer.creditLimit),
        paymentTermsDays: toNumber(body.paymentTermsDays, buyer.paymentTermsDays),
        status: toStringValue(body.status, buyer.status) === 'Inactive' ? 'Inactive' : 'Active',
        partner: applyPartnerFields(buyer.partner, body),
        lastModifiedAtUtc: DEMO_TS,
      };
      state.buyers = state.buyers.map((b) => (b.id === updated.id ? updated : b));
      return ok(updated, 'Sample demo buyer updated.');
    }
    if (method === 'DELETE') {
      state.buyers = state.buyers.filter((b) => b.id !== m![1]);
      return direct({ success: true, message: 'Sample demo buyer removed.' });
    }
  }

  if (method === 'GET' && path === '/suppliers/lookup') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const category = queryText(query, 'supplierCategory');
    let items = state.suppliers.slice();
    if (status && status !== 'All') items = items.filter((s) => s.status === status);
    if (category && category !== 'All') items = items.filter((s) => s.supplierCategory === category);
    if (search) {
      items = items.filter((s) =>
        [s.partner.businessName, s.supplierCode, s.partner.gstin, s.partner.contactPerson].some((v) =>
          includesText(v, search)
        )
      );
    }
    const mapped = items.map((s) => ({
      id: s.id,
      supplierCode: s.supplierCode,
      businessName: s.partner.businessName,
      supplierCategory: s.supplierCategory,
      district: s.partner.district,
      state: s.partner.state,
      status: s.status,
    }));
    return ok(pageResult(mapped, query, 20));
  }
  if (method === 'GET' && path === '/suppliers') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const category = queryText(query, 'supplierCategory');
    let items: SupplierListItemDto[] = state.suppliers.map((s) => ({
      id: s.id,
      businessPartnerId: s.businessPartnerId,
      fpcId: s.fpcId,
      supplierCode: s.supplierCode,
      partnerCode: s.partner.partnerCode,
      businessName: s.partner.businessName,
      supplierCategory: s.supplierCategory,
      gstin: s.partner.gstin,
      contactPerson: s.partner.contactPerson,
      maskedMobileNumber: s.partner.maskedMobileNumber,
      state: s.partner.state,
      district: s.partner.district,
      paymentTermsDays: s.paymentTermsDays,
      maskedBankAccount: s.partner.bankAccounts[0]?.maskedAccountNumber ?? '—',
      status: s.status,
      partnerRoles: s.partner.roles,
      createdAtUtc: s.createdAtUtc,
    }));
    if (search) {
      items = items.filter((s) =>
        [s.businessName, s.supplierCode, s.partnerCode, s.gstin, s.contactPerson].some((v) => includesText(v, search))
      );
    }
    if (status && status !== 'All') items = items.filter((s) => s.status === status);
    if (category && category !== 'All') items = items.filter((s) => s.supplierCategory === category);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/suppliers') {
    const count = state.suppliers.length;
    let partner = body.existingBusinessPartnerId
      ? allPartnerSummaries().find((p) => p.id === toStringValue(body.existingBusinessPartnerId))
      : undefined;
    if (!partner) partner = buildNewPartner(body, ['SUPPLIER']);
    else if (!partner.roles.includes('SUPPLIER')) partner = { ...partner, roles: [...partner.roles, 'SUPPLIER'] };
    const profile: SupplierProfileDto = {
      id: `demo-supplier-${count + 1}`,
      businessPartnerId: partner.id,
      fpcId: DEMO_FPC_ID,
      supplierCode: `DEMO-SUP-${String(count + 1).padStart(4, '0')}`,
      supplierCategory: (toStringValue(body.supplierCategory, 'Other') as SupplierProfileDto['supplierCategory']),
      paymentTermsDays: toNumber(body.paymentTermsDays, 15),
      status: toStringValue(body.status, 'Active') === 'Inactive' ? 'Inactive' : 'Active',
      partner,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    };
    state.suppliers = [profile, ...state.suppliers];
    return ok(profile, 'Sample demo supplier created in memory.');
  }
  if ((m = path.match(/^\/suppliers\/([^/]+)\/overview$/)) && method === 'GET') {
    const supplier = findSupplier(m![1]);
    if (!supplier) return fail(404, 'Sample demo supplier not found.');
    const orders = state.purchaseOrders.filter((p) => p.supplier.id === supplier.id);
    const totalPurchases = orders.reduce((sum, p) => sum + p.grandTotalAmount, 0);
    const latest = orders[0] ?? null;
    const connected = state.inputProducts
      .filter((p) => p.supplierLinks.some((l) => l.supplierId === supplier.id))
      .map((p) => p.name);
    const primaryBank = supplier.partner.bankAccounts.find((b) => b.isPrimary) ?? supplier.partner.bankAccounts[0];
    return ok({
      supplierId: supplier.id,
      supplierCode: supplier.supplierCode,
      supplierCategory: supplier.supplierCategory,
      paymentTermsDays: supplier.paymentTermsDays,
      status: supplier.status,
      openPayable: orders.reduce((sum, p) => sum + p.grandTotalAmount, 0),
      totalPurchases,
      totalOrdersCount: orders.length,
      totalItemsReceived: orders.reduce(
        (sum, p) => sum + p.lines.reduce((ls, l) => ls + l.receivedQuantity, 0),
        0
      ),
      lastPurchaseDate: latest?.orderDate ?? null,
      lastPurchaseItemCount: latest?.lines.length ?? 0,
      latestPurchase: latest
        ? {
            purchaseOrderId: latest.id,
            poNumber: latest.poNumber,
            orderDate: latest.orderDate,
            itemCount: latest.lines.length,
            grandTotalAmount: latest.grandTotalAmount,
            status: latest.status,
          }
        : null,
      connectedProducts: connected,
      primaryBankAccountId: primaryBank?.id ?? null,
      primaryBankAccountLastFour: primaryBank?.accountNumberLastFour ?? null,
      primaryBankName: primaryBank?.bankName ?? null,
      hasContactValidationWarning: false,
      contactValidationWarningMessage: null,
    });
  }
  if ((m = path.match(/^\/suppliers\/([^/]+)\/status$/)) && (method === 'PATCH' || method === 'PUT')) {
    const supplier = findSupplier(m![1]);
    if (!supplier) return fail(404, 'Sample demo supplier not found.');
    const status = toStringValue(body.status, supplier.status) === 'Inactive' ? 'Inactive' : 'Active';
    const updated: SupplierProfileDto = { ...supplier, status, partner: { ...supplier.partner, status }, lastModifiedAtUtc: DEMO_TS };
    state.suppliers = state.suppliers.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated);
  }
  if ((m = path.match(/^\/suppliers\/([^/]+)$/))) {
    const supplier = findSupplier(m![1]);
    if (!supplier) return fail(404, 'Sample demo supplier not found.');
    if (method === 'GET') return ok(supplier);
    if (method === 'PUT' || method === 'PATCH') {
      const updated: SupplierProfileDto = {
        ...supplier,
        supplierCategory: toStringValue(body.supplierCategory, supplier.supplierCategory) as SupplierProfileDto['supplierCategory'],
        paymentTermsDays: toNumber(body.paymentTermsDays, supplier.paymentTermsDays),
        status: toStringValue(body.status, supplier.status) === 'Inactive' ? 'Inactive' : 'Active',
        partner: applyPartnerFields(supplier.partner, body),
        lastModifiedAtUtc: DEMO_TS,
      };
      state.suppliers = state.suppliers.map((s) => (s.id === updated.id ? updated : s));
      return ok(updated, 'Sample demo supplier updated.');
    }
    if (method === 'DELETE') {
      state.suppliers = state.suppliers.filter((s) => s.id !== m![1]);
      return direct({ success: true, message: 'Sample demo supplier removed.' });
    }
  }
  return null;
}
