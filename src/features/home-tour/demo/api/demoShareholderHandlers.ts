import type { ShareholderDetailDto } from '../../../shareholders/api/shareholdersApi';
import { DEMO_FPC_ID, DEMO_TS, toShareholderSummary } from '../demoFixtures';
import { findFarmer } from './demoFarmerHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toNumber, toStringValue } from './demoRequest';

function findShareholder(id: string): ShareholderDetailDto | null {
  return state.shareholders.find((s) => s.id === id) ?? null;
}

function defaultNominee(raw: Record<string, unknown>, index: number): ShareholderDetailDto['nominees'][number] {
  const mobile = toStringValue(raw.mobileNumber, '0000000000');
  const aadhaar = toStringValue(raw.aadhaarNumber, '');
  return {
    id: toStringValue(raw.id, `demo-nominee-${Date.now()}-${index}`),
    fullName: toStringValue(raw.fullName, `Sample Nominee ${index + 1}`),
    relationship: toStringValue(raw.relationship, 'Spouse'),
    maskedMobileNumber: `XXXXXX${mobile.slice(-4)}`,
    dateOfBirth: toStringValue(raw.dateOfBirth, '') || null,
    gender: toStringValue(raw.gender, '') || null,
    occupation: toStringValue(raw.occupation, '') || null,
    maskedAadhaar: aadhaar ? `XXXXXXXX${aadhaar.slice(-4)}` : 'XXXXXXXX0000',
    aadhaarLastFour: aadhaar ? aadhaar.slice(-4) : '0000',
    isPrimary: raw.isPrimary !== undefined ? Boolean(raw.isPrimary) : index === 0,
  };
}

function applyShareholderFields(target: ShareholderDetailDto, body: Record<string, unknown>): ShareholderDetailDto {
  const face = state.sharePolicy.faceValuePerShare;
  const shares = body.sharesCount !== undefined || body.totalShares !== undefined
    ? toNumber(body.totalShares ?? body.sharesCount, target.totalShares)
    : target.totalShares;
  const mobile = toStringValue(body.mobileNumber, target.mobileNumber);
  const aadhaar = toStringValue(body.aadhaarNumber, '');
  const aadhaarLastFour = toStringValue(body.aadhaarLastFour, aadhaar ? aadhaar.slice(-4) : target.aadhaarLastFour);
  const nominees = Array.isArray(body.nominees)
    ? (body.nominees as Array<Record<string, unknown>>).map((n, i) => defaultNominee(n, i))
    : target.nominees;
  return {
    ...target,
    personId: toStringValue(body.personId, target.personId ?? '') || target.personId,
    farmerId: toStringValue(body.farmerId, target.farmerId ?? '') || null,
    farmerCode: toStringValue(body.farmerCode, target.farmerCode ?? '') || null,
    shareholderCode: toStringValue(body.shareholderCode, target.shareholderCode) || target.shareholderCode,
    fullName: toStringValue(body.fullName, target.fullName) || target.fullName,
    fatherOrSpouseName: toStringValue(body.fatherOrSpouseName, target.fatherOrSpouseName) || target.fatherOrSpouseName,
    mobileNumber: mobile,
    maskedMobileNumber: mobile ? `XXXXXX${mobile.slice(-4)}` : target.maskedMobileNumber,
    maskedAadhaar: aadhaar ? `XXXXXXXX${aadhaarLastFour}` : target.maskedAadhaar,
    aadhaarLastFour,
    socialCategory: toStringValue(body.socialCategory, target.socialCategory) || target.socialCategory,
    dateOfBirth: toStringValue(body.dateOfBirth, target.dateOfBirth) || target.dateOfBirth,
    gender: toStringValue(body.gender, target.gender) || target.gender,
    occupation: toStringValue(body.occupation, target.occupation) || target.occupation,
    state: toStringValue(body.state, target.state) || target.state,
    district: toStringValue(body.district, target.district) || target.district,
    stateCode: body.stateCode !== undefined ? toNumber(body.stateCode, target.stateCode) : target.stateCode,
    districtCode: body.districtCode !== undefined ? toNumber(body.districtCode, target.districtCode) : target.districtCode,
    villageCode: body.villageCode !== undefined ? toNumber(body.villageCode, target.villageCode) : target.villageCode,
    blockName: toStringValue(body.blockName, target.blockName) || target.blockName,
    gramPanchayat: toStringValue(body.gramPanchayat, target.gramPanchayat) || target.gramPanchayat,
    village: toStringValue(body.village, target.village) || target.village,
    pinCode: toStringValue(body.pinCode, target.pinCode) || target.pinCode,
    postalAddress: toStringValue(body.postalAddress, target.postalAddress) || target.postalAddress,
    selectedBankAccountId: toStringValue(body.selectedBankAccountId, target.selectedBankAccountId ?? '') || null,
    maskedBankAccountNumber: toStringValue(body.maskedBankAccountNumber, target.maskedBankAccountNumber) || target.maskedBankAccountNumber,
    bankName: toStringValue(body.bankName, target.bankName) || target.bankName,
    bankIfsc: toStringValue(body.bankIfsc, target.bankIfsc) || target.bankIfsc,
    totalShares: shares,
    totalShareCapital: shares * face,
    configuredFaceValuePerShare: face,
    configuredMaxSharesPerShareholder: state.sharePolicy.maxSharesPerShareholder,
    nominees,
  };
}

function makeSubscriptionPayment(
  shareholderId: string,
  subscriptionId: string,
  sequence: number,
  shares: number,
  paymentMode: 'UPI' | 'CASH',
  upiReference: string | null,
  verified: boolean,
  face: number
) {
  const amount = shares * face;
  return {
    id: `demo-sh-pay-${shareholderId}-${sequence}`,
    fpcId: DEMO_FPC_ID,
    shareholderId,
    subscriptionId,
    paymentSequence: sequence,
    paymentMode,
    amount,
    upiTransactionRef: paymentMode === 'UPI' ? upiReference ?? `DEMO-UPI-${sequence}` : null,
    cashReceiptNo: paymentMode === 'CASH' ? `DEMO-CASH-${sequence}` : null,
    cashCollectedAtUtc: paymentMode === 'CASH' ? DEMO_TS : null,
    collectedByUserId: 'demo-user-1',
    verificationStatus: verified ? 'Verified' : 'PendingVerification',
    verifiedByUserId: verified ? 'demo-user-1' : null,
    verifiedAtUtc: verified ? DEMO_TS : null,
    verificationRemarks: null,
    subscriptionPaidAmount: amount,
    subscriptionTotalAmount: amount,
    subscriptionStatus: verified ? 'Allotted' : 'PaymentPending',
    shareholderIsActive: true,
  };
}

export function handleShareholders(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/shareholders/reconciliation') {
    const approved = state.shareholders.filter((s) => s.status === 'Approved');
    const totalShares = approved.reduce((sum, s) => sum + s.totalShares, 0);
    const totalCapital = approved.reduce((sum, s) => sum + s.totalShareCapital, 0);
    return ok({
      fpcId: queryText(query, 'fpcId') || DEMO_FPC_ID,
      totalShareholders: state.shareholders.length,
      approvedShareholders: approved.length,
      pendingVerificationShareholders: state.shareholders.filter((s) => s.status === 'PendingVerification').length,
      totalSharesAllotted: totalShares,
      totalShareCapital: totalCapital,
      faceValuePerShare: state.sharePolicy.faceValuePerShare,
      maxSharesPerShareholder: state.sharePolicy.maxSharesPerShareholder,
    });
  }
  if (method === 'GET' && path === '/shareholders') {
    const search = queryText(query, 'search');
    const statusFilter = queryText(query, 'status');
    const paymentFilter = queryText(query, 'paymentVerificationStatus');
    const village = queryText(query, 'village');
    let items = state.shareholders.map(toShareholderSummary);
    if (search) {
      items = items.filter((s) =>
        [s.fullName, s.shareholderCode, s.village, s.maskedMobileNumber].some((v) => includesText(v, search))
      );
    }
    if (statusFilter && statusFilter !== 'All') items = items.filter((s) => s.status.toLowerCase() === statusFilter.toLowerCase());
    if (paymentFilter && paymentFilter !== 'All') {
      items = items.filter((s) => s.latestPaymentVerificationStatus.toLowerCase() === paymentFilter.toLowerCase());
    }
    if (village && village !== 'All') items = items.filter((s) => s.village === village);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/shareholders/drafts') {
    const count = state.shareholders.length;
    const base = state.shareholders[0];
    const created: ShareholderDetailDto = applyShareholderFields(
      {
        ...base,
        id: `demo-shareholder-${count + 1}`,
        personId: `demo-person-sh${count + 1}`,
        farmerId: null,
        farmerCode: null,
        shareholderCode: `DEMO-SH-${String(count + 1).padStart(4, '0')}`,
        fullName: 'Sample New Shareholder',
        status: 'Draft',
        isActive: false,
        totalShares: 0,
        totalShareCapital: 0,
        submittedAtUtc: null,
        approvedAtUtc: null,
        approvedByUserId: null,
        consentAccepted: false,
        consentCapturedAtUtc: null,
        nominees: [],
        subscriptions: [],
      },
      body
    );
    state.shareholders = [created, ...state.shareholders];
    return ok(created, 'Sample demo shareholder draft saved in memory.');
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/draft$/)) && (method === 'PUT' || method === 'POST')) {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const updated = applyShareholderFields(existing, body);
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated);
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/submit$/)) && method === 'POST') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const face = state.sharePolicy.faceValuePerShare;
    const shares = toNumber(body.sharesCount, existing.totalShares);
    const paymentMode = toStringValue(body.paymentMode, 'UPI') === 'CASH' ? 'CASH' : 'UPI';
    const upiRef = toStringValue(body.upiTransactionRef, '') || null;
    const verified = Boolean(body.verifyPaymentConfirmed) || (paymentMode === 'CASH' && Boolean(body.cashPhysicalReceiptConfirmed));
    const subscriptionId = `demo-sh-sub-${existing.id}-${existing.subscriptions.length + 1}`;
    const payment = makeSubscriptionPayment(
      existing.id,
      subscriptionId,
      existing.subscriptions.length + 1,
      shares,
      paymentMode,
      upiRef,
      verified,
      face
    );
    const subscription = {
      id: subscriptionId,
      subscriptionSequence: existing.subscriptions.length + 1,
      subscriptionType: existing.subscriptions.length === 0 ? 'Initial' : 'Additional',
      sharesCount: shares,
      appliedMaxShareLimit: state.sharePolicy.maxSharesPerShareholder,
      appliedFaceValuePerShare: face,
      totalSubscriptionAmount: shares * face,
      paidAmount: verified ? shares * face : 0,
      status: verified ? 'Allotted' : 'PaymentPending',
      isLocked: verified,
      allottedAtUtc: verified ? DEMO_TS : null,
      payments: [payment],
    };
    const updated: ShareholderDetailDto = {
      ...existing,
      totalShares: shares,
      totalShareCapital: shares * face,
      configuredFaceValuePerShare: face,
      configuredMaxSharesPerShareholder: state.sharePolicy.maxSharesPerShareholder,
      status: verified ? 'Approved' : 'PendingVerification',
      isActive: true,
      submittedAtUtc: DEMO_TS,
      approvedAtUtc: verified ? DEMO_TS : null,
      approvedByUserId: verified ? 'demo-user-1' : null,
      consentAccepted: true,
      consentCapturedAtUtc: existing.consentCapturedAtUtc ?? DEMO_TS,
      subscriptions: [...existing.subscriptions, subscription],
    };
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    state.fpc = { ...state.fpc, shareholdersCount: state.shareholders.filter((s) => s.isActive).length };
    return ok(updated, 'Sample demo shareholder submitted (not posted).');
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/subscriptions\/([^/]+)\/payments$/)) && method === 'POST') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const sub = existing.subscriptions.find((s) => s.id === m![2]);
    if (!sub) return fail(404, 'Sample demo subscription not found.');
    const face = state.sharePolicy.faceValuePerShare;
    const amount = toNumber(body.amount, sub.totalSubscriptionAmount - sub.paidAmount);
    const mode = toStringValue(body.paymentMode, 'UPI') === 'CASH' ? 'CASH' : 'UPI';
    const payment = makeSubscriptionPayment(
      existing.id,
      sub.id,
      sub.payments.length + 1,
      Math.round(amount / Math.max(1, face)),
      mode,
      toStringValue(body.upiTransactionRef, '') || null,
      Boolean(body.verifyPaymentConfirmed),
      face
    );
    payment.amount = amount;
    payment.subscriptionPaidAmount = sub.paidAmount + amount;
    const updatedSub = {
      ...sub,
      paidAmount: sub.paidAmount + amount,
      status: sub.paidAmount + amount >= sub.totalSubscriptionAmount ? ('Allotted' as const) : sub.status,
      isLocked: sub.paidAmount + amount >= sub.totalSubscriptionAmount,
      allottedAtUtc: sub.paidAmount + amount >= sub.totalSubscriptionAmount ? DEMO_TS : sub.allottedAtUtc,
      payments: [...sub.payments, payment],
    };
    const updated = { ...existing, subscriptions: existing.subscriptions.map((s) => (s.id === sub.id ? updatedSub : s)) };
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated);
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/subscriptions\/([^/]+)\/verify-payment$/)) && method === 'POST') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const approve = body.approve !== undefined ? Boolean(body.approve) : true;
    const subs = existing.subscriptions.map((sub) => {
      if (sub.id !== m![2]) return sub;
      return {
        ...sub,
        status: approve ? 'Allotted' : 'PaymentRejected',
        isLocked: approve,
        allottedAtUtc: approve ? DEMO_TS : sub.allottedAtUtc,
        payments: sub.payments.map((p, i) =>
          i === sub.payments.length - 1
            ? {
                ...p,
                verificationStatus: approve ? 'Verified' : 'Rejected',
                verifiedByUserId: approve ? 'demo-user-1' : null,
                verifiedAtUtc: approve ? DEMO_TS : null,
                verificationRemarks: toStringValue(body.remarks, '') || null,
                subscriptionStatus: approve ? 'Allotted' : 'PaymentRejected',
                subscriptionPaidAmount: approve ? p.amount : 0,
              }
            : p
        ),
      };
    });
    const updated: ShareholderDetailDto = {
      ...existing,
      subscriptions: subs,
      status: approve ? 'Approved' : existing.status,
      approvedAtUtc: approve ? DEMO_TS : existing.approvedAtUtc,
      approvedByUserId: approve ? 'demo-user-1' : existing.approvedByUserId,
    };
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated, approve ? 'Sample demo payment verified.' : 'Sample demo payment rejected.');
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/subscriptions$/)) && method === 'POST') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const face = state.sharePolicy.faceValuePerShare;
    const shares = toNumber(body.sharesCount, 10);
    const mode = toStringValue(body.paymentMode, 'UPI') === 'CASH' ? 'CASH' : 'UPI';
    const verified = Boolean(body.verifyPaymentConfirmed) || (mode === 'CASH' && Boolean(body.cashPhysicalReceiptConfirmed));
    const subscriptionId = `demo-sh-sub-${existing.id}-${existing.subscriptions.length + 1}`;
    const payment = makeSubscriptionPayment(
      existing.id,
      subscriptionId,
      existing.subscriptions.length + 1,
      shares,
      mode,
      toStringValue(body.upiTransactionRef, '') || null,
      verified,
      face
    );
    const subscription = {
      id: subscriptionId,
      subscriptionSequence: existing.subscriptions.length + 1,
      subscriptionType: 'Additional',
      sharesCount: shares,
      appliedMaxShareLimit: state.sharePolicy.maxSharesPerShareholder,
      appliedFaceValuePerShare: face,
      totalSubscriptionAmount: shares * face,
      paidAmount: verified ? shares * face : 0,
      status: verified ? 'Allotted' : 'PaymentPending',
      isLocked: verified,
      allottedAtUtc: verified ? DEMO_TS : null,
      payments: [payment],
    };
    const updated: ShareholderDetailDto = {
      ...existing,
      totalShares: existing.totalShares + shares,
      totalShareCapital: (existing.totalShares + shares) * face,
      subscriptions: [...existing.subscriptions, subscription],
    };
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    return ok(subscription, 'Sample demo additional subscription added.');
  }
  if ((m = path.match(/^\/shareholders\/payments\/([^/]+)\/verify$/)) && method === 'POST') {
    for (const sh of state.shareholders) {
      for (const sub of sh.subscriptions) {
        const pay = sub.payments.find((p) => p.id === m![1]);
        if (pay) {
          const approve = body.approve !== undefined ? Boolean(body.approve) : true;
          pay.verificationStatus = approve ? 'Verified' : 'Rejected';
          pay.verifiedByUserId = approve ? 'demo-user-1' : null;
          pay.verifiedAtUtc = approve ? DEMO_TS : null;
          pay.verificationRemarks = toStringValue(body.remarks, '') || null;
          sub.status = approve ? 'Allotted' : sub.status;
          sub.isLocked = approve;
          if (approve) sub.allottedAtUtc = DEMO_TS;
          return ok(sh, approve ? 'Sample demo payment verified.' : 'Sample demo payment rejected.');
        }
      }
    }
    return fail(404, 'Sample demo payment not found.');
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/nominees\/([^/]+)\/primary$/)) && method === 'POST') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const updated = {
      ...existing,
      nominees: existing.nominees.map((n) => ({ ...n, isPrimary: n.id === m![2] })),
    };
    state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated);
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/certificate$/)) && method === 'GET') {
    const existing = findShareholder(m![1]);
    if (!existing) return fail(404, 'Sample demo shareholder not found.');
    const farmer = existing.farmerId ? findFarmer(existing.farmerId) : null;
    return ok({
      shareholderId: existing.id,
      fpcId: DEMO_FPC_ID,
      shareholderCode: existing.shareholderCode,
      fullName: existing.fullName,
      memberCount: state.farmers.filter((f) => f.isActive).length,
      village: existing.village,
      gramPanchayat: existing.gramPanchayat,
      blockName: existing.blockName,
      district: existing.district,
      state: existing.state,
      totalShares: existing.totalShares,
      totalShareCapital: existing.totalShareCapital,
      faceValuePerShare: state.sharePolicy.faceValuePerShare,
      issuedDateUtc: existing.approvedAtUtc ?? DEMO_TS,
      fpcName: state.fpc.name,
      fpcCin: state.fpc.cin,
      fpcPan: state.fpc.pan,
      fpcTan: state.fpc.tan,
      fpcRegistrationDate: state.fpc.registrationDate,
      companyLogoDocumentId: state.fpc.documents?.[0]?.id ?? null,
      farmerCode: farmer?.memberCode ?? existing.farmerCode,
    });
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo shareholder document (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)\/documents$/))) {
    const key = `SHAREHOLDER:${m![1]}`;
    if (method === 'GET') return ok(state.memberDocuments[key] ?? []);
    if (method === 'POST') {
      const info = fileUploadInfo(req.formData, body);
      const doc = {
        id: `demo-shareholder-doc-${Date.now()}`,
        documentType: toStringValue(body.documentType, 'ShareholderDocument'),
        fileName: info.fileName,
        contentType: info.contentType,
        sizeBytes: info.sizeBytes,
        uploadedAtUtc: DEMO_TS,
      };
      state.memberDocuments[key] = [...(state.memberDocuments[key] ?? []), doc as never];
      return ok(doc);
    }
  }
  if ((m = path.match(/^\/shareholders\/([^/]+)$/))) {
    if (method === 'GET') {
      const existing = findShareholder(m![1]);
      return existing ? ok(existing) : fail(404, 'Sample demo shareholder not found.');
    }
    if (method === 'PUT' || method === 'PATCH') {
      const existing = findShareholder(m![1]);
      if (!existing) return fail(404, 'Sample demo shareholder not found.');
      const updated = applyShareholderFields(existing, body);
      state.shareholders = state.shareholders.map((s) => (s.id === updated.id ? updated : s));
      return ok(updated);
    }
    if (method === 'DELETE') {
      state.shareholders = state.shareholders.filter((s) => s.id !== m![1]);
      return direct({ success: true, message: 'Sample demo shareholder removed.' });
    }
  }
  return null;
}
