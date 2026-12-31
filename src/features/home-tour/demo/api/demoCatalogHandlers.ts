import { DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { fail, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';

export function handleCatalog(req: ParsedRequest): DemoResult | null {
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
