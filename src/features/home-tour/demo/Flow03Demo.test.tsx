import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../shared/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../shared/config/env')>();
  return {
    ...actual,
    API_BASE_URL: 'http://localhost:5173/api/v1',
  };
});

import { baseApi } from '../../../app/api/baseApi';
import authReducer, { type AuthState } from '../../auth/slices/authSlice';
import uiReducer from '../../../shared/slices/uiSlice';
import syncReducer from '../../../shared/slices/syncSlice';
import homeTourReducer from '../slices/tourSlice';
import homeTourDemoReducer, {
  addDemoCartItem,
  addDemoProduct,
  resetFlow03Demo,
  setDemoSelectedSupplier,
  simulateCreateDemoPo,
  simulateReceiveDemoGoods,
} from './demoSlice';
import { computeDemoCartPricing } from './demoService';
import { createInitialFlow03DemoState } from './demoReset';
import { getAvailableFeatureTours, HomeTourController } from '../index';
import { AppHeader } from '../../../shared/layout/AppHeader';

function makeAuthState(overrides: Partial<AuthState> = {}): AuthState {
  return {
    isAuthenticated: true,
    isInitialized: true,
    activeRole: 'FpcAdmin',
    activeFpcId: 'fpc-1',
    activeFpcLogoUrl: null,
    availableMemberships: [],
    pendingTwoFactor: null,
    mustChangePassword: false,
    currentUser: {
      userId: 'user-1',
      email: 'admin@example.com',
      fullName: 'Test Admin',
      isTwoFactorEnabled: false,
      activeFpcId: 'fpc-1',
      activeFpcName: 'Test FPC',
      activeRoleCode: 'FpcAdmin',
      permissions: [
        'supplier_procurement:view',
        'supplier_procurement:create',
        'supplier_procurement:receive',
      ],
      memberships: [],
    },
    ...overrides,
  };
}

function createTestStore(authOverrides: Partial<AuthState> = {}) {
  return configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
      sync: syncReducer,
      homeTour: homeTourReducer,
      homeTourDemo: homeTourDemoReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    preloadedState: {
      auth: makeAuthState(authOverrides),
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });
}

describe('Flow 03 Safe Demo service & state isolation', () => {
  it('computes Intra-State (CGST+SGST), Inter-State (IGST), and unconfigured 0% GST accurately', () => {
    const state = createInitialFlow03DemoState();
    // Add DAP Fertiliser (5%: 2.5% CGST + 2.5% SGST / 5% IGST) & unconfigured Paddy Seed (0%)
    state.cart = [
      { __demo: true, productId: 'demo-prod-2', supplierId: 'demo-sup-1', quantity: 2 },
      { __demo: true, productId: 'demo-prod-1', supplierId: 'demo-sup-1', quantity: 1 },
    ];

    // Intra-State (Odisha -> Odisha)
    state.selectedSupplierId = 'demo-sup-1';
    const intra = computeDemoCartPricing(state);
    expect(intra.supplyType).toBe('IntraState');
    expect(intra.hasUnconfiguredGst).toBe(true);
    expect(intra.totalCgst).toBe(67.5); // 2700 * 2.5%
    expect(intra.totalSgst).toBe(67.5);
    expect(intra.totalIgst).toBe(0);
    expect(intra.subtotalAmount).toBe(2700 + 950);
    expect(intra.grandTotalAmount).toBe(3650 + 135);

    // Inter-State (Jharkhand -> Odisha) using supplier-2 offer price (1320 for DAP)
    state.selectedSupplierId = 'demo-sup-2';
    state.cart = [{ __demo: true, productId: 'demo-prod-2', supplierId: 'demo-sup-2', quantity: 2 }];
    const inter = computeDemoCartPricing(state);
    expect(inter.supplyType).toBe('InterState');
    expect(inter.totalCgst).toBe(0);
    expect(inter.totalSgst).toBe(0);
    expect(inter.totalIgst).toBe(132); // 2640 * 5%
    expect(inter.grandTotalAmount).toBe(2772);
  });

  it('resets state completely via resetFlow03Demo()', () => {
    const store = createTestStore();
    store.dispatch(
      addDemoProduct({
        commodityId: 'demo-comm-dap',
        name: 'Temp Sample',
        category: 'Fertiliser',
        packDescription: '50 kg bag',
        unit: 'bag',
        isBatchTracked: true,
        isExpiryTracked: false,
        isManufacturingDateTracked: false,
      })
    );
    store.dispatch(addDemoCartItem({ productId: 'demo-prod-2' }));
    store.dispatch(setDemoSelectedSupplier('demo-sup-2'));
    store.dispatch(simulateCreateDemoPo());

    expect(store.getState().homeTourDemo.orders.length).toBe(2);
    expect(store.getState().homeTourDemo.products.length).toBe(5);

    store.dispatch(resetFlow03Demo());

    expect(store.getState().homeTourDemo.orders.length).toBe(1);
    expect(store.getState().homeTourDemo.products.length).toBe(4);
    expect(store.getState().homeTourDemo.cart.length).toBe(0);
    expect(store.getState().homeTourDemo.simulatedEvents.length).toBe(0);
  });

  it('simulates goods receipt with accepted/rejected/damaged and batch metadata in memory', () => {
    const store = createTestStore();
    store.dispatch(
      simulateReceiveDemoGoods({
        orderId: 'demo-po-1',
        challanNumber: 'DEMO-DC-99',
        receivingOfficer: 'Officer',
        inspectorName: 'Inspector',
        notes: 'Sample note',
        lines: [
          {
            purchaseOrderLineId: 'demo-pol-1',
            receivingNow: 10,
            batches: [
              {
                batchNumber: 'BATCH-TEST-1',
                manufacturingDate: '2026-10-01',
                expiryDate: '2027-10-01',
                receivedQuantity: 10,
                acceptedQuantity: 8,
                rejectedQuantity: 2,
                damagedQuantity: 1,
                rejectionReason: '1 torn bag, 1 clumped',
              },
            ],
          },
        ],
      })
    );

    const updatedOrder = store.getState().homeTourDemo.orders[0];
    expect(updatedOrder.status).toBe('Received');
    expect(updatedOrder.receipts).toHaveLength(1);
    expect(updatedOrder.receipts[0].receiptNumber).toBe('DEMO-GRN-2026-0001');
    expect(updatedOrder.receipts[0].lines[0].acceptedQuantity).toBe(8);
    expect(updatedOrder.receipts[0].lines[0].rejectedQuantity).toBe(2);
    expect(updatedOrder.receipts[0].lines[0].damagedQuantity).toBe(1);
    expect(updatedOrder.receipts[0].lines[0].batches[0].batchNumber).toBe('BATCH-TEST-1');
  });
});

describe('Flow 03 Safe Demo UI, permissions & strict zero-API/storage isolation', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let localSetSpy: ReturnType<typeof vi.spyOn>;
  let sessionSetSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            tourId: 'fpc-admin-home',
            fpcId: 'fpc-1',
            status: 'Completed',
            tourVersion: 1,
            completedVersion: 1,
            skippedVersion: null,
            completedAtUtc: '2026-12-19T00:00:00Z',
            skippedAtUtc: null,
            lastReplayedAtUtc: null,
            replayCount: 0,
            lastStepId: null,
            shouldAutoStart: false,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    localSetSpy = vi.spyOn(Storage.prototype, 'setItem');
    sessionSetSpy = vi.spyOn(sessionStorage, 'setItem');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    localSetSpy.mockRestore();
    sessionSetSpy.mockRestore();
  });

  it('filters Flow 03 demo and module tours strictly by user permissions', () => {
    const farmerOnlyTours = getAvailableFeatureTours('FpcAdmin', ['farmer:view']);
    expect(farmerOnlyTours.some((t) => t.id === 'flow03-supplier-procurement-demo')).toBe(false);
    expect(farmerOnlyTours.some((t) => t.id === 'feat-farmers')).toBe(true);
    expect(farmerOnlyTours.some((t) => t.id === 'feat-buyers')).toBe(false);

    const tsfTours = getAvailableFeatureTours('TsfAdmin', ['supplier_procurement:view']);
    expect(tsfTours).toHaveLength(1);
    expect(tsfTours[0].id).toBe('flow03-supplier-procurement-demo');
  });

  it('runs complete Flow 03 walkthrough through Header → Help with zero business API or storage writes', async () => {
    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <AppHeader />
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    // Wait for initial Level 1 Home Tour GET status check to settle before clearing spy
    await Promise.resolve();
    fetchSpy.mockClear();
    localSetSpy.mockClear();
    sessionSetSpy.mockClear();

    // Launch via Header -> Help -> Order Stock from Supplier
    fireEvent.click(screen.getByRole('button', { name: 'Help and Support' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Order Stock from Supplier/i }));

    expect(await screen.findByTestId('demo-mode-banner')).toBeInTheDocument();
    expect(screen.getByText(/DEMO MODE · SAMPLE DATA/i)).toBeInTheDocument();
    expect(screen.getByTestId('home-tour-counter')).toHaveTextContent('Step 1 of 14');

    // Advance to Step 3 (Catalogue), add a sample product to cart
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('home-tour-counter')).toHaveTextContent('Step 3 of 14');

    const addButtons = screen.getAllByRole('button', { name: /\+ Add/i });
    fireEvent.click(addButtons[0]);
    expect(store.getState().homeTourDemo.cart).toHaveLength(1);

    // Advance to Checkout & simulate submit PO
    fireEvent.click(screen.getByRole('button', { name: 'Next' })); // step 4
    fireEvent.click(screen.getByRole('button', { name: 'Next' })); // step 5 (checkout)
    fireEvent.click(screen.getByRole('button', { name: /Simulate Submit Purchase Order/i }));
    expect(store.getState().homeTourDemo.orders).toHaveLength(2);
    expect(screen.getAllByText(/SAMPLE · DEMO ONLY · NOT POSTED/i).length).toBeGreaterThan(0);

    // Open Simulated Receive Goods modal and confirm GRN preview
    fireEvent.click(screen.getByRole('button', { name: /Simulate Receive Goods/i }));
    const confirmGrnBtn = screen.getByRole('button', { name: /Simulate Confirm Goods Receipt/i });
    fireEvent.click(confirmGrnBtn);
    expect(screen.getByText(/DEMO-GRN-2026-0001/i)).toBeInTheDocument();

    // Advance all remaining steps to Finish Tour (closes and resets demo cleanly)
    for (let i = 0; i < 15; i += 1) {
      const finishBtn = screen.queryByRole('button', { name: 'Finish Tour' });
      if (finishBtn) {
        fireEvent.click(finishBtn);
        break;
      }
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    }

    expect(screen.queryByTestId('demo-mode-banner')).not.toBeInTheDocument();
    // Reset happened automatically on close
    expect(store.getState().homeTourDemo.orders).toHaveLength(1);

    // STRICT SAFETY ASSERTIONS: zero business API calls (and zero mutating requests) & zero storage writes!
    const calledUrls = fetchSpy.mock.calls.map((args: Parameters<typeof fetch>) => {
      const req = args[0];
      return typeof req === 'string' ? req : req instanceof URL ? req.toString() : req.url;
    });
    expect(
      calledUrls.filter((u: string) =>
        /supplier-procurement|stores|suppliers|catalog|fpcs/i.test(u)
      )
    ).toEqual([]);
    const nonGetCalls = fetchSpy.mock.calls.filter((args: Parameters<typeof fetch>) => {
      const req = args[0];
      const init = args[1];
      const method = (init?.method ?? (req instanceof Request ? req.method : 'GET')).toUpperCase();
      return method !== 'GET' && method !== 'HEAD';
    });
    expect(nonGetCalls).toEqual([]);
    expect(localSetSpy).not.toHaveBeenCalled();
    expect(sessionSetSpy).not.toHaveBeenCalled();
  });

  it('enforces read-only mode for TsfAdmin lacking create/receive permissions', async () => {
    const store = createTestStore({
      activeRole: 'TsfAdmin',
      activeFpcId: null,
      currentUser: {
        ...makeAuthState().currentUser!,
        activeRoleCode: 'TsfAdmin',
        activeFpcId: null,
        permissions: ['tsf:all', 'supplier_procurement:view'],
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/admin/all-fpcs']}>
          <AppHeader />
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Help and Support' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Order Stock from Supplier/i }));

    expect(await screen.findByText(/Read-Only Demo View:/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Sample Product/i })).not.toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'Flow 03 Safe Demo Workspace' });
    expect(within(region).queryByRole('button', { name: /Link Supplier/i })).not.toBeInTheDocument();
  });
});
