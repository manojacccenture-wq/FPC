import type { FarmerDetailDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import { DEMO_TS, toFarmerDto } from '../demoFixtures';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toStringValue } from './demoRequest';
import { toNumber } from './demoRequest';

export function findFarmer(id: string): FarmerDetailDto | null {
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

export function handleFarmers(req: ParsedRequest): DemoResult | null {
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
