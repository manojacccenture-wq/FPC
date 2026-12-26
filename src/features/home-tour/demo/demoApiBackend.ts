import type { FetchArgs } from '@reduxjs/toolkit/query';
import type { FpcDetailsDto } from '../../fpc/api/fpcApi';
import type { FarmerDetailDto } from '../../../shared/api/endpoints/farmers.endpoints';
import type { FarmerSurveyDetailDto } from '../../farmer-surveys/api/farmerSurveysApi';
import type { ShareholderDetailDto } from '../../shareholders/api/shareholdersApi';
import type { StoreDetailsDto } from '../../stores/types/store.types';
import type {
  BuyerPaymentReceiptDto,
  BuyerProfileDto,
  BuyerListItemDto,
  BusinessPartnerSummaryDto,
  PartnerLookupDto,
  SupplierListItemDto,
  SupplierProfileDto,
} from '../../business-partners/types/businessPartner.types';
import type { PurchaseVoucherDetailDto } from '../../procurement/types/procurement.types';
import type { SalesOrderDetailDto } from '../../sales/types/sales.types';
import type { InputProductDto, PurchaseOrderDetailDto } from '../../supplier-procurement/types/supplierProcurement.types';
import type { FarmerPurchaseDetailDto } from '../../farmer-purchases/types/farmerPurchase.types';
import type {
  InventoryCommodityRegisterDto,
  InventoryCommodityRowDto,
  InventoryCommoditySummaryDto,
  InventoryItemDto,
  InventoryItemType,
  InventoryMovementDto,
  InventoryMovementKind,
  InventoryOverviewDto,
} from '../../inventory/types/inventory.types';
import {
  createInitialDemoState,
  DEMO_FPC_ID,
  DEMO_FPC_PENDING_ID,
  DEMO_INVITATION_ID,
  DEMO_SALES_ORDER_ID,
  DEMO_TS,
  surveySummary,
  toFarmerDto,
  toShareholderSummary,
} from './demoFixtures';
import type { DemoState } from './demoFixtures';

export type DemoResult =
  | { data: unknown }
  | { error: { status: number; data: unknown } };

let state: DemoState = createInitialDemoState();
let demoInventory = createInitialDemoInventoryState();
const unhandled: string[] = [];

export function resetDemoApiBackend(): void {
  state = createInitialDemoState();
  demoInventory = createInitialDemoInventoryState();
  unhandled.length = 0;
}

export function getDemoState(): DemoState {
  return state;
}

export function getUnhandledDemoRequests(): string[] {
  return [...unhandled];
}

function envelope<T>(data: T, message = 'Sample demo response (DEMO MODE).'): { data: unknown } {
  return {
    data: {
      success: true,
      data,
      message,
      timestampUtc: DEMO_TS,
      correlationId: 'demo-correlation',
    },
  };
}

function ok<T>(data: T, message?: string): DemoResult {
  return envelope(data, message);
}

function direct<T>(data: T): DemoResult {
  return { data };
}

function fail(status: number, message: string): DemoResult {
  return { error: { status, data: { success: false, data: null, message, errors: [] } } };
}

function toNumber(value: unknown, fallback: unknown = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  if (typeof fallback === 'number' && Number.isFinite(fallback)) return fallback;
  if (typeof fallback === 'string' && fallback.trim() !== '' && Number.isFinite(Number(fallback))) return Number(fallback);
  return 0;
}

function toStringValue(value: unknown, fallback: unknown = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof fallback === 'string') return fallback;
  if (typeof fallback === 'number' || typeof fallback === 'boolean') return String(fallback);
  return '';
}

function parseRequest(args: string | FetchArgs): {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  formData: FormData | null;
} {
  const url = typeof args === 'string' ? args : args.url;
  const method = (typeof args === 'object' && args.method ? args.method : 'GET').toUpperCase();
  const parsed = new URL(url, 'http://demo.local');
  const query = new URLSearchParams(parsed.search);
  if (typeof args === 'object' && args.params) {
    for (const [key, value] of Object.entries(args.params as Record<string, unknown>)) {
      if (value !== undefined && value !== null) query.set(key, String(value));
    }
  }
  const rawBody = typeof args === 'object' ? args.body : undefined;
  let body: Record<string, unknown> = {};
  let formData: FormData | null = null;
  if (typeof FormData !== 'undefined' && rawBody instanceof FormData) {
    formData = rawBody;
    formData.forEach((value, key) => {
      if (typeof value === 'string') body[key] = value;
      else if (value && typeof value === 'object' && 'name' in value) body[key] = value;
    });
  } else if (typeof rawBody === 'string') {
    try {
      const parsedBody: unknown = JSON.parse(rawBody);
      if (parsedBody && typeof parsedBody === 'object' && !Array.isArray(parsedBody)) {
        body = parsedBody as Record<string, unknown>;
      }
    } catch {
      body = {};
    }
  } else if (rawBody && typeof rawBody === 'object') {
    body = rawBody as Record<string, unknown>;
  }
  return { method, path: parsed.pathname.replace(/\/+$/, '') || '/', query, body, formData };
}

function queryText(query: URLSearchParams, key: string): string {
  return (query.get(key) ?? '').trim();
}

function pageResult<T>(
  items: T[],
  query: URLSearchParams,
  defaultPageSize = 10
): {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex: number;
  lastItemIndex: number;
} {
  const pageNumber = Math.max(1, toNumber(query.get('pageNumber'), 1));
  const pageSize = Math.max(1, toNumber(query.get('pageSize'), defaultPageSize));
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const start = (pageNumber - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    totalCount,
    pageNumber,
    pageSize,
    totalPages,
    hasPreviousPage: pageNumber > 1,
    hasNextPage: pageNumber < totalPages,
    firstItemIndex: totalCount === 0 ? 0 : start + 1,
    lastItemIndex: start + pageItems.length,
  };
}

function numberWords(amount: number): string {
  return `Rupees ${Math.round(amount)} Only (Sample Demo)`;
}

function includesText(value: unknown, needle: string): boolean {
  return toStringValue(value).toLowerCase().includes(needle.toLowerCase());
}

function fileUploadInfo(formData: FormData | null, body: Record<string, unknown>): {
  fileName: string;
  contentType: string;
  sizeBytes: number;
} {
  const fileEntry = formData?.get('file') ?? formData?.get('document');
  if (fileEntry && typeof fileEntry === 'object' && 'name' in fileEntry && 'size' in fileEntry) {
    const file = fileEntry as File;
    return {
      fileName: file.name || 'sample-document.pdf',
      contentType: file.type || 'application/pdf',
      sizeBytes: file.size || 1024,
    };
  }
  return {
    fileName: toStringValue(body.fileName, 'sample-document.pdf'),
    contentType: toStringValue(body.contentType, 'application/pdf'),
    sizeBytes: toNumber(body.sizeBytes, 1024),
  };
}

interface ParsedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  formData: FormData | null;
}

function findFpcDetails(id: string): FpcDetailsDto | null {
  if (id === DEMO_FPC_PENDING_ID) return { ...state.pendingFpcDetails, id };
  if (id === DEMO_FPC_ID) return { ...state.fpc, id };
  if (id === DEMO_INVITATION_ID) return null;
  const summary = state.fpcSummaries.find((f) => f.id === id);
  if (!summary) return null;
  return {
    ...state.fpc,
    id,
    code: summary.code,
    cin: summary.cin,
    name: summary.name,
    district: summary.district,
    state: summary.state,
    location: summary.location,
    farmersCount: summary.farmersCount,
    shareholdersCount: summary.shareholdersCount,
    status: summary.status,
    statusLabel: summary.statusLabel,
    isActive: summary.isActive,
    createdAtUtc: summary.createdAtUtc,
  };
}

function handleFpc(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body, formData } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/fpcs') {
    return ok(state.fpcSummaries);
  }
  if (method === 'GET' && path === '/fpcs/paged') {
    const search = queryText(query, 'search');
    const stateFilter = queryText(query, 'state');
    const statusFilter = queryText(query, 'status');
    let items = state.fpcSummaries;
    if (search) {
      items = items.filter((f) =>
        [f.name, f.code, f.cin, f.district, f.state, f.location].some((v) => includesText(v, search))
      );
    }
    if (stateFilter && stateFilter !== 'All') {
      items = items.filter((f) => f.state === stateFilter);
    }
    if (statusFilter && statusFilter !== 'All') {
      const rawStatus: string = statusFilter;
      if (rawStatus === 'PendingReview' || rawStatus === 'Pending') {
        items = items.filter((f) => f.status === 'Onboarding' || f.statusLabel === 'Pending Review');
      } else if (rawStatus === 'Active') {
        items = items.filter((f) => f.status === 'Active' || f.isActive);
      } else if (rawStatus === 'Rejected' || rawStatus === 'Inactive') {
        items = items.filter((f) => f.status === 'Inactive' || f.statusLabel === 'Rejected' || !f.isActive);
      }
    }
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/details$/)) && method === 'GET') {
    const details = findFpcDetails(m![1]);
    return details ? ok(details) : fail(404, 'Sample demo FPC not found.');
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/share-policy$/))) {
    if (method === 'GET') {
      return ok({ ...state.sharePolicy, fpcId: m![1] });
    }
    if (method === 'PUT' || method === 'PATCH') {
      state.sharePolicy = {
        ...state.sharePolicy,
        fpcId: m![1],
        faceValuePerShare: toNumber(body.faceValuePerShare, state.sharePolicy.faceValuePerShare),
        maxSharesPerShareholder: toNumber(body.maxSharesPerShareholder, state.sharePolicy.maxSharesPerShareholder),
        isConfigured: true,
        lastModifiedAtUtc: DEMO_TS,
      };
      state.fpc = {
        ...state.fpc,
        faceValuePerShare: state.sharePolicy.faceValuePerShare,
        maxSharesPerShareholder: state.sharePolicy.maxSharesPerShareholder,
      };
      return ok(state.sharePolicy);
    }
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/draft$/)) && (method === 'PATCH' || method === 'PUT')) {
    const id = m![1];
    const current = findFpcDetails(id) ?? state.fpc;
    const registrationDataJson = toStringValue(body.registrationDataJson, current.registrationDataJson ?? '{}');
    const lastCompletedStep = toNumber(body.lastCompletedStep, 1);
    const updated: FpcDetailsDto = {
      ...current,
      id,
      registrationDataJson,
      lastModifiedAtUtc: DEMO_TS,
      completedStepsCount: Math.min(7, Math.max(current.completedStepsCount ?? 0, lastCompletedStep)),
      registrationProgressPercentage: Math.min(100, Math.max(0, Math.round((lastCompletedStep / 7) * 100))),
    };
    if (id === DEMO_FPC_PENDING_ID) state.pendingFpcDetails = updated;
    else state.fpc = { ...state.fpc, ...updated, id: DEMO_FPC_ID };
    return envelope(updated, 'Sample demo draft saved in memory.');
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/submit-registration$/)) && method === 'POST') {
    const id = m![1];
    const current = findFpcDetails(id) ?? state.fpc;
    const updated: FpcDetailsDto = {
      ...current,
      status: 'Onboarding',
      statusLabel: 'Pending Review',
      isActive: false,
      canApprove: true,
      canReject: true,
      completedStepsCount: 7,
      registrationProgressPercentage: 100,
      lastModifiedAtUtc: DEMO_TS,
    };
    if (id === DEMO_FPC_PENDING_ID) state.pendingFpcDetails = updated;
    else state.fpc = { ...updated, id: DEMO_FPC_ID };
    const idx = state.fpcSummaries.findIndex((f) => f.id === id);
    if (idx >= 0) {
      state.fpcSummaries[idx] = {
        ...state.fpcSummaries[idx],
        status: 'Onboarding',
        statusLabel: 'Pending Review',
        isActive: false,
        canApprove: true,
        canReject: true,
        registrationProgressPercentage: 100,
        completedStepsCount: 7,
      };
    }
    return envelope(updated, 'Sample demo registration submitted (not posted).');
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/(approve|reject)$/)) && method === 'POST') {
    const id = m![1];
    const action = m![2];
    const approve = action === 'approve';
    const status: 'Active' | 'Inactive' = approve ? 'Active' : 'Inactive';
    const statusLabel = approve ? 'Active' : 'Rejected';
    const current = findFpcDetails(id) ?? state.fpc;
    const updated: FpcDetailsDto = {
      ...current,
      status,
      statusLabel,
      isActive: approve,
      canApprove: false,
      canReject: false,
      lastModifiedAtUtc: DEMO_TS,
    };
    if (id === DEMO_FPC_PENDING_ID) state.pendingFpcDetails = updated;
    else state.fpc = { ...state.fpc, ...updated, id: DEMO_FPC_ID };
    const idx = state.fpcSummaries.findIndex((f) => f.id === id);
    if (idx >= 0) {
      state.fpcSummaries[idx] = {
        ...state.fpcSummaries[idx],
        status,
        statusLabel,
        isActive: approve,
        canApprove: false,
        canReject: false,
      };
    }
    const record = state.onboardRecords.find((r) => r.fpcId === id);
    if (record) {
      record.status = status;
      record.statusLabel = statusLabel;
    }
    return envelope(updated, approve ? 'Sample demo FPC approved.' : 'Sample demo FPC rejected.');
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)$/)) && method === 'DELETE') {
    const id = m![1];
    state.fpcSummaries = state.fpcSummaries.filter((f) => f.id !== id);
    state.onboardRecords = state.onboardRecords.filter((r) => r.fpcId !== id);
    return direct({ success: true, message: 'Sample demo FPC removed.' });
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)$/)) && method === 'GET') {
    const summary = state.fpcSummaries.find((f) => f.id === m![1]);
    return summary ? ok(summary) : fail(404, 'Sample demo FPC not found.');
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/documents\/history$/)) && method === 'GET') {
    const slotKey = queryText(query, 'documentSlotKey') || queryText(query, 'slotKey');
    const docs = (state.fpc.documents ?? []).filter((d) => !slotKey || d.documentSlotKey === slotKey);
    return ok({ items: docs, totalCount: docs.length });
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/documents(\/versions)?$/)) && method === 'GET') {
    return ok(state.fpc.documents ?? []);
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo document content (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/documents(\/versions)?$/)) && method === 'POST') {
    const info = fileUploadInfo(formData, body);
    const documentId = `demo-upload-${(state.fpc.documents ?? []).length + 1}`;
    const doc = {
      id: documentId,
      documentType: toStringValue(body.documentType, 'AdditionalDocument'),
      fileName: info.fileName,
      expiryDate: toStringValue(body.expiryDate) || null,
      uploadStatus: 'Attached' as const,
      documentSlotKey: toStringValue(body.documentSlotKey || body.documentType, 'AdditionalDocument'),
      versionNumber: 1,
      isLatest: true,
      uploadedAtUtc: DEMO_TS,
    };
    state.fpc = { ...state.fpc, documents: [...(state.fpc.documents ?? []), doc], lastModifiedAtUtc: DEMO_TS };
    return envelope(
      {
        documentId,
        documentType: doc.documentType,
        fileName: doc.fileName,
        uploadStatus: 'Attached',
        versionNumber: 1,
        uploadedAtUtc: DEMO_TS,
        expiryDate: doc.expiryDate,
      },
      'Sample demo document attached (not uploaded).'
    );
  }
  if ((m = path.match(/^\/fpcs\/([^/]+)\/documents\/([^/]+)$/)) && method === 'DELETE') {
    state.fpc = {
      ...state.fpc,
      documents: (state.fpc.documents ?? []).map((d) =>
        d.id === m![2] ? { ...d, uploadStatus: 'LegacyMissingFile' as const } : d
      ),
    };
    return ok(null, 'Sample demo document removed.');
  }
  return null;
}

function handleInvitations(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/fpc-invitations') {
    return ok(state.invitations);
  }
  if (method === 'GET' && path === '/fpc-invitations/onboard-records') {
    const search = queryText(query, 'search');
    const statusFilter = queryText(query, 'status');
    let items = [...state.onboardRecords];
    if (search) {
      items = items.filter((r) =>
        [r.name, r.location, r.district, r.state, r.cin, r.token].some((v) => includesText(v, search))
      );
    }
    if (statusFilter && statusFilter !== 'All') {
      if (statusFilter === 'Active') items = items.filter((r) => r.status === 'Active');
      else if (statusFilter === 'Onboarding' || statusFilter === 'Pending') items = items.filter((r) => r.status !== 'Active');
      else items = items.filter((r) => r.status === statusFilter);
    }
    return ok(pageResult(items, query, 10));
  }
  if (method === 'GET' && path === '/fpc-invitations/validate') {
    const token = queryText(query, 'token');
    const inv = state.invitations.find((i) => i.token === token);
    if (!inv) return ok({ valid: false, message: 'Sample demo invitation token is not valid.' });
    return ok({
      valid: true,
      invitationId: inv.id,
      companyName: inv.companyName,
      nominatedAdmin: inv.nominatedAdmin,
      email: inv.email,
      phoneNumber: inv.phoneNumber,
      expiresAtUtc: inv.expiresAtUtc,
    });
  }
  if (method === 'POST' && path === '/fpc-invitations/complete') {
    return direct({ success: true, message: 'Sample demo onboarding completed (not posted).' });
  }
  if (method === 'POST' && path === '/fpc-invitations') {
    const count = state.invitations.length;
    const id = `44444444-4444-4444-4444-${String(count + 1).padStart(12, '0')}`;
    const token = `DEMO-INVITE-TOKEN-${String(count + 2).padStart(4, '0')}`;
    const companyName = toStringValue(body.companyName, 'Sample Invited FPC (Demo)');
    const invitation = {
      id,
      token,
      companyName,
      nominatedAdmin: toStringValue(body.nominatedAdmin, 'Sample Nominated Admin'),
      email: toStringValue(body.email, 'invited.admin@example.invalid'),
      phoneNumber: toStringValue(body.phoneNumber, '0000000000'),
      status: 'Pending' as const,
      expiresAtUtc: '2027-01-31T00:00:00.000Z',
      registrationUrl: `https://demo.example.invalid/register/${token}`,
      createdAtUtc: DEMO_TS,
    };
    state.invitations = [invitation, ...state.invitations];
    state.onboardRecords = [
      {
        id,
        recordType: 'invitation',
        fpcId: null,
        invitationId: id,
        cin: null,
        token,
        name: companyName,
        location: 'Sample Block, Odisha',
        state: 'Odisha',
        district: 'Sample District',
        farmers: 0,
        shareholders: 0,
        status: 'Pending',
        statusLabel: 'Invitation Pending',
        createdAtUtc: DEMO_TS,
      },
      ...state.onboardRecords,
    ];
    return ok(invitation, 'Sample demo invitation created (not sent).');
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)$/)) && method === 'GET') {
    const inv = state.invitations.find((i) => i.id === m![1]);
    if (!inv) return fail(404, 'Sample demo invitation not found.');
    return ok(inv);
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)$/)) && method === 'DELETE') {
    const id = m![1];
    state.invitations = state.invitations.map((i) => (i.id === id ? { ...i, status: 'Revoked' as const } : i));
    state.onboardRecords = state.onboardRecords.filter((r) => r.invitationId !== id);
    return direct({ success: true, message: 'Sample demo invitation revoked.' });
  }
  if ((m = path.match(/^\/fpc-invitations\/token\/([^/]+)\/documents$/)) && method === 'POST') {
    const info = fileUploadInfo(req.formData, body);
    return ok({ documentId: `demo-invite-doc-${Date.now()}`, fileName: info.fileName, uploadStatus: 'Attached' });
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)\/documents$/)) && method === 'POST') {
    const info = fileUploadInfo(req.formData, body);
    return ok({ documentId: `demo-invite-doc-${Date.now()}`, fileName: info.fileName, uploadStatus: 'Attached' });
  }
  return null;
}

function findFarmer(id: string): FarmerDetailDto | null {
  return state.farmers.find((f) => f.id === id) ?? null;
}

function applyFarmerFields(target: FarmerDetailDto, body: Record<string, unknown>): FarmerDetailDto {
  const mobile = toStringValue(body.mobileNumber, target.mobileNumber);
  const aadhaar = toStringValue(body.aadhaarNumber, '');
  const aadhaarLastFour = toStringValue(body.aadhaarLastFour, aadhaar ? aadhaar.slice(-4) : target.aadhaarLastFour);
  return {
    ...target,
    personId: toStringValue(body.personId, target.personId ?? '') || target.personId,
    memberCode: toStringValue(body.memberCode, target.memberCode) || target.memberCode,
    serialNo: toStringValue(body.serialNo, target.serialNo ?? '') || target.serialNo,
    fullName: toStringValue(body.fullName, target.fullName) || target.fullName,
    fatherOrSpouseName: toStringValue(body.fatherOrSpouseName, target.fatherOrSpouseName) || target.fatherOrSpouseName,
    mobileNumber: mobile,
    maskedMobileNumber: mobile ? `XXXXXX${mobile.slice(-4)}` : target.maskedMobileNumber,
    aadhaarLastFour,
    maskedAadhaar: aadhaar ? `XXXXXXXX${aadhaarLastFour}` : target.maskedAadhaar,
    alternateMobileNumber: toStringValue(body.alternateMobileNumber, target.alternateMobileNumber ?? '') || null,
    dateOfBirth: toStringValue(body.dateOfBirth, target.dateOfBirth ?? '') || null,
    gender: toStringValue(body.gender, target.gender ?? '') || null,
    socialCategory: toStringValue(body.socialCategory, target.socialCategory ?? '') || null,
    occupation: toStringValue(body.occupation, target.occupation ?? '') || null,
    state: toStringValue(body.state, target.state ?? '') || null,
    district: toStringValue(body.district, target.district ?? '') || null,
    stateCode: body.stateCode !== undefined ? toNumber(body.stateCode, target.stateCode ?? 0) : target.stateCode,
    districtCode: body.districtCode !== undefined ? toNumber(body.districtCode, target.districtCode ?? 0) : target.districtCode,
    unitName: toStringValue(body.unitName, target.unitName ?? '') || null,
    blockName: toStringValue(body.blockName, target.blockName ?? '') || null,
    gramPanchayat: toStringValue(body.gramPanchayat, target.gramPanchayat ?? '') || null,
    village: toStringValue(body.village, target.village) || target.village,
    pinCode: toStringValue(body.pinCode, target.pinCode ?? '') || null,
    postalAddress: toStringValue(body.postalAddress, target.postalAddress ?? '') || null,
    typeOfFarmer: toStringValue(body.typeOfFarmer, target.typeOfFarmer ?? '') || null,
    latitude: body.latitude !== undefined ? toNumber(body.latitude, target.latitude ?? 0) : target.latitude,
    longitude: body.longitude !== undefined ? toNumber(body.longitude, target.longitude ?? 0) : target.longitude,
    totalLandAcres: toNumber(body.totalLandAcres, target.totalLandAcres),
    shareCount: toNumber(body.shareCount, target.shareCount),
    primaryBankAccountId: toStringValue(body.primaryBankAccountId, target.primaryBankAccountId ?? '') || null,
    consentAccepted: body.consentAccepted !== undefined ? Boolean(body.consentAccepted) : target.consentAccepted,
    lastModifiedAtUtc: DEMO_TS,
  };
}

function handleFarmers(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/farmers/lookup') {
    const search = queryText(query, 'search');
    const statusFilter = queryText(query, 'status');
    const isActiveParam = queryText(query, 'isActive');
    let items = state.farmers.slice();
    if (statusFilter && statusFilter !== 'All') {
      items = items.filter((f) => f.status.toLowerCase() === statusFilter.toLowerCase());
    }
    if (isActiveParam === 'true' || isActiveParam === 'false') {
      const wantActive = isActiveParam === 'true';
      items = items.filter((f) => f.isActive === wantActive);
    }
    if (search) {
      items = items.filter((f) =>
        [f.fullName, f.memberCode, f.village].some((v) => includesText(v, search))
      );
    }
    const mapped = items.map((f) => ({
      id: f.id,
      memberCode: f.memberCode,
      fullName: f.fullName,
      village: f.village,
      status: f.status,
    }));
    return ok(pageResult(mapped, query, 20));
  }
  if (method === 'GET' && path === '/farmers') {
    const search = queryText(query, 'search');
    const statusFilter = queryText(query, 'status');
    const village = queryText(query, 'village');
    let items = state.farmers.map(toFarmerDto);
    if (search) {
      items = items.filter((f) =>
        [f.fullName, f.memberCode, f.village, f.fatherOrSpouseName].some((v) => includesText(v, search))
      );
    }
    if (statusFilter && statusFilter !== 'All') {
      items = items.filter((f) => f.status.toLowerCase() === statusFilter.toLowerCase());
    }
    if (village && village !== 'All') items = items.filter((f) => f.village === village);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/farmers/drafts') {
    const count = state.farmers.length;
    const base = state.farmers[0];
    const created: FarmerDetailDto = applyFarmerFields(
      {
        ...base,
        id: `demo-farmer-${count + 1}`,
        personId: `demo-person-f${count + 1}`,
        memberCode: `DEMO-FRM-${String(count + 1).padStart(4, '0')}`,
        serialNo: `SER-${String(count + 1).padStart(4, '0')}`,
        fullName: 'Sample New Farmer',
        fatherOrSpouseName: 'Sample Guardian',
        status: 'Draft',
        isActive: false,
        totalLandAcres: 0,
        shareCount: 0,
        initialBaselineSurveyId: null,
        approvedAtUtc: null,
        approvedByUserId: null,
        consentAccepted: false,
        consentCapturedAtUtc: null,
        createdAtUtc: DEMO_TS,
        lastModifiedAtUtc: DEMO_TS,
      },
      body
    );
    state.farmers = [created, ...state.farmers];
    return ok(created, 'Sample demo farmer draft saved in memory.');
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/draft$/)) && (method === 'PUT' || method === 'POST')) {
    const existing = findFarmer(m![1]);
    if (!existing || existing.status !== 'Draft') return fail(404, 'Sample demo farmer draft not found.');
    const updated = applyFarmerFields(existing, body);
    state.farmers = state.farmers.map((f) => (f.id === updated.id ? updated : f));
    return ok(updated);
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/submit$/)) && method === 'POST') {
    const existing = findFarmer(m![1]);
    if (!existing) return fail(404, 'Sample demo farmer not found.');
    const updated: FarmerDetailDto = {
      ...existing,
      status: 'Approved',
      isActive: true,
      approvedAtUtc: DEMO_TS,
      approvedByUserId: 'demo-user-1',
      consentAccepted: true,
      consentCapturedAtUtc: existing.consentCapturedAtUtc ?? DEMO_TS,
      syncVersion: existing.syncVersion + 1,
      lastModifiedAtUtc: DEMO_TS,
    };
    state.farmers = state.farmers.map((f) => (f.id === updated.id ? updated : f));
    state.fpc = { ...state.fpc, farmersCount: state.farmers.filter((f) => f.isActive).length };
    return ok(updated, 'Sample demo farmer approved (not posted).');
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/reveal-aadhaar$/)) && method === 'POST') {
    const existing = findFarmer(m![1]);
    if (!existing) return fail(404, 'Sample demo farmer not found.');
    return ok({
      farmerId: existing.id,
      personId: existing.personId ?? `demo-person-${existing.id}`,
      aadhaarNumber: '000000000000',
      maskedAadhaar: existing.maskedAadhaar,
      revealedAtUtc: DEMO_TS,
    });
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo farmer document (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/documents$/))) {
    const key = `FARMER:${m![1]}`;
    if (method === 'GET') return ok(state.memberDocuments[key] ?? []);
    if (method === 'POST') {
      const info = fileUploadInfo(req.formData, body);
      const doc = {
        id: `demo-farmer-doc-${Date.now()}`,
        documentType: toStringValue(body.documentType, 'FarmerDocument'),
        fileName: info.fileName,
        contentType: info.contentType,
        sizeBytes: info.sizeBytes,
        uploadedAtUtc: DEMO_TS,
      };
      state.memberDocuments[key] = [...(state.memberDocuments[key] ?? []), doc as never];
      return ok(doc);
    }
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/details$/)) && method === 'GET') {
    const existing = findFarmer(m![1]);
    return existing ? ok(existing) : fail(404, 'Sample demo farmer not found.');
  }
  if ((m = path.match(/^\/farmers\/([^/]+)\/draft$/)) && method === 'DELETE') {
    state.farmers = state.farmers.filter((f) => f.id !== m![1]);
    return direct({ success: true, message: 'Sample demo farmer draft discarded.' });
  }
  if ((m = path.match(/^\/farmers\/([^/]+)$/)) && method === 'PUT') {
    const existing = findFarmer(m![1]);
    if (!existing) return fail(404, 'Sample demo farmer not found.');
    const updated = { ...applyFarmerFields(existing, body), syncVersion: existing.syncVersion + 1 };
    state.farmers = state.farmers.map((f) => (f.id === updated.id ? updated : f));
    return ok(updated, 'Sample demo farmer amended.');
  }
  if ((m = path.match(/^\/farmers\/([^/]+)$/)) && method === 'DELETE') {
    state.farmers = state.farmers.filter((f) => f.id !== m![1]);
    return direct({ success: true, message: 'Sample demo farmer removed.' });
  }
  if ((m = path.match(/^\/farmers\/([^/]+)$/)) && method === 'GET') {
    const existing = findFarmer(m![1]);
    return existing ? ok(existing) : fail(404, 'Sample demo farmer not found.');
  }
  return null;
}

function findSurvey(id: string): FarmerSurveyDetailDto | null {
  return state.surveys.find((s) => s.id === id) ?? null;
}

function cloneSurveyForWizard(source: FarmerSurveyDetailDto, id: string, surveyKind: string, surveyYear: number): FarmerSurveyDetailDto {
  return {
    ...source,
    id,
    surveyKind,
    surveyYear,
    versionNumber: 1,
    isLatestApproved: false,
    sourceSurveyId: null,
    status: 'Draft',
    isLocked: false,
    submittedAtUtc: null,
    approvedAtUtc: null,
    approvedByUserId: null,
    rejectionRemarks: null,
    consentAccepted: false,
    consentCapturedAtUtc: null,
    crops: source.crops.map((c) => ({ ...c })),
    livestocks: source.livestocks.map((l) => ({ ...l })),
    alliedActivities: source.alliedActivities.map((a) => ({ ...a })),
    licenses: source.licenses.map((l) => ({ ...l })),
    farmEquipments: source.farmEquipments.map((e) => ({ ...e })),
    produceDetails: (source.produceDetails ?? []).map((p) => ({ ...p })),
    extensions: source.extensions.map((e) => ({ ...e })),
    landIrrigation: source.landIrrigation ? { ...source.landIrrigation } : null,
    plantation: source.plantation ? { ...source.plantation } : null,
    aquaculturePond: source.aquaculturePond ? { ...source.aquaculturePond } : null,
  };
}

function applySurveyUpdate(target: FarmerSurveyDetailDto, body: Record<string, unknown>): FarmerSurveyDetailDto {
  const updated: FarmerSurveyDetailDto = {
    ...target,
    serialNo: toStringValue(body.serialNo, target.serialNo ?? '') || null,
    state: toStringValue(body.state, target.state) || target.state,
    district: toStringValue(body.district, target.district) || target.district,
    stateCode: body.stateCode !== undefined ? toNumber(body.stateCode, target.stateCode ?? 0) : target.stateCode,
    districtCode: body.districtCode !== undefined ? toNumber(body.districtCode, target.districtCode ?? 0) : target.districtCode,
    unitName: toStringValue(body.unitName, target.unitName ?? '') || null,
    blockName: toStringValue(body.blockName, target.blockName ?? '') || null,
    gramPanchayat: toStringValue(body.gramPanchayat, target.gramPanchayat ?? '') || null,
    village: toStringValue(body.village, target.village ?? '') || null,
    pinCode: toStringValue(body.pinCode, target.pinCode ?? '') || null,
    farmerType: toStringValue(body.farmerType, target.farmerType ?? '') || null,
    latitude: body.latitude !== undefined ? toNumber(body.latitude, target.latitude ?? 0) : target.latitude,
    longitude: body.longitude !== undefined ? toNumber(body.longitude, target.longitude ?? 0) : target.longitude,
    totalLandAcres: toNumber(body.totalLandAcres, target.totalLandAcres),
    surveyDate: toStringValue(body.surveyDate, target.surveyDate ?? '') || target.surveyDate,
    consentAccepted: body.consentAccepted !== undefined ? Boolean(body.consentAccepted) : target.consentAccepted,
    consentCapturedAtUtc: body.consentAccepted ? DEMO_TS : target.consentCapturedAtUtc,
  };
  if (body.landIrrigation && typeof body.landIrrigation === 'object') {
    updated.landIrrigation = { ...(target.landIrrigation ?? { ownLandAcres: 0, leasedInAcres: 0, leasedOutAcres: 0, irrigatedAcres: 0, rainfedAcres: 0, remarks: null, primaryIrrigationSource: null, secondaryIrrigationSource: null, soilType: null }), ...(body.landIrrigation as object) };
  }
  if (Array.isArray(body.crops)) updated.crops = body.crops as FarmerSurveyDetailDto['crops'];
  if (Array.isArray(body.livestocks)) updated.livestocks = body.livestocks as FarmerSurveyDetailDto['livestocks'];
  if (body.plantation && typeof body.plantation === 'object') {
    updated.plantation = { ...(target.plantation ?? { plantationAcres: 0, primarySpecies: null, treesCount: 0, isDripIrrigated: false, remarks: null }), ...(body.plantation as object) };
  }
  if (body.aquaculturePond && typeof body.aquaculturePond === 'object') {
    updated.aquaculturePond = { ...(target.aquaculturePond ?? { pondCount: 0, waterSurfaceAcres: 0, fishSpecies: null, ownershipType: null, annualYieldKg: 0, remarks: null }), ...(body.aquaculturePond as object) };
  }
  if (Array.isArray(body.alliedActivities)) updated.alliedActivities = body.alliedActivities as FarmerSurveyDetailDto['alliedActivities'];
  if (Array.isArray(body.licenses)) updated.licenses = body.licenses as FarmerSurveyDetailDto['licenses'];
  if (Array.isArray(body.farmEquipments)) updated.farmEquipments = body.farmEquipments as FarmerSurveyDetailDto['farmEquipments'];
  if (Array.isArray(body.produceDetails)) updated.produceDetails = body.produceDetails as FarmerSurveyDetailDto['produceDetails'];
  if (Array.isArray(body.extensions)) updated.extensions = body.extensions as FarmerSurveyDetailDto['extensions'];
  return updated;
}

function handleSurveys(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/farmer-surveys/compare') {
    const left = findSurvey(queryText(query, 'leftSurveyId'));
    const right = findSurvey(queryText(query, 'rightSurveyId'));
    if (!left || !right) return fail(404, 'Sample demo survey not found.');
    return ok({
      leftSurvey: surveySummary(left),
      rightSurvey: surveySummary(right),
      differences: [
        {
          section: 'Land & Irrigation',
          field: 'Total land (acres)',
          leftValue: String(left.totalLandAcres),
          rightValue: String(right.totalLandAcres),
        },
        {
          section: 'Land & Irrigation',
          field: 'Irrigated acres',
          leftValue: String(left.landIrrigation?.irrigatedAcres ?? 0),
          rightValue: String(right.landIrrigation?.irrigatedAcres ?? 0),
        },
      ],
    });
  }
  if (method === 'GET' && path === '/farmer-surveys') {
    const search = queryText(query, 'search');
    const kind = queryText(query, 'surveyKind');
    const year = queryText(query, 'surveyYear');
    const statusFilter = queryText(query, 'status');
    const farmerId = queryText(query, 'farmerId');
    let items = state.surveys.map(surveySummary);
    if (search) {
      items = items.filter((s) =>
        [s.farmerFullName, s.farmerMemberCode, s.village].some((v) => includesText(v, search))
      );
    }
    if (kind && kind !== 'All') items = items.filter((s) => s.surveyKind === kind);
    if (year && year !== 'All') items = items.filter((s) => String(s.surveyYear) === year);
    if (statusFilter && statusFilter !== 'All') items = items.filter((s) => s.status.toLowerCase() === statusFilter.toLowerCase());
    if (farmerId) items = items.filter((s) => s.farmerId === farmerId);
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/farmer-surveys\/farmer\/([^/]+)\/prefill-preview$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    const sourceId = queryText(query, 'sourceSurveyId');
    const source = sourceId ? findSurvey(sourceId) : state.surveys.find((s) => s.farmerId === farmer.id) ?? null;
    if (!source) return fail(404, 'Sample demo source survey not found.');
    return ok({ ...source, surveyKind: 'ANNUAL_SURVEY', surveyYear: 2026 });
  }
  if ((m = path.match(/^\/farmer-surveys\/farmer\/([^/]+)\/drafts$/)) && method === 'POST') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    const sourceId = toStringValue(body.sourceSurveyId, '');
    const source = (sourceId ? findSurvey(sourceId) : state.surveys.find((s) => s.farmerId === farmer.id)) ?? state.surveys[0];
    const id = `demo-survey-${state.surveys.length + 1}`;
    const created = cloneSurveyForWizard(
      source,
      id,
      toStringValue(body.surveyKind, 'ANNUAL_SURVEY'),
      toNumber(body.surveyYear, 2026)
    );
    created.farmerId = farmer.id;
    created.farmerMemberCode = farmer.memberCode;
    created.farmerFullName = farmer.fullName;
    created.village = farmer.village;
    if (body.totalLandAcres !== undefined) created.totalLandAcres = toNumber(body.totalLandAcres, farmer.totalLandAcres);
    state.surveys = [created, ...state.surveys];
    return ok(surveySummary(created), 'Sample demo survey draft created.');
  }
  if ((m = path.match(/^\/farmer-surveys\/farmer\/([^/]+)$/)) && method === 'GET') {
    const farmer = findFarmer(m![1]);
    if (!farmer) return fail(404, 'Sample demo farmer not found.');
    const items = state.surveys.filter((s) => s.farmerId === m![1]).map(surveySummary);
    return ok(pageResult(items, query, 10));
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/amendments$/)) && method === 'POST') {
    const source = findSurvey(m![1]);
    if (!source) return fail(404, 'Sample demo survey not found.');
    const id = `demo-survey-${state.surveys.length + 1}`;
    const created = cloneSurveyForWizard(source, id, source.surveyKind, source.surveyYear);
    created.versionNumber = source.versionNumber + 1;
    created.sourceSurveyId = source.id;
    state.surveys = [created, ...state.surveys];
    return ok(surveySummary(created), 'Sample demo survey amendment draft created.');
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/submit$/)) && method === 'POST') {
    const existing = findSurvey(m![1]);
    if (!existing) return fail(404, 'Sample demo survey not found.');
    const approveImmediately = Boolean(body.approveImmediately);
    const updated: FarmerSurveyDetailDto = {
      ...existing,
      status: approveImmediately ? 'Approved' : 'Submitted',
      isLocked: approveImmediately,
      isLatestApproved: approveImmediately,
      submittedAtUtc: DEMO_TS,
      approvedAtUtc: approveImmediately ? DEMO_TS : existing.approvedAtUtc,
      approvedByUserId: approveImmediately ? 'demo-user-1' : existing.approvedByUserId,
    };
    state.surveys = state.surveys.map((s) => (s.id === updated.id ? updated : s));
    const farmer = findFarmer(updated.farmerId);
    if (farmer && !farmer.initialBaselineSurveyId) {
      state.farmers = state.farmers.map((f) =>
        f.id === farmer.id ? { ...f, initialBaselineSurveyId: updated.id, totalLandAcres: updated.totalLandAcres } : f
      );
    }
    return ok(surveySummary(updated), 'Sample demo survey submitted (not posted).');
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/approve$/)) && method === 'POST') {
    const existing = findSurvey(m![1]);
    if (!existing) return fail(404, 'Sample demo survey not found.');
    const updated: FarmerSurveyDetailDto = {
      ...existing,
      status: 'Approved',
      isLocked: true,
      isLatestApproved: true,
      approvedAtUtc: DEMO_TS,
      approvedByUserId: 'demo-user-1',
    };
    state.surveys = state.surveys.map((s) => (s.id === updated.id ? updated : s));
    return ok(surveySummary(updated), 'Sample demo survey approved.');
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/draft$/)) && method === 'DELETE') {
    state.surveys = state.surveys.filter((s) => s.id !== m![1]);
    return direct({ success: true, message: 'Sample demo survey draft discarded.' });
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo survey document (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)\/documents$/))) {
    const key = `SURVEY:${m![1]}`;
    if (method === 'GET') return ok(state.memberDocuments[key] ?? []);
    if (method === 'POST') {
      const info = fileUploadInfo(req.formData, body);
      const doc = {
        id: `demo-survey-doc-${Date.now()}`,
        documentType: toStringValue(body.documentType, 'SurveyDocument'),
        fileName: info.fileName,
        contentType: info.contentType,
        sizeBytes: info.sizeBytes,
        uploadedAtUtc: DEMO_TS,
      };
      state.memberDocuments[key] = [...(state.memberDocuments[key] ?? []), doc as never];
      return ok(doc);
    }
  }
  if ((m = path.match(/^\/farmer-surveys\/([^/]+)$/))) {
    if (method === 'GET') {
      const existing = findSurvey(m![1]);
      return existing ? ok(existing) : fail(404, 'Sample demo survey not found.');
    }
    if (method === 'PUT' || method === 'PATCH') {
      const existing = findSurvey(m![1]);
      if (!existing) return fail(404, 'Sample demo survey not found.');
      const updated = applySurveyUpdate(existing, body);
      state.surveys = state.surveys.map((s) => (s.id === updated.id ? updated : s));
      return ok(updated);
    }
    if (method === 'DELETE') {
      state.surveys = state.surveys.filter((s) => s.id !== m![1]);
      return direct({ success: true, message: 'Sample demo survey removed.' });
    }
  }
  return null;
}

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

function handleShareholders(req: ParsedRequest): DemoResult | null {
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

function nextDemoStoreCode(fpcId: string): string {
  let maxNumber = 0;
  for (const store of state.stores) {
    if (store.fpcId !== fpcId) continue;
    const match = /^STR-(\d+)$/i.exec(store.storeCode.trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNumber) maxNumber = parsed;
    }
  }
  return `STR-${String(maxNumber + 1).padStart(3, '0')}`;
}

function handleStores(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/stores/dashboard') {
    const yearMonth = queryText(query, 'yearMonth') || '2026-12';
    const active = state.stores.filter((s) => s.status === 'Active');
    const districts = Array.from(new Set(state.stores.map((s) => s.district)));
    const totalSales = state.stores.reduce((sum, s) => sum + s.totalSales, 0);
    const districtOptions = districts.map((name) => {
      const store = state.stores.find((s) => s.district === name);
      return { districtCode: store?.districtCode ?? null, districtName: name };
    });
    return ok({
      totalStores: state.stores.length,
      activeStores: active.length,
      inactiveStores: state.stores.length - active.length,
      distinctDistrictsCount: districts.length,
      activePercentage: state.stores.length ? Math.round((active.length / state.stores.length) * 100) : 0,
      totalMonthlySales: totalSales,
      yearMonth,
      districtOptions,
      storeWiseSales: state.stores.map((s) => ({
        storeId: s.id,
        storeName: s.storeName,
        storeCode: s.storeCode,
        totalSalesAmount: s.totalSales,
      })),
      lowStockCount: 1,
      lowStockAlerts: [
        {
          storeId: state.stores[0]?.id ?? '',
          storeName: state.stores[0]?.storeName ?? '',
          district: state.stores[0]?.district ?? 'Sample District',
          lowStockCount: 1,
          summary: 'Sample Hybrid Paddy Seed is below reorder level (sample).',
        },
      ],
      districtInventoryAvailability: districts.map((district) => ({
        district,
        availabilityPercent: 82,
      })),
      recentActivities: [
        {
          id: 'demo-store-activity-1',
          description: 'Sample stock receipt posted for Sample Central Godown (Demo)',
          action: 'StockReceived',
          timestampUtc: DEMO_TS,
        },
        {
          id: 'demo-store-activity-2',
          description: 'Sample sale recorded for Sample Retail Outlet (Demo)',
          action: 'SaleRecorded',
          timestampUtc: DEMO_TS,
        },
      ],
    });
  }
  if (method === 'GET' && path === '/stores/summary') {
    const active = state.stores.filter((s) => s.status === 'Active').length;
    return ok({ totalStores: state.stores.length, activeStores: active, inactiveStores: state.stores.length - active });
  }
  if (method === 'GET' && path === '/stores') {
    const search = queryText(query, 'search');
    const status = queryText(query, 'status');
    const district = queryText(query, 'district');
    const districtCode = queryText(query, 'districtCode');
    const storeType = queryText(query, 'storeType');
    let items = state.stores.map((s) => ({
      id: s.id,
      fpcId: s.fpcId,
      fpcName: s.fpcName,
      storeCode: s.storeCode,
      storeName: s.storeName,
      storeType: s.storeType,
      addressLine: s.addressLine,
      stateCode: s.stateCode,
      districtCode: s.districtCode,
      state: s.state,
      district: s.district,
      pinCode: s.pinCode,
      managerName: s.managerName,
      contactNumber: s.contactNumber,
      email: s.email,
      openingDate: s.openingDate,
      capacityValue: s.capacityValue,
      capacityUnit: s.capacityUnit,
      premisesType: s.premisesType,
      status: s.status,
      totalSales: s.totalSales,
      inventoryItems: s.inventoryItems,
      createdAtUtc: s.createdAtUtc,
      lastModifiedAtUtc: s.lastModifiedAtUtc,
    }));
    if (search) {
      items = items.filter((s) =>
        [s.storeName, s.storeCode, s.district, s.managerName, s.addressLine].some((v) => includesText(v, search))
      );
    }
    if (status && status !== 'All') items = items.filter((s) => s.status === status);
    if (district && district !== 'All') items = items.filter((s) => s.district === district);
    if (districtCode && districtCode !== 'All') items = items.filter((s) => String(s.districtCode) === districtCode);
    if (storeType && storeType !== 'All') items = items.filter((s) => s.storeType === storeType);
    return ok(pageResult(items, query, 10));
  }
  if (method === 'POST' && path === '/stores') {
    const count = state.stores.length;
    const districtCode = toNumber(body.districtCode, 2101);
    const created: StoreDetailsDto = {
      id: `demo-store-${count + 1}`,
      fpcId: DEMO_FPC_ID,
      fpcName: state.fpc.name,
      fpcCode: state.fpc.code ?? 'DEMO-FPC-001',
      storeName: toStringValue(body.storeName, `Sample Store ${count + 1} (Demo)`),
      storeCode: nextDemoStoreCode(DEMO_FPC_ID),
      storeType: (toStringValue(body.storeType, 'Warehouse') as StoreDetailsDto['storeType']),
      addressLine: toStringValue(body.addressLine, 'Sample Address'),
      stateCode: toNumber(body.stateCode, 21),
      districtCode,
      state: toStringValue(body.state, 'Odisha'),
      district: toStringValue(body.district, 'Sample District'),
      pinCode: toStringValue(body.pinCode, '750001'),
      managerName: toStringValue(body.managerName, 'Sample Storekeeper'),
      contactNumber: toStringValue(body.contactNumber, '0000000000'),
      email: toStringValue(body.email, 'store.demo@example.invalid'),
      openingDate: toStringValue(body.openingDate, sampleDate),
      capacityValue: body.capacityValue !== undefined ? toNumber(body.capacityValue, 0) : null,
      capacityUnit: toStringValue(body.capacityUnit, 'MT') || null,
      premisesType: toStringValue(body.premisesType, 'Owned') || null,
      status: toStringValue(body.status, 'Active') === 'Inactive' ? 'Inactive' : 'Active',
      totalSales: 0,
      inventoryItems: 0,
      bankAndKyc: {
        accountHolder: state.fpc.name,
        bankName: state.fpc.bankName ?? 'Demo State Bank (Sample)',
        maskedAccountNumber: 'XXXXXXXX0001',
        ifscCode: state.fpc.bankIfsc ?? 'DEMO0000001',
        maskedIdentityNumber: 'XXXXXXXX0000',
        kycStatus: 'Verified',
      },
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    };
    state.stores = [created, ...state.stores];
    return ok(created, 'Sample demo store created in memory.');
  }
  if ((m = path.match(/^\/stores\/([^/]+)\/status$/)) && (method === 'PATCH' || method === 'PUT')) {
    const existing = state.stores.find((s) => s.id === m![1]);
    if (!existing) return fail(404, 'Sample demo store not found.');
    const updated: StoreDetailsDto = {
      ...existing,
      status: toStringValue(body.status, existing.status) === 'Inactive' ? 'Inactive' : 'Active',
      lastModifiedAtUtc: DEMO_TS,
    };
    state.stores = state.stores.map((s) => (s.id === updated.id ? updated : s));
    return ok(updated);
  }
  if ((m = path.match(/^\/stores\/([^/]+)$/))) {
    const existing = state.stores.find((s) => s.id === m![1]);
    if (method === 'GET') return existing ? ok(existing) : fail(404, 'Sample demo store not found.');
    if (!existing) return fail(404, 'Sample demo store not found.');
    if (method === 'PUT' || method === 'PATCH') {
      const updated: StoreDetailsDto = {
        ...existing,
        storeName: toStringValue(body.storeName, existing.storeName),
        storeCode: existing.storeCode,
        storeType: toStringValue(body.storeType, existing.storeType) as StoreDetailsDto['storeType'],
        addressLine: toStringValue(body.addressLine, existing.addressLine),
        stateCode: body.stateCode !== undefined ? toNumber(body.stateCode, existing.stateCode ?? 21) : existing.stateCode,
        districtCode: body.districtCode !== undefined ? toNumber(body.districtCode, existing.districtCode ?? 2101) : existing.districtCode,
        state: toStringValue(body.state, existing.state),
        district: toStringValue(body.district, existing.district),
        pinCode: toStringValue(body.pinCode, existing.pinCode),
        managerName: toStringValue(body.managerName, existing.managerName),
        contactNumber: toStringValue(body.contactNumber, existing.contactNumber),
        email: toStringValue(body.email, existing.email),
        openingDate: toStringValue(body.openingDate, existing.openingDate),
        capacityValue: body.capacityValue !== undefined ? toNumber(body.capacityValue, existing.capacityValue ?? 0) : existing.capacityValue,
        capacityUnit: toStringValue(body.capacityUnit, existing.capacityUnit ?? '') || null,
        premisesType: toStringValue(body.premisesType, existing.premisesType ?? '') || null,
        status: toStringValue(body.status, existing.status) === 'Inactive' ? 'Inactive' : 'Active',
        lastModifiedAtUtc: DEMO_TS,
      };
      state.stores = state.stores.map((s) => (s.id === updated.id ? updated : s));
      return ok(updated, 'Sample demo store updated.');
    }
    if (method === 'DELETE') {
      state.stores = state.stores.filter((s) => s.id !== m![1]);
      return direct({ success: true, message: 'Sample demo store removed.' });
    }
  }
  return null;
}

const sampleDate = '2026-04-01';

function allPartnerSummaries(): BusinessPartnerSummaryDto[] {
  const map = new Map<string, BusinessPartnerSummaryDto>();
  for (const b of state.buyers) map.set(b.partner.id, b.partner);
  for (const s of state.suppliers) map.set(s.partner.id, s.partner);
  return [...map.values()];
}

function findBuyer(id: string): BuyerProfileDto | null {
  return state.buyers.find((b) => b.id === id) ?? null;
}

function findSupplier(id: string): SupplierProfileDto | null {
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

function handlePartners(req: ParsedRequest): DemoResult | null {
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

function unitToKg(quantity: number, unit: string): number {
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

function handleProcurement(req: ParsedRequest): DemoResult | null {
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

function handleSales(req: ParsedRequest): DemoResult | null {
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

function productGst(product: InputProductDto): { gstPercentage: number; cgst: number; sgst: number; igst: number } {
  const cgst = product.cgstRatePercent ?? 0;
  const sgst = product.sgstRatePercent ?? 0;
  const igst = product.igstRatePercent ?? cgst + sgst;
  return { gstPercentage: cgst + sgst || igst, cgst, sgst, igst };
}

function supplierLinkFor(product: InputProductDto, supplierId?: string) {
  if (supplierId) return product.supplierLinks.find((l) => l.supplierId === supplierId) ?? product.supplierLinks[0];
  return product.supplierLinks.find((l) => l.isPreferred) ?? product.supplierLinks[0];
}

function supplierUnitPrice(product: InputProductDto, supplierId?: string): number {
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

function handleSupplierProcurement(req: ParsedRequest): DemoResult | null {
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

function handleFarmerPurchases(req: ParsedRequest): DemoResult | null {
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

function handleCatalog(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/catalog/fpc-business-activities') {
    return ok(state.catalogue);
  }
  if (method === 'GET' && path === '/catalog/commodities/paged') {
    const search = queryText(query, 'search');
    const sectorId = queryText(query, 'sectorId');
    const activityId = queryText(query, 'activityId');
    const itemKind = queryText(query, 'itemKind');
    const isActive = queryText(query, 'isActive');
    let items = [...state.catalogue.commodities];
    if (search) items = items.filter((c) => [c.displayName, c.exactName, c.code, c.normalizedName].some((v) => includesText(v, search)));
    if (sectorId && sectorId !== 'All') items = items.filter((c) => c.sectorIds.includes(sectorId) || c.primarySectorId === sectorId);
    if (activityId && activityId !== 'All') items = items.filter((c) => c.businessActivityIds.includes(activityId));
    if (itemKind && itemKind !== 'All') items = items.filter((c) => c.itemKind === itemKind);
    if (isActive === 'true' || isActive === 'false') items = items.filter((c) => c.isActive === (isActive === 'true'));
    return ok(pageResult(items, query, 10));
  }
  if (method === 'GET' && path === '/catalog/activities/paged') {
    const search = queryText(query, 'search');
    const sectorId = queryText(query, 'sectorId');
    const role = queryText(query, 'role');
    const isActive = queryText(query, 'isActive');
    let items = [...state.catalogue.activities];
    if (search) items = items.filter((a) => [a.name, a.code, a.categoryGroup].some((v) => includesText(v, search)));
    if (sectorId && sectorId !== 'All') items = items.filter((a) => a.defaultSectorId === sectorId);
    if (role === 'Primary' || role === 'primary') items = items.filter((a) => a.canBePrimary);
    if (role === 'Other' || role === 'other') items = items.filter((a) => a.canBeOther);
    if (isActive === 'true' || isActive === 'false') items = items.filter((a) => a.isActive === (isActive === 'true'));
    return ok(pageResult(items, query, 10));
  }
  if (method === 'GET' && path === '/catalog/tax-configs/paged') {
    const search = queryText(query, 'search');
    const isActive = queryText(query, 'isActive');
    let items = [...state.taxConfigs];
    if (search) items = items.filter((t) => [t.commodityName, t.commodityCode].some((v) => includesText(v, search)));
    if (isActive === 'true' || isActive === 'false') items = items.filter((t) => t.isActive === (isActive === 'true'));
    return ok(pageResult(items, query, 10));
  }
  if (method === 'GET' && path === '/catalog/tax-configs') {
    return ok(state.taxConfigs);
  }
  if (method === 'POST' && path === '/catalog/tax-configs') {
    return ok(upsertTaxConfig(undefined, body), 'Sample demo GST configuration saved in memory.');
  }
  if ((m = path.match(/^\/catalog\/tax-configs\/([^/]+)\/status$/)) && (method === 'PATCH' || method === 'PUT')) {
    const existing = state.taxConfigs.find((t) => t.id === m![1]);
    if (!existing) return fail(404, 'Sample demo tax config not found.');
    const updated = { ...existing, isActive: Boolean(body.isActive), lastModifiedAtUtc: DEMO_TS };
    state.taxConfigs = state.taxConfigs.map((t) => (t.id === updated.id ? updated : t));
    return ok(updated);
  }
  if ((m = path.match(/^\/catalog\/tax-configs\/([^/]+)$/)) && (method === 'PUT' || method === 'PATCH')) {
    const existing = state.taxConfigs.find((t) => t.id === m![1]);
    if (!existing) return fail(404, 'Sample demo tax config not found.');
    return ok(upsertTaxConfig(existing, body), 'Sample demo GST configuration updated.');
  }
  if (method === 'GET' && path === '/catalog/commodities') return ok(state.catalogue.commodities);
  if (method === 'GET' && path === '/catalog/activities') return ok(state.catalogue.activities);
  if (method === 'POST' && path === '/catalog/commodities') {
    const created = buildCommodity(undefined, body);
    state.catalogue = { ...state.catalogue, commodities: [created, ...state.catalogue.commodities] };
    return ok(created, 'Sample demo commodity created in memory.');
  }
  if ((m = path.match(/^\/catalog\/commodities\/([^/]+)$/))) {
    const existing = state.catalogue.commodities.find((c) => c.id === m![1]);
    if (!existing) return fail(404, 'Sample demo commodity not found.');
    if (method === 'GET') return ok(existing);
    if (method === 'PUT' || method === 'PATCH') {
      const updated = buildCommodity(existing, body);
      state.catalogue = { ...state.catalogue, commodities: state.catalogue.commodities.map((c) => (c.id === updated.id ? updated : c)) };
      return ok(updated, 'Sample demo commodity updated.');
    }
  }
  if (method === 'POST' && path === '/catalog/activities') {
    const created = buildActivity(undefined, body);
    state.catalogue = { ...state.catalogue, activities: [created, ...state.catalogue.activities] };
    return ok(created, 'Sample demo business activity created in memory.');
  }
  if ((m = path.match(/^\/catalog\/activities\/([^/]+)$/))) {
    const existing = state.catalogue.activities.find((a) => a.id === m![1]);
    if (!existing) return fail(404, 'Sample demo business activity not found.');
    if (method === 'GET') return ok(existing);
    if (method === 'PUT' || method === 'PATCH') {
      const updated = buildActivity(existing, body);
      state.catalogue = { ...state.catalogue, activities: state.catalogue.activities.map((a) => (a.id === updated.id ? updated : a)) };
      return ok(updated, 'Sample demo business activity updated.');
    }
  }
  return null;
}

function upsertTaxConfig(
  existing: (typeof state.taxConfigs)[number] | undefined,
  body: Record<string, unknown>
): (typeof state.taxConfigs)[number] {
  const commodityId = toStringValue(body.commodityId, existing?.commodityId ?? state.catalogue.commodities[0].id);
  const commodity = state.catalogue.commodities.find((c) => c.id === commodityId);
  const cgst = toNumber(body.cgstRatePercent, existing?.cgstRatePercent ?? 0);
  const sgst = toNumber(body.sgstRatePercent, existing?.sgstRatePercent ?? 0);
  const config = {
    id: existing?.id ?? `demo-tax-${state.taxConfigs.length + 1}`,
    commodityId,
    commodityCode: commodity?.code ?? existing?.commodityCode ?? 'DEMO-COMM',
    commodityName: commodity?.displayName ?? existing?.commodityName ?? 'Sample Commodity (Demo)',
    itemKind: commodity?.itemKind ?? existing?.itemKind ?? 'PRODUCE',
    cgstRatePercent: cgst,
    sgstRatePercent: sgst,
    igstRatePercent: toNumber(body.igstRatePercent, existing?.igstRatePercent ?? cgst + sgst),
    combinedIntraRatePercent: cgst + sgst,
    effectiveFromDate: toStringValue(body.effectiveFromDate, existing?.effectiveFromDate ?? sampleDate),
    effectiveToDate: toStringValue(body.effectiveToDate, existing?.effectiveToDate ?? '') || null,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing?.isActive ?? true,
    createdAtUtc: existing?.createdAtUtc ?? DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
  };
  if (existing) state.taxConfigs = state.taxConfigs.map((t) => (t.id === existing.id ? config : t));
  else state.taxConfigs = [config, ...state.taxConfigs];
  return config;
}

function buildCommodity(
  existing: (typeof state.catalogue.commodities)[number] | undefined,
  body: Record<string, unknown>
): (typeof state.catalogue.commodities)[number] {
  const exactName = toStringValue(body.exactName, existing?.exactName ?? 'Sample Commodity');
  const displayName = toStringValue(body.displayName, existing?.displayName ?? exactName);
  const primarySectorId = toStringValue(body.primarySectorId, existing?.primarySectorId ?? '') || null;
  const sector = state.catalogue.sectors.find((s) => s.id === primarySectorId);
  return {
    id: existing?.id ?? `commodity-demo-${state.catalogue.commodities.length + 1}`,
    code: toStringValue(body.code, existing?.code ?? `DEMO-COMM-${state.catalogue.commodities.length + 1}`),
    exactName,
    displayName,
    normalizedName: exactName.trim().toLowerCase(),
    primarySectorId,
    primarySectorName: sector?.name ?? existing?.primarySectorName ?? null,
    sectorIds: Array.isArray(body.sectorIds) ? body.sectorIds.map((v) => toStringValue(v)) : existing?.sectorIds ?? (primarySectorId ? [primarySectorId] : []),
    businessActivityIds: Array.isArray(body.businessActivityIds) ? body.businessActivityIds.map((v) => toStringValue(v)) : existing?.businessActivityIds ?? [],
    itemKind: (toStringValue(body.itemKind, existing?.itemKind ?? 'PRODUCE') as (typeof state.catalogue.commodities)[number]['itemKind']),
    legacyAliases: Array.isArray(body.legacyAliases) ? body.legacyAliases.map((v) => toStringValue(v)) : existing?.legacyAliases ?? [],
    displayOrder: toNumber(body.displayOrder, existing?.displayOrder ?? state.catalogue.commodities.length + 1),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing?.isActive ?? true,
  };
}

function buildActivity(
  existing: (typeof state.catalogue.activities)[number] | undefined,
  body: Record<string, unknown>
): (typeof state.catalogue.activities)[number] {
  const defaultSectorId = toStringValue(body.defaultSectorId, existing?.defaultSectorId ?? '') || null;
  const sector = state.catalogue.sectors.find((s) => s.id === defaultSectorId);
  return {
    id: existing?.id ?? `activity-demo-${state.catalogue.activities.length + 1}`,
    code: toStringValue(body.code, existing?.code ?? `DEMO-ACT-${state.catalogue.activities.length + 1}`),
    name: toStringValue(body.name, existing?.name ?? 'Sample Business Activity'),
    categoryGroup: toStringValue(body.categoryGroup, existing?.categoryGroup ?? 'Sample Group'),
    defaultSectorId,
    defaultSectorName: sector?.name ?? existing?.defaultSectorName ?? null,
    canBePrimary: body.canBePrimary !== undefined ? Boolean(body.canBePrimary) : existing?.canBePrimary ?? true,
    canBeOther: body.canBeOther !== undefined ? Boolean(body.canBeOther) : existing?.canBeOther ?? false,
    isServiceActivity: body.isServiceActivity !== undefined ? Boolean(body.isServiceActivity) : existing?.isServiceActivity ?? false,
    legacyAliases: Array.isArray(body.legacyAliases) ? body.legacyAliases.map((v) => toStringValue(v)) : existing?.legacyAliases ?? [],
    recommendedCommodityIds: Array.isArray(body.recommendedCommodityIds) ? body.recommendedCommodityIds.map((v) => toStringValue(v)) : existing?.recommendedCommodityIds ?? [],
    otherCommodityIds: existing?.otherCommodityIds ?? [],
    displayOrder: toNumber(body.displayOrder, existing?.displayOrder ?? state.catalogue.activities.length + 1),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing?.isActive ?? true,
  };
}

function handleIdentity(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'POST' && (path === '/identity/resolve' || path === '/persons/confirm-identity')) {
    if (path === '/persons/confirm-identity') {
      return ok({ personId: `demo-person-${Date.now()}`, confirmationStatus: 'Confirmed' });
    }
    return ok({ status: 'NoMatch', exactMatch: null, candidates: [] });
  }
  if ((m = path.match(/^\/identity\/persons\/([^/]+)\/prefill$/)) && method === 'GET') {
    const farmer = state.farmers.find((f) => f.personId === m![1]);
    if (farmer) {
      return ok({
        personId: m![1],
        fullName: farmer.fullName,
        fatherOrSpouseName: farmer.fatherOrSpouseName,
        gender: farmer.gender,
        dateOfBirth: farmer.dateOfBirth,
        socialCategory: farmer.socialCategory,
        occupation: farmer.occupation,
        mobileNumber: farmer.mobileNumber,
        maskedMobileNumber: farmer.maskedMobileNumber,
        alternateMobileNumber: farmer.alternateMobileNumber,
        maskedAadhaar: farmer.maskedAadhaar,
        aadhaarLastFour: farmer.aadhaarLastFour,
        state: farmer.state,
        district: farmer.district,
        block: farmer.blockName,
        gramPanchayat: farmer.gramPanchayat,
        village: farmer.village,
        pinCode: farmer.pinCode,
        postalAddress: farmer.postalAddress,
        farmerId: farmer.id,
        farmerCode: farmer.memberCode,
      });
    }
    const shareholder = state.shareholders.find((s) => s.personId === m![1]);
    if (shareholder) {
      return ok({
        personId: m![1],
        fullName: shareholder.fullName,
        fatherOrSpouseName: shareholder.fatherOrSpouseName,
        gender: shareholder.gender,
        dateOfBirth: shareholder.dateOfBirth,
        socialCategory: shareholder.socialCategory,
        occupation: shareholder.occupation,
        mobileNumber: shareholder.mobileNumber,
        maskedMobileNumber: shareholder.maskedMobileNumber,
        maskedAadhaar: shareholder.maskedAadhaar,
        aadhaarLastFour: shareholder.aadhaarLastFour,
        state: shareholder.state,
        district: shareholder.district,
        block: shareholder.blockName,
        gramPanchayat: shareholder.gramPanchayat,
        village: shareholder.village,
        pinCode: shareholder.pinCode,
        postalAddress: shareholder.postalAddress,
        shareholderId: shareholder.id,
        shareholderCode: shareholder.shareholderCode,
      });
    }
    return fail(404, 'Sample demo person not found.');
  }
  if (method === 'POST' && path === '/identity/reveal-pii') {
    return ok({
      targetType: toStringValue(body.targetType, 'PersonAadhaar'),
      recordId: toStringValue(body.recordId, 'demo-record'),
      unmaskedValue: '000000000000',
      maskedValue: 'XXXXXXXX0000',
      expiresAfterSeconds: 60,
      revealedAtUtc: DEMO_TS,
    });
  }
  if ((m = path.match(/^\/bank-accounts\/person\/([^/]+)$/)) && method === 'GET') {
    const farmer = state.farmers.find((f) => f.personId === m![1]);
    if (farmer) {
      const accounts = (state.farmerBankAccounts[farmer.id] ?? []).map((a) => ({
        id: a.id,
        personId: m![1],
        accountHolderName: a.accountHolderName,
        maskedAccountNumber: a.maskedAccountNumber,
        accountNumberLastFour: '0001',
        ifscCode: a.ifscCode,
        bankName: a.bankName,
        branchName: a.branchName,
        accountType: a.accountType,
        isPrimary: a.isPrimary,
        isUpiLinked: false,
        createdAtUtc: DEMO_TS,
      }));
      return ok(accounts);
    }
    return ok([]);
  }
  if (method === 'POST' && path === '/bank-accounts') {
    const accountNumber = toStringValue(body.accountNumber, '000000000000');
    return ok({
      id: `demo-bank-${Date.now()}`,
      personId: toStringValue(body.personId, 'demo-person'),
      accountHolderName: toStringValue(body.accountHolderName, 'Sample Account Holder'),
      maskedAccountNumber: `XXXXXXXX${accountNumber.slice(-4)}`,
      accountNumberLastFour: accountNumber.slice(-4),
      ifscCode: toStringValue(body.ifscCode, 'DEMO0000001'),
      bankName: toStringValue(body.bankName, 'Demo State Bank (Sample)'),
      branchName: toStringValue(body.branchName, 'Sample Branch'),
      accountType: toStringValue(body.accountType, 'Savings'),
      isPrimary: Boolean(body.isPrimary),
      isUpiLinked: Boolean(body.isUpiLinked),
      createdAtUtc: DEMO_TS,
    });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)\/primary$/)) && (method === 'PATCH' || method === 'PUT' || method === 'POST')) {
    return ok({ id: m![1], isPrimary: true });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)\/reveal$/)) && method === 'POST') {
    return ok({
      bankAccountId: m![1],
      accountNumber: '000000000000',
      maskedAccountNumber: 'XXXXXXXX0001',
      bankName: 'Demo State Bank (Sample)',
      ifscCode: 'DEMO0000001',
    });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)$/)) && method === 'DELETE') {
    return direct({ success: true, message: 'Sample demo bank account removed.' });
  }
  if (method === 'GET' && path === '/member-documents') {
    const ownerScope = queryText(query, 'ownerScope').toUpperCase();
    const ownerId = queryText(query, 'ownerId');
    return ok(state.memberDocuments[`${ownerScope}:${ownerId}`] ?? []);
  }
  if (method === 'POST' && path === '/member-documents') {
    const info = fileUploadInfo(req.formData, body);
    const ownerScope = toStringValue(body.ownerScope, 'FARMER').toUpperCase();
    const ownerId = toStringValue(body.ownerId, 'demo-owner');
    const doc = {
      id: `demo-member-doc-${Date.now()}`,
      ownerScope,
      personId: toStringValue(body.personId, 'demo-person'),
      farmerId: toStringValue(body.farmerId, '') || null,
      farmerSurveyId: toStringValue(body.farmerSurveyId, '') || null,
      shareholderId: toStringValue(body.shareholderId, '') || null,
      documentType: toStringValue(body.documentType, 'MemberDocument'),
      documentSlotKey: toStringValue(body.documentSlotKey, '') || null,
      versionNumber: 1,
      isLatest: true,
      fileName: info.fileName,
      contentType: info.contentType,
      fileSizeBytes: info.sizeBytes,
      uploadStatus: 'Attached',
      amendmentNotes: null,
      effectiveDate: null,
      expiryDate: null,
      uploadedAtUtc: DEMO_TS,
    };
    const key = `${ownerScope}:${ownerId}`;
    state.memberDocuments[key] = [...(state.memberDocuments[key] ?? []), doc as never];
    return ok(doc, 'Sample demo document attached (not uploaded).');
  }
  if ((m = path.match(/^\/member-documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo document content (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/member-documents\/([^/]+)$/)) && method === 'DELETE') {
    return direct({ success: true, message: 'Sample demo document removed.' });
  }
  return null;
}

function handleLocations(req: ParsedRequest): DemoResult | null {
  const { method, path, query } = req;
  let m: RegExpMatchArray | null;
  if (method === 'GET' && path === '/locations/states') {
    return ok(state.states);
  }
  if ((m = path.match(/^\/locations\/states\/(\d+)\/districts$/)) && method === 'GET') {
    return ok(state.districts[Number(m![1])] ?? []);
  }
  if ((m = path.match(/^\/locations\/districts\/(\d+)\/villages$/)) && method === 'GET') {
    const search = queryText(query, 'search');
    let items = state.villages[Number(m![1])] ?? [];
    if (search) items = items.filter((v) => includesText(v.name, search));
    const page = Math.max(1, toNumber(query.get('page'), 1));
    const pageSize = Math.max(1, toNumber(query.get('pageSize'), 50));
    const totalCount = items.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const start = (page - 1) * pageSize;
    const pageItems = items.slice(start, start + pageSize);
    return ok({
      items: pageItems,
      totalCount,
      pageNumber: page,
      pageSize,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
      firstItemIndex: totalCount === 0 ? 0 : start + 1,
      lastItemIndex: start + pageItems.length,
    });
  }
  return null;
}

interface DemoInventoryStock {
  storeId: string;
  quantityOnHand: number;
  reservedQuantity: number;
}

interface DemoCommodityInventory {
  commodityId: string;
  code: string;
  name: string;
  unit: string;
  valuationRatePerKg: number | null;
  reorderLevelKg: number | null;
  stocks: DemoInventoryStock[];
}

interface DemoFarmerProductInventory {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  isActive: boolean;
  stocks: DemoInventoryStock[];
}

interface DemoInventoryState {
  commodities: DemoCommodityInventory[];
  farmerProducts: DemoFarmerProductInventory[];
  movements: InventoryMovementDto[];
  nextNumber: number;
}

function demoInvStore(storeId: string): { storeName: string; storeCode: string } {
  const store = state.stores.find((s) => s.id === storeId);
  return {
    storeName: store?.storeName ?? 'Sample Godown (Demo)',
    storeCode: store?.storeCode ?? 'DEMO-STR-00',
  };
}

function demoInvStock(
  storeId: string,
  quantityOnHand: number,
  reservedQuantity = 0
): DemoInventoryStock {
  return { storeId, quantityOnHand, reservedQuantity };
}

function demoInvCommodity(
  commodityId: string,
  code: string,
  name: string,
  unit: string,
  valuationRatePerKg: number | null,
  reorderLevelKg: number | null,
  stocks: DemoInventoryStock[]
): DemoCommodityInventory {
  return { commodityId, code, name, unit, valuationRatePerKg, reorderLevelKg, stocks };
}

function demoInvFarmerProduct(
  id: string,
  code: string,
  name: string,
  category: string,
  unit: string,
  stocks: DemoInventoryStock[]
): DemoFarmerProductInventory {
  return { id, code, name, category, unit, isActive: true, stocks };
}

function demoInvMovement(
  id: string,
  referenceNumber: string,
  commodityId: string,
  itemType: InventoryItemType,
  itemName: string,
  unit: string,
  movementType: InventoryMovementKind,
  quantity: number,
  godownLabel: string,
  note: string | null,
  createdAtUtc: string,
  sourceType: string,
  fromStoreId: string | null = null,
  toStoreId: string | null = null
): InventoryMovementDto {
  const movementLabel =
    movementType === 'StockIn' ? 'Stock IN' : movementType === 'StockOut' ? 'Stock OUT' : 'Transfer';
  return {
    id,
    referenceNumber,
    itemId: commodityId,
    commodityId,
    itemType,
    itemName,
    unit,
    movementType,
    movementLabel,
    quantity,
    fromStoreId,
    fromStoreName: fromStoreId ? demoInvStore(fromStoreId).storeName : null,
    toStoreId,
    toStoreName: toStoreId ? demoInvStore(toStoreId).storeName : null,
    godownLabel,
    status: 'Posted',
    note,
    sourceType,
    createdAtUtc,
  };
}

function createInitialDemoInventoryState(): DemoInventoryState {
  const commodities: DemoCommodityInventory[] = [
    demoInvCommodity('demo-inv-com-1', 'COM-001', 'Paddy', 'kg', 33, 5000, [
      demoInvStock('demo-store-1', 42100, 1200),
    ]),
    demoInvCommodity('demo-inv-com-2', 'COM-002', 'Grade A', 'kg', 30, 2000, [
      demoInvStock('demo-store-2', 19000),
    ]),
    demoInvCommodity('demo-inv-com-3', 'COM-003', 'Maize', 'kg', 20, 1000, [
      demoInvStock('demo-store-3', 7850),
    ]),
    demoInvCommodity('demo-inv-com-4', 'COM-004', 'Arhar', 'kg', 26.2, 1000, [
      demoInvStock('demo-store-2', 850),
      demoInvStock('demo-store-3', 2650),
    ]),
    demoInvCommodity('demo-inv-com-5', 'COM-005', 'Ragi', 'kg', 20, 1000, [
      demoInvStock('demo-store-3', 2400),
    ]),
    demoInvCommodity('demo-inv-com-6', 'COM-006', 'Mustard', 'kg', 25, 3000, [
      demoInvStock('demo-store-3', 2100),
    ]),
  ];

  const farmerProducts: DemoFarmerProductInventory[] = [
    demoInvFarmerProduct('demo-inv-fp-1', 'FRP-001', 'Paddy seed', 'Seeds', 'kg', [
      demoInvStock('demo-store-1', 500),
      demoInvStock('demo-store-2', 275),
    ]),
    demoInvFarmerProduct('demo-inv-fp-2', 'FRP-002', 'Maize seed', 'Seeds', 'kg', [
      demoInvStock('demo-store-1', 59),
    ]),
    demoInvFarmerProduct('demo-inv-fp-3', 'FRP-003', 'Urea', 'Fertiliser', 'bags', [
      demoInvStock('demo-store-1', 401),
    ]),
    demoInvFarmerProduct('demo-inv-fp-4', 'FRP-004', 'DAP', 'Fertiliser', 'bags', [
      demoInvStock('demo-store-2', 120),
    ]),
    demoInvFarmerProduct('demo-inv-fp-5', 'FRP-005', 'Compost', 'Organic', 'bags', [
      demoInvStock('demo-store-1', 258),
    ]),
    demoInvFarmerProduct('demo-inv-fp-6', 'FRP-006', 'Neem oil', 'Pesticide', 'litre', [
      demoInvStock('demo-store-2', 40),
    ]),
    demoInvFarmerProduct('demo-inv-fp-7', 'FRP-007', 'Bio pesticide', 'Pesticide', 'litre', [
      demoInvStock('demo-store-2', 25),
    ]),
    demoInvFarmerProduct('demo-inv-fp-8', 'FRP-008', 'Hand sprayer', 'Equipment', 'piece', [
      demoInvStock('demo-store-3', 12),
    ]),
    demoInvFarmerProduct('demo-inv-fp-9', 'FRP-009', 'Hand tools', 'Equipment', 'piece', [
      demoInvStock('demo-store-3', 30),
    ]),
    demoInvFarmerProduct('demo-inv-fp-10', 'FRP-010', 'Seed kit', 'Kits', 'kit', [
      demoInvStock('demo-store-2', 20),
    ]),
    demoInvFarmerProduct('demo-inv-fp-11', 'FRP-011', 'Nutrient pack', 'Nutrition', 'pack', [
      demoInvStock('demo-store-3', 15),
    ]),
    demoInvFarmerProduct('demo-inv-fp-12', 'FRP-012', 'Micronutrient', 'Nutrition', 'pack', [
      demoInvStock('demo-store-3', 10),
    ]),
  ];

  const movements: InventoryMovementDto[] = [
    demoInvMovement(
      'demo-inv-mov-1',
      'FP-2026-00125',
      'demo-inv-com-1',
      'Commodity',
      'Paddy',
      'kg',
      'StockIn',
      500,
      'Central',
      'Sample farmer purchase inward',
      DEMO_TS,
      'Produce Purchase',
      null,
      'demo-store-1'
    ),
    demoInvMovement(
      'demo-inv-mov-2',
      'SO-2026-00045',
      'demo-inv-com-1',
      'Commodity',
      'Paddy',
      'kg',
      'StockOut',
      200,
      'North',
      'Sample sales order dispatch',
      DEMO_TS,
      'Sales Dispatch',
      'demo-store-2',
      null
    ),
    demoInvMovement(
      'demo-inv-mov-3',
      'GRN-2026-00120',
      'demo-inv-fp-3',
      'FarmerProduct',
      'Urea',
      'bags',
      'StockIn',
      97,
      'Central',
      'Sample goods receipt inward',
      DEMO_TS,
      'Goods Receipt',
      null,
      'demo-store-1'
    ),
  ];

  return { commodities, farmerProducts, movements, nextNumber: 1 };
}

function demoCommodityTotals(item: DemoCommodityInventory): {
  onHand: number;
  reserved: number;
  available: number;
  godownCount: number;
} {
  const onHand = item.stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);
  const reserved = item.stocks.reduce((sum, stock) => sum + stock.reservedQuantity, 0);
  return {
    onHand,
    reserved,
    available: onHand - reserved,
    godownCount: item.stocks.filter(
      (stock) => stock.quantityOnHand > 0 || stock.reservedQuantity > 0
    ).length,
  };
}

function toDemoCommodityRow(item: DemoCommodityInventory): InventoryCommodityRowDto {
  const totals = demoCommodityTotals(item);
  const isOutOfStock = totals.onHand <= 0;
  const isLowStock =
    totals.onHand > 0 && item.reorderLevelKg != null && totals.available <= item.reorderLevelKg;
  return {
    commodityId: item.commodityId,
    fpcId: DEMO_FPC_ID,
    fpcName: 'Sample FPC (Demo)',
    code: item.code,
    name: item.name,
    unit: item.unit,
    godownCount: totals.godownCount,
    onHandQuantity: totals.onHand,
    reservedQuantity: totals.reserved,
    availableQuantity: totals.available,
    valuationRatePerKg: item.valuationRatePerKg,
    stockValue:
      item.valuationRatePerKg == null ? null : totals.onHand * item.valuationRatePerKg,
    reorderLevelKg: item.reorderLevelKg,
    isOutOfStock,
    isLowStock,
    stockStatus: isOutOfStock ? 'OutOfStock' : isLowStock ? 'LowStock' : 'InStock',
    settingsUpdatedAtUtc: null,
  };
}

function buildDemoCommodityRows(query: URLSearchParams): InventoryCommodityRowDto[] {
  const search = queryText(query, 'search');
  const storeId = queryText(query, 'storeId');
  const stockStatus = queryText(query, 'stockStatus').toLowerCase();
  const sortBy = queryText(query, 'sortBy').toLowerCase();
  const sortDescending =
    queryText(query, 'sortDirection').toLowerCase() === 'desc' ||
    (!queryText(query, 'sortDirection') && queryText(query, 'sortDescending') === 'true');

  let rows = demoInventory.commodities.map(toDemoCommodityRow);

  if (search) {
    rows = rows.filter(
      (row) => includesText(row.name, search) || includesText(row.code, search)
    );
  }
  if (storeId) {
    const storeIds = new Set(
      demoInventory.commodities
        .filter((item) =>
          item.stocks.some(
            (stock) =>
              stock.storeId === storeId &&
              (stock.quantityOnHand > 0 || stock.reservedQuantity > 0)
          )
        )
        .map((item) => item.commodityId)
    );
    rows = rows.filter((row) => storeIds.has(row.commodityId));
  }
  if (stockStatus && stockStatus !== 'all') {
    if (stockStatus === 'instock') rows = rows.filter((row) => row.stockStatus === 'InStock');
    else if (stockStatus === 'lowstock') rows = rows.filter((row) => row.stockStatus === 'LowStock');
    else if (stockStatus === 'outofstock') rows = rows.filter((row) => row.stockStatus === 'OutOfStock');
    else if (stockStatus === 'reordernotconfigured') {
      rows = rows.filter((row) => row.reorderLevelKg == null);
    }
  }

  const statusRank = (row: InventoryCommodityRowDto) =>
    row.stockStatus === 'OutOfStock' ? 0 : row.stockStatus === 'LowStock' ? 1 : 2;
  const valueFor = (row: InventoryCommodityRowDto): string | number => {
    switch (sortBy) {
      case 'code':
        return row.code.toLowerCase();
      case 'godowns':
      case 'godowncount':
        return row.godownCount;
      case 'onhand':
        return row.onHandQuantity;
      case 'reserved':
        return row.reservedQuantity;
      case 'available':
        return row.availableQuantity;
      case 'valuationrate':
        return row.valuationRatePerKg ?? -1;
      case 'stockvalue':
        return row.stockValue ?? -1;
      case 'reorderlevel':
        return row.reorderLevelKg ?? -1;
      case 'status':
        return statusRank(row);
      default:
        return row.name.toLowerCase();
    }
  };

  rows.sort((a, b) => {
    const av = valueFor(a);
    const bv = valueFor(b);
    const diff =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
    return sortDescending ? -diff : diff;
  });

  return rows;
}

function summarizeDemoCommodities(rows: InventoryCommodityRowDto[]): InventoryCommoditySummaryDto {
  const valuationConfiguredCount = rows.filter((row) => row.valuationRatePerKg != null).length;
  const valuationNotConfiguredCount = rows.length - valuationConfiguredCount;
  return {
    totalCommodities: rows.length,
    totalOnHandKg: rows.reduce((sum, row) => sum + row.onHandQuantity, 0),
    totalReservedKg: rows.reduce((sum, row) => sum + row.reservedQuantity, 0),
    totalAvailableKg: rows.reduce((sum, row) => sum + row.availableQuantity, 0),
    inStockCount: rows.filter((row) => row.stockStatus === 'InStock').length,
    lowStockCount: rows.filter((row) => row.stockStatus === 'LowStock').length,
    outOfStockCount: rows.filter((row) => row.stockStatus === 'OutOfStock').length,
    valuationConfiguredCount,
    valuationNotConfiguredCount,
    valuationPartial: valuationConfiguredCount > 0 && valuationNotConfiguredCount > 0,
    totalStockValue: rows.reduce((sum, row) => sum + (row.stockValue ?? 0), 0),
    reorderConfiguredCount: rows.filter((row) => row.reorderLevelKg != null).length,
    reorderNotConfiguredCount: rows.filter((row) => row.reorderLevelKg == null).length,
  };
}

function buildDemoCommodityRegister(query: URLSearchParams): InventoryCommodityRegisterDto {
  const filteredRows = buildDemoCommodityRows(query);
  const paged = pageResult(filteredRows, query, 10);
  const summary = summarizeDemoCommodities(filteredRows);
  return { ...paged, summary };
}

function toDemoInventoryItemDto(
  item: DemoCommodityInventory | DemoFarmerProductInventory,
  itemType: InventoryItemType
): InventoryItemDto {
  const isCommodity = itemType === 'Commodity';
  const totals = isCommodity
    ? demoCommodityTotals(item as DemoCommodityInventory)
    : (() => {
        const stocks = (item as DemoFarmerProductInventory).stocks;
        const onHand = stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);
        const reserved = stocks.reduce((sum, stock) => sum + stock.reservedQuantity, 0);
        return { onHand, reserved, available: onHand - reserved };
      })();
  const commodity = isCommodity ? (item as DemoCommodityInventory) : null;
  const valuationRatePerKg = commodity?.valuationRatePerKg ?? null;
  const reorderLevelKg = commodity?.reorderLevelKg ?? null;
  const isOutOfStock = totals.onHand <= 0;
  const isLowStock =
    totals.onHand > 0 && reorderLevelKg != null && totals.available <= reorderLevelKg;
  return {
    id: commodity ? commodity.commodityId : (item as DemoFarmerProductInventory).id,
    fpcId: DEMO_FPC_ID,
    itemType,
    code: item.code,
    name: item.name,
    category: commodity ? 'Produce' : (item as DemoFarmerProductInventory).category,
    unit: item.unit,
    quantityOnHand: totals.onHand,
    reservedQuantity: totals.reserved,
    availableQuantity: totals.available,
    valuationRatePerKg,
    stockValue: valuationRatePerKg == null ? null : totals.onHand * valuationRatePerKg,
    reorderLevelKg,
    isLowStock,
    isOutOfStock,
    isActive: commodity ? true : (item as DemoFarmerProductInventory).isActive,
    stocks: item.stocks.map((stock) => {
      const info = demoInvStore(stock.storeId);
      return {
        storeId: stock.storeId,
        storeName: info.storeName,
        storeCode: info.storeCode,
        quantityOnHand: stock.quantityOnHand,
        reservedQuantity: stock.reservedQuantity,
        availableQuantity: stock.quantityOnHand - stock.reservedQuantity,
      };
    }),
    createdAtUtc: DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
  };
}

function demoInventoryNextRef(prefix: string): string {
  const number = demoInventory.nextNumber++;
  return `${prefix}-2026-${String(number).padStart(4, '0')}`;
}

function demoCsvCell(value: string | number | null): string {
  if (value == null) return 'Not configured';
  return `"${String(value).replace(/"/g, '""')}"`;
}

function buildDemoCommodityCsv(query: URLSearchParams): string {
  const rows = buildDemoCommodityRows(query);
  const header = [
    'Commodity',
    'Code',
    'Godowns',
    'On Hand (kg)',
    'Reserved (kg)',
    'Available (kg)',
    'Valuation Rate (INR/kg)',
    'Stock Value (INR)',
    'Reorder Level (kg)',
    'Status',
  ];
  const lines = rows.map((row) => [
    demoCsvCell(row.name),
    demoCsvCell(row.code),
    demoCsvCell(row.godownCount),
    demoCsvCell(row.onHandQuantity),
    demoCsvCell(row.reservedQuantity),
    demoCsvCell(row.availableQuantity),
    demoCsvCell(row.valuationRatePerKg),
    demoCsvCell(row.stockValue),
    demoCsvCell(row.reorderLevelKg),
    demoCsvCell(row.isOutOfStock ? 'OutOfStock' : row.isLowStock ? 'LowStock' : 'InStock'),
  ]);
  return [header.map((cell) => demoCsvCell(cell)).join(','), ...lines.map((line) => line.join(','))].join(
    '\n'
  );
}

function handleInventory(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/inventory/overview') {
    const days = toNumber(queryText(query, 'days'), 7);
    const commodityItems = demoInventory.commodities;
    const commodityRows = commodityItems.map(toDemoCommodityRow);
    const summary = summarizeDemoCommodities(commodityRows);
    const farmerItems = demoInventory.farmerProducts;
    const farmerQty = (item: DemoFarmerProductInventory) =>
      item.stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);

    const unitBuckets = new Map<
      string,
      { total: number; items: { commodityId: string; name: string; quantity: number; unit: string }[] }
    >();
    for (const item of farmerItems) {
      const normalized = item.unit.toLowerCase();
      const bucket =
        ['kg', 'kgs', 'kilogram', 'kilograms'].includes(normalized)
          ? 'KG'
          : ['bag', 'bags'].includes(normalized)
            ? 'BAGS'
            : 'OTHER UNITS';
      const current = unitBuckets.get(bucket) ?? { total: 0, items: [] };
      current.total += farmerQty(item);
      current.items.push({
        commodityId: item.id,
        name: item.name,
        quantity: farmerQty(item),
        unit: item.unit,
      });
      unitBuckets.set(bucket, current);
    }

    const trendLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const trendIn = [650, 780, 520, 890, 710, 760, 600];
    const trendOut = [320, 450, 380, 500, 330, 420, 340];
    const trendDates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      return date.toISOString().slice(0, 10);
    });

    const storeIds = ['demo-store-1', 'demo-store-2', 'demo-store-3'];
    const godownDistribution = storeIds.map((storeId) => {
      const store = demoInvStore(storeId);
      const commodityQuantity = commodityItems.reduce((sum, item) => {
        const stock = item.stocks.find((s) => s.storeId === storeId);
        return sum + (stock?.quantityOnHand ?? 0);
      }, 0);
      const farmerProductQuantity = farmerItems.reduce((sum, item) => {
        const stock = item.stocks.find((s) => s.storeId === storeId);
        return sum + (stock?.quantityOnHand ?? 0);
      }, 0);
      return {
        storeId,
        storeName: store.storeName,
        commodityQuantity,
        commodityUnit: 'kg',
        farmerProductQuantity,
        farmerProductUnit: 'units',
      };
    });

    const activeReservationCount = commodityItems.reduce(
      (count, item) => count + item.stocks.filter((stock) => stock.reservedQuantity > 0).length,
      0
    );

    const overview: InventoryOverviewDto = {
      totalCommodityItems: summary.totalCommodities,
      totalCommodityQuantity: summary.totalOnHandKg,
      commodityUnit: 'kg',
      lowStockCommodityCount: summary.lowStockCount,
      totalFarmerProducts: farmerItems.length,
      lowStockFarmerProductCount: 0,
      farmerProductLowStockConfigured: false,
      totalGodowns: Math.max(3, state.stores.length),
      activeGodowns: Math.max(3, state.stores.length),
      activeReservationCount,
      totalReservedQuantity: summary.totalReservedKg,
      commodityInventoryValue: summary.valuationConfiguredCount === 0 ? null : summary.totalStockValue,
      commodityValuationPartial: summary.valuationPartial,
      unconfiguredCommodityValuationCount: summary.valuationNotConfiguredCount,
      farmerProductInventoryValue: null,
      stockInTodayQuantity: 2500,
      stockOutTodayQuantity: 1200,
      todayUnit: 'kg',
      farmerProductUnit: 'bags',
      farmerProductStockInTodayQuantity: 120,
      farmerProductStockOutTodayQuantity: 35,
      commodityDistribution: commodityRows
        .slice()
        .sort((a, b) => b.onHandQuantity - a.onHandQuantity)
        .map((row) => ({
          commodityId: row.commodityId,
          name: row.name,
          quantity: row.onHandQuantity,
          unit: row.unit,
        })),
      farmerProductsByUnit: Array.from(unitBuckets.entries()).map(([unit, value]) => ({
        unit,
        totalQuantity: value.total,
        items: value.items,
      })),
      movementTrend: trendLabels.map((label, index) => ({
        date: trendDates[index],
        label,
        inQuantity: trendIn[index],
        outQuantity: trendOut[index],
      })),
      godownDistribution,
      recentOperations: demoInventory.movements.slice(0, 8),
      selectedDays: days,
    };
    return ok(overview);
  }

  if (method === 'GET' && path === '/inventory/commodities') {
    return ok(buildDemoCommodityRegister(query));
  }

  if (method === 'GET' && path === '/inventory/commodities/export') {
    return { data: buildDemoCommodityCsv(query) };
  }

  if ((m = path.match(/^\/inventory\/commodities\/([^/]+)\/settings$/)) && method === 'PUT') {
    const commodity = demoInventory.commodities.find((item) => item.commodityId === m![1]);
    if (!commodity) return fail(404, 'Sample demo commodity not found.');
    const parseSetting = (value: unknown): number | null => {
      if (value === null || value === undefined || value === '') return null;
      return toNumber(value, 0);
    };
    const valuationRatePerKg = parseSetting(body.valuationRatePerKg);
    const reorderLevelKg = parseSetting(body.reorderLevelKg);
    if (valuationRatePerKg != null && (valuationRatePerKg < 0 || !Number.isFinite(valuationRatePerKg))) {
      return fail(400, 'Valuation rate must be zero or greater.');
    }
    if (reorderLevelKg != null && (reorderLevelKg < 0 || !Number.isFinite(reorderLevelKg))) {
      return fail(400, 'Reorder level must be zero or greater.');
    }
    commodity.valuationRatePerKg = valuationRatePerKg;
    commodity.reorderLevelKg = reorderLevelKg;
    return ok({
      commodityId: commodity.commodityId,
      fpcId: DEMO_FPC_ID,
      commodityCode: commodity.code,
      commodityName: commodity.name,
      valuationRatePerKg: commodity.valuationRatePerKg,
      reorderLevelKg: commodity.reorderLevelKg,
      lastModifiedAtUtc: new Date().toISOString(),
      lastModifiedByUserId: null,
    });
  }

  if (method === 'GET' && path === '/inventory/items') {
    const itemType = queryText(query, 'itemType');
    const search = queryText(query, 'search');
    const storeId = queryText(query, 'storeId');
    const isActive = queryText(query, 'isActive');
    let items: InventoryItemDto[] = [
      ...(itemType === 'Commodity' || !itemType
        ? demoInventory.commodities.map((item) => toDemoInventoryItemDto(item, 'Commodity'))
        : []),
      ...(itemType === 'FarmerProduct' || !itemType
        ? demoInventory.farmerProducts.map((item) => toDemoInventoryItemDto(item, 'FarmerProduct'))
        : []),
    ];
    if (itemType) items = items.filter((item) => item.itemType === itemType);
    if (search) {
      items = items.filter((item) =>
        [item.name, item.code, item.category, item.unit].some((value) => includesText(value, search))
      );
    }
    if (storeId) {
      items = items.filter((item) =>
        item.stocks.some((stock) => stock.storeId === storeId && stock.quantityOnHand > 0)
      );
    }
    if (isActive === 'true') items = items.filter((item) => item.isActive);
    if (isActive === 'false') items = items.filter((item) => !item.isActive);
    return ok(pageResult(items, query, 10));
  }

  if (method === 'GET' && path === '/inventory/movements') {
    const search = queryText(query, 'search');
    const itemType = queryText(query, 'itemType');
    const itemId = queryText(query, 'itemId');
    const storeId = queryText(query, 'storeId');
    const movementType = queryText(query, 'movementType');
    let items = demoInventory.movements.slice();
    if (search) {
      items = items.filter((movement) =>
        [movement.referenceNumber, movement.itemName].some((value) => includesText(value, search))
      );
    }
    if (itemType) items = items.filter((movement) => movement.itemType === itemType);
    if (itemId) items = items.filter((movement) => movement.itemId === itemId);
    if (movementType) items = items.filter((movement) => movement.movementType === movementType);
    if (storeId) {
      items = items.filter(
        (movement) => movement.fromStoreId === storeId || movement.toStoreId === storeId
      );
    }
    return ok(pageResult(items, query, 10));
  }

  const postManualMovement = (
    movementType: InventoryMovementKind,
    prefix: string,
    sourceType: string
  ): DemoResult | null => {
    const commodity = demoInventory.commodities.find(
      (item) => item.commodityId === toStringValue(body.commodityId)
    );
    if (!commodity) return fail(404, 'Sample demo commodity not found.');
    const quantity = toNumber(body.quantityKg, 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return fail(400, 'Quantity must be greater than zero.');
    }

    const findOrCreateStock = (storeId: string): DemoInventoryStock => {
      let stock = commodity.stocks.find((entry) => entry.storeId === storeId);
      if (!stock) {
        stock = demoInvStock(storeId, 0, 0);
        commodity.stocks.push(stock);
      }
      return stock;
    };

    let fromStoreId: string | null = null;
    let toStoreId: string | null = null;
    let godownLabel: string;

    if (movementType === 'StockIn') {
      toStoreId = toStringValue(body.storeId);
      if (!toStoreId) return fail(400, 'Select a godown.');
      findOrCreateStock(toStoreId).quantityOnHand += quantity;
      godownLabel = demoInvStore(toStoreId).storeName;
    } else if (movementType === 'StockOut') {
      fromStoreId = toStringValue(body.storeId);
      if (!fromStoreId) return fail(400, 'Select a godown.');
      const stock = commodity.stocks.find((entry) => entry.storeId === fromStoreId);
      if (!stock || stock.quantityOnHand - stock.reservedQuantity < quantity) {
        return fail(409, 'Insufficient unreserved stock in the selected godown.');
      }
      stock.quantityOnHand -= quantity;
      godownLabel = demoInvStore(fromStoreId).storeName;
    } else {
      fromStoreId = toStringValue(body.fromStoreId);
      toStoreId = toStringValue(body.toStoreId);
      if (!fromStoreId || !toStoreId) return fail(400, 'Select both godowns.');
      if (fromStoreId === toStoreId) {
        return fail(400, 'Source and destination godown must be different.');
      }
      const fromStock = commodity.stocks.find((entry) => entry.storeId === fromStoreId);
      if (!fromStock || fromStock.quantityOnHand - fromStock.reservedQuantity < quantity) {
        return fail(409, 'Insufficient unreserved stock in the source godown.');
      }
      fromStock.quantityOnHand -= quantity;
      findOrCreateStock(toStoreId).quantityOnHand += quantity;
      godownLabel = `${demoInvStore(fromStoreId).storeName} → ${demoInvStore(toStoreId).storeName}`;
    }

    const movement = demoInvMovement(
      `demo-inv-mov-${Date.now()}`,
      demoInventoryNextRef(prefix),
      commodity.commodityId,
      'Commodity',
      commodity.name,
      commodity.unit,
      movementType,
      quantity,
      godownLabel,
      toStringValue(body.remarks) || null,
      new Date().toISOString(),
      sourceType,
      fromStoreId,
      toStoreId
    );
    demoInventory.movements.unshift(movement);
    return ok(movement, 'Sample demo stock movement posted in memory.');
  };

  if (method === 'POST' && path === '/inventory/stock-in') {
    return postManualMovement('StockIn', 'STIN', 'Manual Stock IN');
  }
  if (method === 'POST' && path === '/inventory/stock-out') {
    return postManualMovement('StockOut', 'STOUT', 'Manual Stock OUT');
  }
  // Demo-mode-only handler for guided tour in-memory simulations; production uses /inventory/transfers/requests workflow endpoints.
  if (method === 'POST' && path === '/inventory/transfers') {
    return postManualMovement('Transfer', 'TRF', 'Manual Stock Transfer');
  }

  return null;
}


export function handleDemoApiRequest(args: string | FetchArgs): DemoResult {
  const req = parseRequest(args);
  const result =
    handleFpc(req) ??
    handleInvitations(req) ??
    handleFarmers(req) ??
    handleSurveys(req) ??
    handleShareholders(req) ??
    handleStores(req) ??
    handleInventory(req) ??
    handlePartners(req) ??
    handleProcurement(req) ??
    handleSales(req) ??
    handleSupplierProcurement(req) ??
    handleFarmerPurchases(req) ??
    handleCatalog(req) ??
    handleIdentity(req) ??
    handleLocations(req);
  if (result) return result;
  unhandled.push(`${req.method} ${req.path}`);
  return fail(404, `No sample demo handler for ${req.method} ${req.path}.`);
}
