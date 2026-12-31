import type { FarmerSurveyDetailDto } from '../../../farmer-surveys/api/farmerSurveysApi';
import { DEMO_TS, surveySummary } from '../demoFixtures';
import { findFarmer } from './demoFarmerHandlers';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toNumber, toStringValue } from './demoRequest';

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

export function handleSurveys(req: ParsedRequest): DemoResult | null {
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
