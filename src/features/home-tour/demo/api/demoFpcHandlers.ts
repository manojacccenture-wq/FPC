import type { FpcDetailsDto } from '../../../fpc/api/fpcApi';
import { DEMO_FPC_ID } from '../demoFixtures';
import { DEMO_FPC_PENDING_ID } from '../demoFixtures';
import { DEMO_INVITATION_ID } from '../demoFixtures';
import { DEMO_TS } from '../demoFixtures';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, envelope, fail, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toNumber, toStringValue } from './demoRequest';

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

export function handleFpc(req: ParsedRequest): DemoResult | null {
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
