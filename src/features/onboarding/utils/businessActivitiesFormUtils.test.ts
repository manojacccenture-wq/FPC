import { describe, expect, it } from 'vitest';
import type {
  CatalogBusinessActivityDto,
  CatalogCommodityDto,
  CatalogSectorDto,
  FpcBusinessCatalogDto,
} from '../api/businessCatalogApi';
import {
  buildBusinessActivitiesInitialValues,
  buildCatalogMaps,
  buildCommodityOptionBuckets,
  buildDisplayMirrors,
  buildFocusedCommodityOptions,
  buildOtherActivityOptions,
  buildPrimaryActivityOptions,
  buildSectorOptions,
  collectEligibleCommodityIds,
  pruneCommoditySelection,
} from './businessActivitiesFormUtils';

const sector = (overrides: Partial<CatalogSectorDto>): CatalogSectorDto => ({
  id: 'sector-1',
  code: 'AGR',
  name: 'Agriculture',
  description: 'Crop farming',
  isCoreSector: true,
  displayOrder: 1,
  isActive: true,
  commodityIds: [],
  ...overrides,
});

const activity = (
  overrides: Partial<CatalogBusinessActivityDto>
): CatalogBusinessActivityDto => ({
  id: 'act-1',
  code: 'ACT1',
  name: 'Crop Production',
  categoryGroup: 'Production',
  defaultSectorId: null,
  defaultSectorName: null,
  canBePrimary: true,
  canBeOther: true,
  isServiceActivity: false,
  legacyAliases: [],
  recommendedCommodityIds: [],
  otherCommodityIds: [],
  displayOrder: 1,
  isActive: true,
  ...overrides,
});

const commodity = (overrides: Partial<CatalogCommodityDto>): CatalogCommodityDto => ({
  id: 'comm-1',
  code: 'PADDY',
  exactName: 'Paddy',
  displayName: 'Paddy (Common)',
  normalizedName: 'paddy',
  primarySectorId: 'sector-1',
  primarySectorName: 'Agriculture',
  sectorIds: ['sector-1'],
  businessActivityIds: ['act-1'],
  itemKind: 'PRODUCE',
  legacyAliases: ['Dhan'],
  displayOrder: 1,
  isActive: true,
  ...overrides,
});

const catalog: FpcBusinessCatalogDto = {
  catalogVersion: 'v1',
  sectors: [
    sector({ id: 'sector-1', code: 'AGR', name: 'Agriculture', isCoreSector: true }),
    sector({
      id: 'sector-2',
      code: 'ALLIED',
      name: 'Allied Services',
      isCoreSector: false,
      description: null,
      displayOrder: 2,
    }),
  ],
  activities: [
    activity({
      id: 'act-1',
      code: 'CROP',
      name: 'Crop Production',
      defaultSectorId: 'sector-1',
      recommendedCommodityIds: ['comm-1'],
      otherCommodityIds: ['comm-2'],
      displayOrder: 2,
    }),
    activity({
      id: 'act-2',
      code: 'DAIRY',
      name: 'Dairy',
      defaultSectorId: 'sector-2',
      canBeOther: false,
      recommendedCommodityIds: ['comm-2'],
      displayOrder: 1,
    }),
  ],
  commodities: [
    commodity({ id: 'comm-1', displayName: 'Paddy (Common)', displayOrder: 2 }),
    commodity({
      id: 'comm-2',
      code: 'MILK',
      exactName: 'Milk',
      displayName: 'Milk',
      normalizedName: 'milk',
      displayOrder: 1,
    }),
    commodity({ id: 'comm-3', code: 'UNUSED', displayName: 'Unused', displayOrder: 3 }),
  ],
};

describe('businessActivitiesFormUtils', () => {
  it('builds initial form values with trimmed ID arrays and safe defaults', () => {
    const values = buildBusinessActivitiesInitialValues({
      sectorIds: [' sector-1 ', ''],
      primaryActivityIds: null as unknown as string[],
      otherActivityIds: ['act-2'],
      commodityIds: ['comm-1'],
      focusedCommodityIds: undefined,
      commencementDate: '2026-04-01',
      targetFarmers: '',
      villagesCovered: '15',
      activityScope: '',
    });

    expect(values.sectorIds).toEqual(['sector-1']);
    expect(values.primaryActivityIds).toEqual([]);
    expect(values.otherActivityIds).toEqual(['act-2']);
    expect(values.commodityIds).toEqual(['comm-1']);
    expect(values.focusedCommodityIds).toEqual([]);
    expect(values.sectors).toEqual([]);
    expect(values.primaryActivity).toEqual([]);
    expect(values.commoditiesHandled).toEqual([]);
    expect(values.commencementDate).toBe('2026-04-01');
    expect(values.villagesCovered).toBe('15');
  });

  it('builds sector, primary and other activity options with groups and badges', () => {
    const sectors = buildSectorOptions(catalog);
    expect(sectors[0]).toMatchObject({
      value: 'sector-1',
      group: 'Core Agricultural Sectors',
      searchKeywords: ['AGR', 'Crop farming'],
    });
    expect(sectors[1].group).toBe('Allied & Service Domains');

    const primary = buildPrimaryActivityOptions(catalog, ['sector-2']);
    expect(primary.map((o) => o.value)).toEqual(['act-2', 'act-1']);
    expect(primary[0].badge).toBe('Sector match');
    expect(primary[1].badge).toBeUndefined();

    const other = buildOtherActivityOptions(catalog, ['act-1']);
    expect(other.map((o) => o.value)).toEqual([]);
  });

  it('splits eligible commodities between primary and other activities', () => {
    const maps = buildCatalogMaps(catalog);
    const buckets = buildCommodityOptionBuckets(catalog, maps, ['act-1'], ['act-1']);

    expect([...buckets.primaryEligibleIds]).toEqual(['comm-1']);
    expect([...buckets.otherEligibleIds]).toEqual(['comm-2']);
    expect(buckets.primaryCommodityOptions.map((o) => o.value)).toEqual(['comm-1']);
    expect(buckets.primaryCommodityOptions[0]).toMatchObject({
      badge: 'Crop Production',
      group: 'Agriculture',
    });
    expect(buckets.otherCommodityOptions.map((o) => o.value)).toEqual(['comm-2']);
  });

  it('restricts focused produce options to already selected commodities', () => {
    const options = buildFocusedCommodityOptions(catalog, ['comm-2', 'comm-missing']);
    expect(options.map((o) => o.value)).toEqual(['comm-2']);
    expect(options[0]).toMatchObject({ badge: 'Agriculture', label: 'Milk' });
  });

  it('collects eligible commodity IDs from primary and other activities', () => {
    const maps = buildCatalogMaps(catalog);
    const eligible = collectEligibleCommodityIds(maps.activityById, ['act-1'], ['act-1']);
    expect([...eligible].sort()).toEqual(['comm-1', 'comm-2']);
  });

  it('prunes ineligible commodities and then focused produce', () => {
    const result = pruneCommoditySelection(
      ['comm-1', 'comm-3'],
      ['comm-1', 'comm-3'],
      new Set(['comm-1'])
    );
    expect(result).toEqual({
      commodityIds: ['comm-1'],
      focusedCommodityIds: ['comm-1'],
      commoditiesChanged: true,
      focusedChanged: true,
    });

    const unchanged = pruneCommoditySelection(['comm-1'], ['comm-3'], new Set(['comm-1']));
    expect(unchanged).toEqual({
      commodityIds: ['comm-1'],
      focusedCommodityIds: ['comm-3'],
      commoditiesChanged: false,
      focusedChanged: false,
    });
  });

  it('builds display mirrors for known IDs only', () => {
    const maps = buildCatalogMaps(catalog);
    const mirrors = buildDisplayMirrors(
      {
        sectorIds: ['sector-1', 'unknown'],
        primaryActivityIds: ['act-1'],
        otherActivityIds: ['act-2'],
        commodityIds: ['comm-1', 'comm-2'],
        focusedCommodityIds: ['comm-2'],
        sectors: [],
        primaryActivity: [],
        otherActivities: [],
        commoditiesHandled: [],
        focusedCommodities: [],
        commencementDate: '',
        targetFarmers: '',
        villagesCovered: '',
        activityScope: '',
      },
      maps
    );

    expect(mirrors).toEqual({
      sectors: ['Agriculture'],
      primaryActivity: ['Crop Production'],
      otherActivities: ['Dairy'],
      commoditiesHandled: ['Paddy (Common)', 'Milk'],
      focusedCommodities: ['Milk'],
    });
  });
});
