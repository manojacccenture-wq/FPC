import type { StoreDetailsDto } from '../../../stores/types/store.types';
import { DEMO_FPC_ID, DEMO_TS } from '../demoFixtures';
import { sampleDate } from './demoConstants';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';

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

export function handleStores(req: ParsedRequest): DemoResult | null {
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
