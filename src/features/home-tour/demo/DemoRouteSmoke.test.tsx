import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

vi.mock('../../../shared/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../shared/config/env')>();
  return {
    ...actual,
    API_BASE_URL: 'http://localhost:5173/api/v1',
  };
});

import { rootReducer } from '../../../app/store/rootReducer';
import { baseApi } from '../../../app/api/baseApi';
import { geocodingApi } from '../../onboarding/api/geocodingApi';
import { ifscApi } from '../../onboarding/api/ifscApi';
import type { AuthState } from '../../auth/slices/authSlice';
import { AuthGuard } from '../../../shared/guards/AuthGuard';
import { NotificationProvider } from '../../../shared/notifications';
import { GlobalLoadingProvider } from '../../../shared/loading';
import { fpcAdminRoutes } from '../../../roles/fpc-admin/routing';
import { tsfAdminRoutes } from '../../../roles/tsf-admin/routing';
import { setDemoModeActive, clearDemoMode } from './demoMode';
import {
  getUnhandledDemoRequests,
  resetDemoApiBackend,
} from './demoApiBackend';
import {
  DEMO_BUYER_ID,
  DEMO_FARMER_ID,
  DEMO_FPC_ID,
  DEMO_FPC_PENDING_ID,
  DEMO_INVITATION_ID,
  DEMO_PO_ID,
  DEMO_SALES_ORDER_ID,
  DEMO_SHAREHOLDER_ID,
  DEMO_STORE_ID,
  DEMO_SUPPLIER_ID,
  DEMO_SURVEY_ID,
} from './demoFixtures';

const FPC_PERMISSIONS = [
  'farmer:view',
  'farmer:create',
  'survey:view',
  'survey:create',
  'shareholder:view',
  'shareholder:create',
  'shareholder:update',
  'store:view',
  'store:create',
  'inventory:view',
  'inventory:create',
  'inventory:update',
  'inventory:delete',
  'buyer:view',
  'buyer:create',
  'supplier:view',
  'supplier:create',
  'procurement:view',
  'procurement:create',
  'sales:view',
  'supplier_procurement:view',
  'supplier_procurement:create',
  'supplier_procurement:receive',
  'farmer_sale:view',
  'farmer_sale:create',
  'farmer_sale:manage_pricing',
  'farmer_sale:approve_product',
  'farmer_sale:cancel',
  'pii:reveal',
  'tsf:all',
];

const TSF_PERMISSIONS = [
  'tsf:all',
  'tsf:manage_fpc',
  'tsf:cross_tenant_read',
  'store:view',
  'buyer:view',
  'supplier:view',
  'farmer:view',
];

function makeAuthState(role: 'FpcAdmin' | 'TsfAdmin'): AuthState {
  const isFpc = role === 'FpcAdmin';
  return {
    isAuthenticated: true,
    isInitialized: true,
    activeRole: role,
    activeFpcId: isFpc ? DEMO_FPC_ID : null,
    activeFpcLogoUrl: null,
    availableMemberships: [],
    pendingTwoFactor: null,
    mustChangePassword: false,
    currentUser: {
      userId: isFpc ? 'demo-user-fpc' : 'demo-user-tsf',
      email: 'demo.user@example.invalid',
      fullName: isFpc ? 'Sample FPC Administrator' : 'Sample TSF Administrator',
      isTwoFactorEnabled: false,
      activeFpcId: isFpc ? DEMO_FPC_ID : null,
      activeFpcName: isFpc ? 'Sample Producer Company Ltd (Demo)' : null,
      organizationName: isFpc ? 'Sample Producer Company Ltd (Demo)' : 'Tata Steel Foundation',
      workspaceTitle: isFpc ? 'FPC Portal' : 'TSF Administration',
      activeRoleCode: role,
      permissions: isFpc ? FPC_PERMISSIONS : TSF_PERMISSIONS,
      memberships: isFpc
        ? [
            {
              fpcId: DEMO_FPC_ID,
              fpcName: 'Sample Producer Company Ltd (Demo)',
              roleId: 'role-fpc-admin',
              roleCode: 'FpcAdmin',
              roleName: 'FPC Administrator',
              isActive: true,
              logoUrl: null,
            },
          ]
        : [],
    },
  };
}

function createSmokeStore(role: 'FpcAdmin' | 'TsfAdmin') {
  return configureStore({
    reducer: rootReducer,
    preloadedState: { auth: makeAuthState(role) },
    middleware: (gDM) =>
      gDM({ serializableCheck: false }).concat(
        baseApi.middleware,
        geocodingApi.middleware,
        ifscApi.middleware
      ),
  });
}

function makeUserTourResponse(): Response {
  return new Response(
    JSON.stringify({
      success: true,
      data: {
        tourId: 'fpc-admin-home',
        fpcId: DEMO_FPC_ID,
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
  );
}

const FPC_ROUTES: Array<{ path: string; label: string }> = [
  { path: '/fpc/dashboard', label: 'FPC dashboard' },
  { path: '/fpc/register?step=1', label: 'FPC registration step 1' },
  { path: '/fpc/register?step=4', label: 'FPC registration step 4' },
  { path: '/fpc/register?step=8', label: 'FPC registration step 8' },
  { path: '/fpc/farmers', label: 'Farmers directory' },
  { path: `/fpc/farmers/${DEMO_FARMER_ID}?step=1`, label: 'Farmer wizard step 1' },
  { path: `/fpc/farmers/${DEMO_FARMER_ID}?step=2`, label: 'Farmer wizard step 2' },
  { path: `/fpc/farmers/${DEMO_FARMER_ID}?step=3`, label: 'Farmer wizard step 3' },
  { path: `/fpc/farmers/${DEMO_FARMER_ID}/finance`, label: 'Farmer finance' },
  { path: `/fpc/farmers/${DEMO_FARMER_ID}/acknowledgement`, label: 'Farmer acknowledgement' },
  { path: '/fpc/surveys', label: 'Surveys directory' },
  { path: `/fpc/surveys/${DEMO_SURVEY_ID}`, label: 'Survey wizard' },
  { path: '/fpc/shareholders', label: 'Shareholders directory' },
  { path: '/fpc/shareholders/new?step=1', label: 'Shareholder wizard step 1' },
  { path: '/fpc/shareholders/new?step=4', label: 'Shareholder wizard step 4' },
  { path: `/fpc/shareholders/${DEMO_SHAREHOLDER_ID}/receipt`, label: 'Shareholder receipt' },
  { path: `/fpc/shareholders/${DEMO_SHAREHOLDER_ID}/certificate`, label: 'Shareholder certificate' },
  { path: '/fpc/inventory', label: 'Inventory overview' },
  { path: '/fpc/inventory/commodity', label: 'Commodity inventory' },
  { path: '/fpc/inventory/farmer-products', label: 'Farmer products inventory' },
  { path: '/fpc/stores', label: 'Stores directory' },
  { path: '/fpc/stores/new', label: 'Create store' },
  { path: `/fpc/stores/${DEMO_STORE_ID}`, label: 'Store details' },
  { path: `/fpc/stores/${DEMO_STORE_ID}/edit`, label: 'Edit store' },
  { path: '/fpc/buyers', label: 'Buyers directory' },
  { path: '/fpc/buyers/new', label: 'Create buyer' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}?tab=overview`, label: 'Buyer profile overview' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}?tab=transactions`, label: 'Buyer profile transactions' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}?tab=ledger`, label: 'Buyer profile ledger' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}?tab=outstanding`, label: 'Buyer profile outstanding' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}?tab=statement`, label: 'Buyer profile statement' },
  { path: `/fpc/buyers/${DEMO_BUYER_ID}/edit`, label: 'Buyer edit form' },
  { path: '/fpc/suppliers', label: 'Suppliers directory' },
  { path: '/fpc/suppliers/new', label: 'Create supplier' },
  { path: `/fpc/suppliers/${DEMO_SUPPLIER_ID}`, label: 'Supplier profile' },
  { path: `/fpc/suppliers/${DEMO_SUPPLIER_ID}/edit`, label: 'Supplier edit form' },
  { path: '/fpc/procurement', label: 'Produce purchases' },
  { path: `/fpc/procurement/new?farmerId=${DEMO_FARMER_ID}`, label: 'New produce purchase' },
  { path: '/fpc/procurement/input-catalogue', label: 'Purchase catalogue' },
  { path: '/fpc/procurement/input-catalogue/manage', label: 'Manage input catalogue' },
  { path: '/fpc/procurement/input-catalogue/checkout', label: 'Purchase order checkout' },
  { path: '/fpc/procurement/purchase-orders', label: 'Purchase orders' },
  { path: `/fpc/procurement/purchase-orders/${DEMO_PO_ID}`, label: 'Purchase order document' },
  { path: '/fpc/procurement/farmer-orders', label: 'Farmer order catalogue' },
  { path: '/fpc/procurement/farmer-orders/manage', label: 'Farmer pricing & approvals' },
  { path: '/fpc/procurement/farmer-orders/history', label: 'Farmer purchase history' },
  { path: '/fpc/procurement/farmer-orders/review', label: 'Farmer purchase review' },
  { path: '/fpc/procurement/farmer-orders/demo-farmer-purchase-1/confirmation', label: 'Farmer purchase confirmation' },
  { path: '/fpc/procurement/farmer-orders/reversals/demo-reversal-1', label: 'Farmer reversal voucher' },
  { path: `/fpc/sales/orders/new?buyerId=${DEMO_BUYER_ID}`, label: 'Enter produce sale' },
  { path: `/fpc/sales/orders/${DEMO_SALES_ORDER_ID}/review`, label: 'Review buyer order' },
  { path: `/fpc/sales/orders/${DEMO_SALES_ORDER_ID}/document`, label: 'Sales order document' },
];

const TSF_ROUTES: Array<{ path: string; label: string }> = [
  { path: '/admin/onboard', label: 'Onboard new FPC' },
  { path: `/admin/onboard/${DEMO_INVITATION_ID}`, label: 'Invitation details' },
  { path: `/admin/onboard/${DEMO_FPC_PENDING_ID}`, label: 'Pending dossier review' },
  { path: '/admin/all-fpcs', label: 'All FPCs' },
  { path: '/admin/pending-approvals', label: 'Pending approvals' },
  { path: '/admin/catalog', label: 'Master catalog' },
  { path: '/admin/stores', label: 'TSF stores' },
  { path: `/admin/stores/${DEMO_STORE_ID}`, label: 'TSF store details' },
  { path: '/admin/buyers', label: 'TSF buyers' },
  { path: `/admin/buyers/${DEMO_BUYER_ID}`, label: 'TSF buyer profile' },
  { path: '/admin/suppliers', label: 'TSF suppliers' },
  { path: `/admin/suppliers/${DEMO_SUPPLIER_ID}`, label: 'TSF supplier profile' },
];

async function smokeAssertRoute(role: 'FpcAdmin' | 'TsfAdmin', path: string) {
  resetDemoApiBackend();
  setDemoModeActive(role === 'FpcAdmin' ? 'feat-organization' : 'feat-tsf-fpc-management');

  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/user-tours')) {
      return makeUserTourResponse();
    }
    throw new Error(`Unexpected real network request in demo mode: ${url}`);
  });
  const localSetSpy = vi.spyOn(localStorage, 'setItem');
  const sessionSetSpy = vi.spyOn(sessionStorage, 'setItem');

  const store = createSmokeStore(role);
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <AuthGuard />,
        children: [tsfAdminRoutes, fpcAdminRoutes],
      },
      { path: '*', element: <div>Not found</div> },
    ],
    { initialEntries: [path] }
  );

  const { container, unmount } = render(
    <Provider store={store}>
      <NotificationProvider>
        <GlobalLoadingProvider>
          <RouterProvider router={router} />
        </GlobalLoadingProvider>
      </NotificationProvider>
    </Provider>
  );

  // Wait for the AppLayout + lazy route fallback to settle.
  await waitFor(
    () => {
      expect(screen.queryByRole('status', { name: 'Loading page content' })).not.toBeInTheDocument();
      expect(container.textContent).not.toContain('Loading...');
    },
    { timeout: 8000 }
  );
  await new Promise((resolve) => setTimeout(resolve, 250));

  const unhandled = getUnhandledDemoRequests();
  const text = container.textContent ?? '';
  const hasErrorBoundary = text.includes('Failed to load page');
  const hasDemoBanner = screen.queryAllByTestId('demo-mode-banner').length > 0;
  const unexpectedFetches = fetchSpy.mock.calls
    .map(([input]) =>
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    )
    .filter((url) => !url.includes('/user-tours'));
  const storageWrites =
    localSetSpy.mock.calls.length + sessionSetSpy.mock.calls.length;

  localSetSpy.mockRestore();
  sessionSetSpy.mockRestore();
  fetchSpy.mockRestore();
  unmount();

  return {
    unhandled,
    hasErrorBoundary,
    hasDemoBanner,
    unexpectedFetches,
    storageWrites,
    text,
  };
}

describe('Demo route smoke coverage (real FPC & TSF Admin routes on the in-memory backend)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearDemoMode();
    resetDemoApiBackend();
  });

  it(
    'renders all FPC Admin demo routes with zero unhandled demo requests and no real network calls',
    async () => {
      const failures: string[] = [];
      for (const route of FPC_ROUTES) {
        const result = await smokeAssertRoute('FpcAdmin', route.path);
        if (
          result.unhandled.length > 0 ||
          result.hasErrorBoundary ||
          !result.hasDemoBanner ||
          result.unexpectedFetches.length > 0
        ) {
          failures.push(
            `${route.label} (${route.path}): unhandled=${JSON.stringify(result.unhandled)} errorBoundary=${result.hasErrorBoundary} banner=${result.hasDemoBanner} fetches=${JSON.stringify(result.unexpectedFetches)}`
          );
        }
      }
      expect(failures, failures.join('\n')).toEqual([]);
    },
    180000
  );

  it(
    'renders all TSF Admin demo routes with zero unhandled demo requests and no real network calls',
    async () => {
      const failures: string[] = [];
      for (const route of TSF_ROUTES) {
        const result = await smokeAssertRoute('TsfAdmin', route.path);
        if (
          result.unhandled.length > 0 ||
          result.hasErrorBoundary ||
          !result.hasDemoBanner ||
          result.unexpectedFetches.length > 0
        ) {
          failures.push(
            `${route.label} (${route.path}): unhandled=${JSON.stringify(result.unhandled)} errorBoundary=${result.hasErrorBoundary} banner=${result.hasDemoBanner} fetches=${JSON.stringify(result.unexpectedFetches)}`
          );
        }
      }
      expect(failures, failures.join('\n')).toEqual([]);
    },
    120000
  );
});
