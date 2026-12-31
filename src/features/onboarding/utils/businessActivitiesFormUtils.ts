import type { MultiSelectOption } from '../../../shared/components/MultiSelect';
import type {
  CatalogBusinessActivityDto,
  CatalogCommodityDto,
  CatalogSectorDto,
  FpcBusinessCatalogDto,
} from '../api/businessCatalogApi';
import type { BusinessActivitiesFormValues } from '../schemas/businessActivities.schema';
import type { FpcBusinessActivitiesFormData } from '../types';

export const MISSING_COMMODITY_MESSAGE =
  'Commodity not found in catalog. Missing commodities cannot be added here — please contact TSF Admin to add it to the master catalog.';

export interface BusinessActivitiesCatalogMaps {
  sectorById: Map<string, CatalogSectorDto>;
  activityById: Map<string, CatalogBusinessActivityDto>;
  commodityById: Map<string, CatalogCommodityDto>;
}

export interface CommodityOptionBuckets {
  primaryEligibleIds: Set<string>;
  otherEligibleIds: Set<string>;
  primaryCommodityOptions: MultiSelectOption[];
  otherCommodityOptions: MultiSelectOption[];
}

export interface CommodityPruningResult {
  commodityIds: string[];
  focusedCommodityIds: string[];
  commoditiesChanged: boolean;
  focusedChanged: boolean;
}

export interface BusinessActivitiesDisplayMirrors {
  sectors: string[];
  primaryActivity: string[];
  otherActivities: string[];
  commoditiesHandled: string[];
  focusedCommodities: string[];
}

export const normalizeIdArray = (val?: string[] | null): string[] =>
  Array.isArray(val) ? val.map((v) => v.trim()).filter(Boolean) : [];

/** Maps saved Step 7 draft data into complete `BusinessActivitiesFormValues`. */
export function buildBusinessActivitiesInitialValues(
  initialData?: Partial<FpcBusinessActivitiesFormData> | null
): BusinessActivitiesFormValues {
  return {
    sectorIds: normalizeIdArray(initialData?.sectorIds),
    primaryActivityIds: normalizeIdArray(initialData?.primaryActivityIds),
    otherActivityIds: normalizeIdArray(initialData?.otherActivityIds),
    commodityIds: normalizeIdArray(initialData?.commodityIds),
    focusedCommodityIds: normalizeIdArray(initialData?.focusedCommodityIds),
    sectors: initialData?.sectors ?? [],
    primaryActivity: Array.isArray(initialData?.primaryActivity) ? initialData.primaryActivity : [],
    otherActivities: initialData?.otherActivities ?? [],
    commoditiesHandled: Array.isArray(initialData?.commoditiesHandled)
      ? initialData.commoditiesHandled
      : [],
    focusedCommodities: initialData?.focusedCommodities ?? [],
    commencementDate: initialData?.commencementDate || '',
    targetFarmers: initialData?.targetFarmers || '',
    villagesCovered: initialData?.villagesCovered || '',
    activityScope: initialData?.activityScope || '',
  };
}

export function buildCatalogMaps(catalog?: FpcBusinessCatalogDto): BusinessActivitiesCatalogMaps {
  return {
    sectorById: new Map((catalog?.sectors ?? []).map((s) => [s.id, s])),
    activityById: new Map<string, CatalogBusinessActivityDto>(
      (catalog?.activities ?? []).map((a) => [a.id, a])
    ),
    commodityById: new Map<string, CatalogCommodityDto>(
      (catalog?.commodities ?? []).map((c) => [c.id, c])
    ),
  };
}

export function buildSectorOptions(catalog?: FpcBusinessCatalogDto): MultiSelectOption[] {
  return (catalog?.sectors ?? []).map((s) => ({
    value: s.id,
    label: s.name,
    group: s.isCoreSector ? 'Core Agricultural Sectors' : 'Allied & Service Domains',
    searchKeywords: [s.code, s.description ?? ''].filter(Boolean),
  }));
}

export function buildPrimaryActivityOptions(
  catalog: FpcBusinessCatalogDto | undefined,
  selectedSectorIds: string[]
): MultiSelectOption[] {
  const sectorSet = new Set(selectedSectorIds);
  const activities = (catalog?.activities ?? []).filter((a) => a.canBePrimary);

  const sorted = [...activities].sort((a, b) => {
    if (sectorSet.size > 0) {
      const aMatch = a.defaultSectorId && sectorSet.has(a.defaultSectorId) ? 0 : 1;
      const bMatch = b.defaultSectorId && sectorSet.has(b.defaultSectorId) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    return a.displayOrder - b.displayOrder || a.name.localeCompare(b.name);
  });

  return sorted.map((a) => ({
    value: a.id,
    label: a.name,
    group: a.categoryGroup,
    badge: a.defaultSectorId && sectorSet.has(a.defaultSectorId) ? 'Sector match' : undefined,
    searchKeywords: [a.code, a.categoryGroup, ...a.legacyAliases],
  }));
}

export function buildOtherActivityOptions(
  catalog: FpcBusinessCatalogDto | undefined,
  selectedPrimaryActivityIds: string[]
): MultiSelectOption[] {
  const primarySet = new Set(selectedPrimaryActivityIds);
  return (catalog?.activities ?? [])
    .filter((a) => a.canBeOther && !primarySet.has(a.id))
    .map((a) => ({
      value: a.id,
      label: a.name,
      group: a.categoryGroup,
      searchKeywords: [a.code, a.categoryGroup, ...a.legacyAliases],
    }));
}

/** Splits eligible commodities and options by Primary vs Other business activities. */
export function buildCommodityOptionBuckets(
  catalog: FpcBusinessCatalogDto | undefined,
  catalogMaps: BusinessActivitiesCatalogMaps,
  selectedPrimaryActivityIds: string[],
  selectedOtherActivityIds: string[]
): CommodityOptionBuckets {
  const empty: CommodityOptionBuckets = {
    primaryEligibleIds: new Set<string>(),
    otherEligibleIds: new Set<string>(),
    primaryCommodityOptions: [],
    otherCommodityOptions: [],
  };
  const allCommodities = catalog?.commodities ?? [];
  if (allCommodities.length === 0) return empty;

  const pEligible = new Set<string>();
  const pReason = new Map<string, string>();
  for (const actId of selectedPrimaryActivityIds) {
    const act = catalogMaps.activityById.get(actId);
    if (!act) continue;
    for (const cId of act.recommendedCommodityIds) {
      pEligible.add(cId);
      if (!pReason.has(cId)) pReason.set(cId, act.name);
    }
  }

  const oEligible = new Set<string>();
  const oReason = new Map<string, string>();
  for (const actId of selectedOtherActivityIds) {
    const act = catalogMaps.activityById.get(actId);
    if (!act) continue;
    for (const cId of act.otherCommodityIds) {
      oEligible.add(cId);
      if (!oReason.has(cId)) oReason.set(cId, act.name);
    }
  }

  const sortByOrder = (a: CatalogCommodityDto, b: CatalogCommodityDto) =>
    a.displayOrder - b.displayOrder || a.displayName.localeCompare(b.displayName);

  const toOption = (c: CatalogCommodityDto, reasonMap: Map<string, string>): MultiSelectOption => ({
    value: c.id,
    label: c.displayName,
    group: c.primarySectorName || 'Master Catalog',
    badge: reasonMap.get(c.id),
    searchKeywords: [c.exactName, c.displayName, c.code, c.normalizedName, ...c.legacyAliases],
  });

  return {
    primaryEligibleIds: pEligible,
    otherEligibleIds: oEligible,
    primaryCommodityOptions: allCommodities
      .filter((c) => pEligible.has(c.id))
      .sort(sortByOrder)
      .map((c) => toOption(c, pReason)),
    otherCommodityOptions: allCommodities
      .filter((c) => oEligible.has(c.id))
      .sort(sortByOrder)
      .map((c) => toOption(c, oReason)),
  };
}

export function buildFocusedCommodityOptions(
  catalog: FpcBusinessCatalogDto | undefined,
  selectedCommodityIds: string[]
): MultiSelectOption[] {
  const selectedSet = new Set(selectedCommodityIds);
  return (catalog?.commodities ?? [])
    .filter((c) => selectedSet.has(c.id))
    .map((c) => ({
      value: c.id,
      label: c.displayName,
      badge: c.primarySectorName ?? undefined,
      searchKeywords: [c.exactName, c.code, ...c.legacyAliases],
    }));
}

/** Commodity IDs allowed by the selected Primary + Other business activities. */
export function collectEligibleCommodityIds(
  activityById: Map<string, CatalogBusinessActivityDto>,
  primaryActivityIds: string[],
  otherActivityIds: string[]
): Set<string> {
  const eligibleSet = new Set<string>();
  for (const actId of primaryActivityIds) {
    activityById.get(actId)?.recommendedCommodityIds.forEach((id) => eligibleSet.add(id));
  }
  for (const actId of otherActivityIds) {
    activityById.get(actId)?.otherCommodityIds.forEach((id) => eligibleSet.add(id));
  }
  return eligibleSet;
}

/**
 * Drops commodities (and then focused produce) that are no longer eligible after an
 * activity change. Focused produce is only pruned when commodities themselves changed.
 */
export function pruneCommoditySelection(
  commodityIds: string[],
  focusedCommodityIds: string[],
  eligibleIds: Set<string>
): CommodityPruningResult {
  const filteredCommodities = commodityIds.filter((id) => eligibleIds.has(id));
  if (filteredCommodities.length === commodityIds.length) {
    return {
      commodityIds,
      focusedCommodityIds,
      commoditiesChanged: false,
      focusedChanged: false,
    };
  }
  const commoditySet = new Set(filteredCommodities);
  const filteredFocused = focusedCommodityIds.filter((id) => commoditySet.has(id));
  return {
    commodityIds: filteredCommodities,
    focusedCommodityIds: filteredFocused,
    commoditiesChanged: true,
    focusedChanged: filteredFocused.length !== focusedCommodityIds.length,
  };
}

/** Rebuilds server/UI display-label mirrors from the selected catalog IDs. */
export function buildDisplayMirrors(
  values: BusinessActivitiesFormValues,
  catalogMaps: BusinessActivitiesCatalogMaps
): BusinessActivitiesDisplayMirrors {
  return {
    sectors: (values.sectorIds ?? [])
      .map((id) => catalogMaps.sectorById.get(id)?.name)
      .filter((n): n is string => Boolean(n)),
    primaryActivity: (values.primaryActivityIds ?? [])
      .map((id) => catalogMaps.activityById.get(id)?.name)
      .filter((n): n is string => Boolean(n)),
    otherActivities: (values.otherActivityIds ?? [])
      .map((id) => catalogMaps.activityById.get(id)?.name)
      .filter((n): n is string => Boolean(n)),
    commoditiesHandled: (values.commodityIds ?? [])
      .map((id) => catalogMaps.commodityById.get(id)?.displayName)
      .filter((n): n is string => Boolean(n)),
    focusedCommodities: (values.focusedCommodityIds ?? [])
      .map((id) => catalogMaps.commodityById.get(id)?.displayName)
      .filter((n): n is string => Boolean(n)),
  };
}
