import { beforeEach, describe, expect, it } from 'vitest';
import { getDemoState, handleDemoApiRequest, resetDemoApiBackend } from './demoApiBackend';
import { DEMO_FPC_ID, DEMO_STORE_ID } from './demoFixtures';
import type { StoreDetailsDto } from '../../stores/types/store.types';

const createStoreRequest = (body: Record<string, unknown>) => ({
  url: '/stores',
  method: 'POST',
  body: {
    storeName: 'Demo New Store',
    storeType: 'Retail',
    addressLine: 'Plot 9, Demo Road',
    stateCode: 21,
    districtCode: 2101,
    pinCode: '750001',
    managerName: 'Demo Manager',
    contactNumber: '9437011224',
    email: 'demo.store@example.invalid',
    openingDate: '2026-12-21',
    status: 'Active',
    ...body,
  },
});

const extractStore = (result: ReturnType<typeof handleDemoApiRequest>): StoreDetailsDto => {
  if ('error' in result) {
    throw new Error(`Demo API returned error: ${JSON.stringify(result.error)}`);
  }
  const envelope = result.data as { data: StoreDetailsDto };
  return envelope.data;
};

describe('Demo API — Store Code generation', () => {
  beforeEach(() => {
    resetDemoApiBackend();
  });

  it('generates STR-001, STR-002 sequentially and ignores client-supplied storeCode', () => {
    const first = extractStore(handleDemoApiRequest(createStoreRequest({ storeCode: 'HACK-999' })));
    const second = extractStore(handleDemoApiRequest(createStoreRequest({ storeCode: 'STR-050' })));

    expect(first.storeCode).toBe('STR-001');
    expect(second.storeCode).toBe('STR-002');
  });

  it('preserves existing demo store codes and keeps them unchanged on update', () => {
    const before = getDemoState().stores.find((s) => s.id === DEMO_STORE_ID);
    expect(before?.storeCode).toBe('DEMO-STR-01');

    const updateResult = handleDemoApiRequest({
      url: `/stores/${DEMO_STORE_ID}`,
      method: 'PUT',
      body: {
        storeName: 'Renamed Demo Store',
        storeCode: 'STR-999',
        storeType: before?.storeType,
        addressLine: before?.addressLine,
        stateCode: before?.stateCode,
        districtCode: before?.districtCode,
        state: before?.state,
        district: before?.district,
        pinCode: before?.pinCode,
        managerName: before?.managerName,
        contactNumber: before?.contactNumber,
        email: before?.email,
        openingDate: before?.openingDate,
        status: before?.status,
      },
    });

    expect(extractStore(updateResult).storeCode).toBe('DEMO-STR-01');
  });

  it('keeps sequence state independent per FPC', () => {
    const demoStore = getDemoState().stores[0];
    getDemoState().stores.push({
      ...demoStore,
      id: 'demo-store-other-fpc',
      fpcId: 'other-demo-fpc',
      storeCode: 'STR-005',
    });

    const created = extractStore(handleDemoApiRequest(createStoreRequest({})));

    expect(created.fpcId).toBe(DEMO_FPC_ID);
    expect(created.storeCode).toBe('STR-001');
  });

  it('no longer serves the removed next-code endpoint', () => {
    const result = handleDemoApiRequest({ url: '/stores/next-code', method: 'GET' });
    expect('error' in result).toBe(true);
  });
});
