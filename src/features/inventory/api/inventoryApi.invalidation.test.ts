import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { baseApi } from '../../../app/api/baseApi';
import { inventoryApi } from './inventoryApi';
import { storesApi } from '../../stores/api/storesApi';

interface RecordedRequest {
  method: string;
  path: string;
}

const recordedRequests: RecordedRequest[] = [];
const server = setupServer();

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: (state = { activeFpcId: 'fpc-1' }) => state,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

type TestStore = ReturnType<typeof createTestStore>;
type Subscription = { unsubscribe: () => void };

let activeSubscriptions: Subscription[] = [];

function keep(subscription: Subscription): Subscription {
  activeSubscriptions.push(subscription);
  return subscription;
}

function getCount(pathSuffix: string): number {
  return recordedRequests.filter(
    (request) => request.method === 'GET' && request.path.endsWith(pathSuffix)
  ).length;
}

async function waitForGetCount(pathSuffix: string, expected: number): Promise<void> {
  await vi.waitFor(() => {
    expect(getCount(pathSuffix)).toBe(expected);
  });
}

async function subscribeToInventoryData(store: TestStore): Promise<void> {
  const overview = store.dispatch(inventoryApi.endpoints.getInventoryOverview.initiate(undefined));
  const commodities = store.dispatch(
    inventoryApi.endpoints.getInventoryCommodities.initiate({
      pageNumber: 1,
      pageSize: 10,
    })
  );
  const farmerProducts = store.dispatch(
    inventoryApi.endpoints.getInventoryFarmerProducts.initiate({
      pageNumber: 1,
      pageSize: 10,
    })
  );
  const farmerProductDetail = store.dispatch(
    inventoryApi.endpoints.getInventoryFarmerProductDetail.initiate({ inputProductId: 'fp-1' })
  );
  const godowns = store.dispatch(inventoryApi.endpoints.getInventoryGodowns.initiate(undefined));
  const godownDetail = store.dispatch(
    inventoryApi.endpoints.getInventoryGodownDetail.initiate({ storeId: 'g-1' })
  );
  const movements = store.dispatch(
    inventoryApi.endpoints.getInventoryMovements.initiate({ pageNumber: 1, pageSize: 10 })
  );
  const transfers = store.dispatch(
    inventoryApi.endpoints.getInventoryTransferRequests.initiate({ pageNumber: 1, pageSize: 10 })
  );
  const transferSummary = store.dispatch(
    inventoryApi.endpoints.getInventoryTransferSummary.initiate(undefined)
  );
  const transferDetail = store.dispatch(
    inventoryApi.endpoints.getInventoryTransferById.initiate({ id: 'trf-1' })
  );
  const policy = store.dispatch(inventoryApi.endpoints.getStockTransferPolicy.initiate(undefined));

  await Promise.all([
    overview,
    commodities,
    farmerProducts,
    farmerProductDetail,
    godowns,
    godownDetail,
    movements,
    transfers,
    transferSummary,
    transferDetail,
    policy,
  ]);

  [
    overview,
    commodities,
    farmerProducts,
    farmerProductDetail,
    godowns,
    godownDetail,
    movements,
    transfers,
    transferSummary,
    transferDetail,
    policy,
  ].forEach(keep);
}

function clearRecordedRequests(): void {
  recordedRequests.length = 0;
}

function expectRefetched(suffixes: string[]): void {
  for (const suffix of suffixes) {
    expect(getCount(suffix), `${suffix} should be refetched`).toBe(1);
  }
}

function expectNotRefetched(suffixes: string[]): void {
  for (const suffix of suffixes) {
    expect(getCount(suffix), `${suffix} should not be refetched`).toBe(0);
  }
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'bypass' });
});

beforeEach(() => {
  recordedRequests.length = 0;
  server.use(
    http.all('*', async ({ request }) => {
      const url = new URL(request.url);
      recordedRequests.push({ method: request.method, path: url.pathname });
      return HttpResponse.json({ success: true, data: {}, message: 'ok' });
    })
  );
});

afterEach(() => {
  activeSubscriptions.forEach((subscription) => subscription.unsubscribe());
  activeSubscriptions = [];
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe('Inventory cache invalidation mapping', () => {
  it('refetches affected settings and godown data after commodity settings update', async () => {
    const store = createTestStore();
    await subscribeToInventoryData(store);
    clearRecordedRequests();

    await store.dispatch(
      inventoryApi.endpoints.updateInventoryCommoditySettings.initiate({
        commodityId: 'c-1',
        data: { valuationRatePerKg: 25, reorderLevelKg: 10 },
      })
    );

    await waitForGetCount('/inventory/godowns/g-1', 1);
    expectRefetched([
      '/inventory/overview',
      '/inventory/commodities',
      '/inventory/godowns',
      '/inventory/godowns/g-1',
    ]);
    expectNotRefetched([
      '/inventory/farmer-products',
      '/inventory/farmer-products/fp-1',
      '/inventory/movements',
      '/inventory/transfers',
      '/inventory/transfers/summary',
      '/inventory/transfers/trf-1',
    ]);
  });

  it('refetches affected data after farmer product settings update', async () => {
    const store = createTestStore();
    await subscribeToInventoryData(store);
    clearRecordedRequests();

    await store.dispatch(
      inventoryApi.endpoints.updateInventoryFarmerProductSettings.initiate({
        inputProductId: 'fp-1',
        data: { reorderLevel: 5, valuationRate: 100 },
      })
    );

    await waitForGetCount('/inventory/farmer-products/fp-1', 1);
    expectRefetched([
      '/inventory/overview',
      '/inventory/farmer-products',
      '/inventory/farmer-products/fp-1',
      '/inventory/godowns',
      '/inventory/godowns/g-1',
    ]);
    expectNotRefetched([
      '/inventory/commodities',
      '/inventory/movements',
      '/inventory/transfers',
      '/inventory/transfers/summary',
      '/inventory/transfers/trf-1',
    ]);
  });

  it.each([
    {
      name: 'stock in',
      run: (store: TestStore) =>
        store.dispatch(
          inventoryApi.endpoints.postStockIn.initiate({
            commodityId: 'c-1',
            storeId: 'g-1',
            quantityKg: 5,
          })
        ),
    },
    {
      name: 'stock out',
      run: (store: TestStore) =>
        store.dispatch(
          inventoryApi.endpoints.postStockOut.initiate({
            commodityId: 'c-1',
            storeId: 'g-1',
            quantityKg: 5,
          })
        ),
    },
  ])('refetches all stock-backed data after $name', async ({ run }) => {
    const store = createTestStore();
    await subscribeToInventoryData(store);
    clearRecordedRequests();

    await run(store);

    const expectedRefetches = [
      '/inventory/overview',
      '/inventory/commodities',
      '/inventory/farmer-products',
      '/inventory/farmer-products/fp-1',
      '/inventory/godowns',
      '/inventory/godowns/g-1',
      '/inventory/movements',
    ];
    await Promise.all(expectedRefetches.map((suffix) => waitForGetCount(suffix, 1)));
    expectRefetched(expectedRefetches);
    expectNotRefetched([
      '/inventory/transfers',
      '/inventory/transfers/summary',
      '/inventory/transfers/trf-1',
      '/inventory/transfer-policy',
    ]);
  });

  it('refetches transfer register, summary, and detail after create/update/submit/reject/cancel', async () => {
    for (const step of [
      {
        path: '/inventory/transfers/requests',
        run: (store: TestStore) =>
          store.dispatch(
            inventoryApi.endpoints.createTransferDraft.initiate({
              stockDomain: 'Produce',
              transferPurpose: 'Standard',
              itemRefId: 'c-1',
              fromStoreId: 'g-1',
              toStoreId: 'g-2',
              quantity: 5,
            })
          ),
      },
      {
        path: '/inventory/transfers/trf-1',
        run: (store: TestStore) =>
          store.dispatch(
            inventoryApi.endpoints.updateTransferDraft.initiate({
              id: 'trf-1',
              data: {
                transferPurpose: 'Standard',
                itemRefId: 'c-1',
                fromStoreId: 'g-1',
                toStoreId: 'g-2',
                quantity: 6,
              },
            })
          ),
      },
      {
        path: '/inventory/transfers/trf-1/submit',
        run: (store: TestStore) =>
          store.dispatch(inventoryApi.endpoints.submitTransferRequest.initiate('trf-1')),
      },
      {
        path: '/inventory/transfers/trf-1/reject',
        run: (store: TestStore) =>
          store.dispatch(
            inventoryApi.endpoints.rejectTransferRequest.initiate({
              id: 'trf-1',
              reason: 'Not needed',
            })
          ),
      },
      {
        path: '/inventory/transfers/trf-1/cancel',
        run: (store: TestStore) =>
          store.dispatch(
            inventoryApi.endpoints.cancelTransferRequest.initiate({
              id: 'trf-1',
              reason: 'Cancelled',
            })
          ),
      },
    ]) {
      const store = createTestStore();
      await subscribeToInventoryData(store);
      clearRecordedRequests();

      await step.run(store);

      await waitForGetCount('/inventory/transfers/summary', 1);
      expectRefetched([
        '/inventory/transfers',
        '/inventory/transfers/summary',
        '/inventory/transfers/trf-1',
      ]);
      expectNotRefetched([
        '/inventory/overview',
        '/inventory/commodities',
        '/inventory/farmer-products',
        '/inventory/godowns',
        '/inventory/movements',
      ]);

      activeSubscriptions.forEach((subscription) => subscription.unsubscribe());
      activeSubscriptions = [];
    }
  });

  it.each([
    {
      name: 'approval',
      run: (store: TestStore) =>
        store.dispatch(
          inventoryApi.endpoints.approveTransferRequest.initiate({ id: 'trf-1' })
        ),
    },
    {
      name: 'reversal',
      run: (store: TestStore) =>
        store.dispatch(
          inventoryApi.endpoints.reverseTransferRequest.initiate({
            id: 'trf-1',
            quantity: 5,
            reason: 'Correction',
          })
        ),
    },
  ])('refetches all stock-backed and transfer data after $name', async ({ run }) => {
    const store = createTestStore();
    await subscribeToInventoryData(store);
    clearRecordedRequests();

    await run(store);

    await waitForGetCount('/inventory/transfer-policy', 0);
    await vi.waitFor(() => {
      expect(getCount('/inventory/transfers/trf-1')).toBe(1);
    });
    expectRefetched([
      '/inventory/overview',
      '/inventory/commodities',
      '/inventory/farmer-products',
      '/inventory/farmer-products/fp-1',
      '/inventory/godowns',
      '/inventory/godowns/g-1',
      '/inventory/movements',
      '/inventory/transfers',
      '/inventory/transfers/summary',
      '/inventory/transfers/trf-1',
    ]);
    expectNotRefetched(['/inventory/transfer-policy']);
  });

  it('refetches only transfer policy after policy update', async () => {
    const store = createTestStore();
    await subscribeToInventoryData(store);
    clearRecordedRequests();

    await store.dispatch(
      inventoryApi.endpoints.updateStockTransferPolicy.initiate({
        allowSingleAdminSelfApproval: false,
      })
    );

    await waitForGetCount('/inventory/transfer-policy', 1);
    expectRefetched(['/inventory/transfer-policy']);
    expectNotRefetched([
      '/inventory/overview',
      '/inventory/commodities',
      '/inventory/farmer-products',
      '/inventory/godowns',
      '/inventory/movements',
      '/inventory/transfers',
      '/inventory/transfers/summary',
    ]);
  });

  it.each([
    {
      name: 'create',
      run: (store: TestStore) =>
        store.dispatch(
          storesApi.endpoints.createStore.initiate({
            storeName: 'New Godown',
            storeType: 'Warehouse',
            addressLine: 'Line',
            stateCode: 1,
            districtCode: 1,
            pinCode: '560001',
            managerName: 'Manager',
            contactNumber: '9999999999',
            email: 'manager@example.com',
            openingDate: '2026-01-01',
            status: 'Active',
          })
        ),
      overviewExpected: 1,
    },
    {
      name: 'update',
      run: (store: TestStore) =>
        store.dispatch(
          storesApi.endpoints.updateStore.initiate({
            id: 'g-1',
            data: {
              storeName: 'Renamed Godown',
              storeType: 'Warehouse',
              addressLine: 'Line',
              stateCode: 1,
              districtCode: 1,
              pinCode: '560001',
              managerName: 'Manager',
              contactNumber: '9999999999',
              email: 'manager@example.com',
              openingDate: '2026-01-01',
              status: 'Active',
            },
          })
        ),
      overviewExpected: 1,
    },
    {
      name: 'status',
      run: (store: TestStore) =>
        store.dispatch(
          storesApi.endpoints.updateStoreStatus.initiate({ id: 'g-1', status: 'Inactive' })
        ),
      overviewExpected: 1,
    },
    {
      name: 'delete',
      run: (store: TestStore) =>
        store.dispatch(storesApi.endpoints.deleteStore.initiate('g-1')),
      overviewExpected: 1,
    },
    {
      name: 'quarantine',
      run: (store: TestStore) =>
        store.dispatch(
          storesApi.endpoints.updateStoreQuarantine.initiate({
            id: 'g-1',
            isQuarantineLocation: true,
          })
        ),
      overviewExpected: 0,
    },
  ])('refetches Inventory godowns after store $name', async ({ run, overviewExpected }) => {
    const store = createTestStore();
    const godowns = store.dispatch(inventoryApi.endpoints.getInventoryGodowns.initiate(undefined));
    const godownDetail = store.dispatch(
      inventoryApi.endpoints.getInventoryGodownDetail.initiate({ storeId: 'g-1' })
    );
    const overview = store.dispatch(inventoryApi.endpoints.getInventoryOverview.initiate(undefined));
    await Promise.all([godowns, godownDetail, overview]);
    [godowns, godownDetail, overview].forEach(keep);
    clearRecordedRequests();

    await run(store);

    await waitForGetCount('/inventory/godowns', 1);
    expectRefetched(['/inventory/godowns', '/inventory/godowns/g-1']);
    expect(getCount('/inventory/overview')).toBe(overviewExpected);
  });
});
