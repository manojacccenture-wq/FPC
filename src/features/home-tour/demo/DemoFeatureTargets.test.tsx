import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { clearDemoMode, setDemoModeActive } from './demoMode';
import { resetDemoApiBackend } from './demoApiBackend';
import { DEMO_FPC_ID } from './demoFixtures';
import { FPC_FEATURE_TOURS } from '../configs/features/fpcFeatureTours';
import { INNER_FEATURE_TOURS } from '../configs/features/innerFeatureTours';
import { TSF_FEATURE_TOURS } from '../configs/features/tsfFeatureTours';
import type { TourDefinition } from '../types/tour.types';

const ALL_PERMISSIONS = [
  'farmer:view',
  'farmer:create',
  'survey:view',
  'survey:create',
  'shareholder:view',
  'shareholder:create',
  'shareholder:update',
  'store:view',
  'store:create',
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
  'tsf:manage_fpc',
  'tsf:cross_tenant_read',
];

function makeAuthState(role: TourDefinition['role']): AuthState {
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
      userId: `user-${role}`,
      email: 'demo.user@example.invalid',
      fullName: 'Demo User',
      isTwoFactorEnabled: false,
      activeFpcId: isFpc ? DEMO_FPC_ID : null,
      activeFpcName: isFpc ? 'Sample Producer Company Ltd (Demo)' : null,
      organizationName: isFpc ? 'Sample Producer Company Ltd (Demo)' : 'Tata Steel Foundation',
      activeRoleCode: role,
      permissions: ALL_PERMISSIONS,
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

function createStore(role: TourDefinition['role']) {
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

const TOURS = [...FPC_FEATURE_TOURS, ...INNER_FEATURE_TOURS, ...TSF_FEATURE_TOURS];

describe('All FPC and TSF feature/inner tour targets exist on the real demo routes', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/user-tours')) {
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
      throw new Error(`Unexpected real network request in demo mode: ${url}`);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearDemoMode();
    resetDemoApiBackend();
  });

  it(
    'every feature and inner tour step selector resolves to a real rendered element',
    async () => {
      const failures: string[] = [];

      for (const tour of TOURS) {
        for (const step of tour.steps) {
          if (!step.targetSelector) continue;
          resetDemoApiBackend();
          setDemoModeActive(tour.id);
          const store = createStore(tour.role);
          const route = step.route ?? tour.defaultRoute;
          const router = createMemoryRouter(
            [
              {
                path: '/',
                element: <AuthGuard />,
                children: [tsfAdminRoutes, fpcAdminRoutes],
              },
              { path: '*', element: <div>Not found</div> },
            ],
            { initialEntries: [route] }
          );
          const { unmount } = render(
            <Provider store={store}>
              <NotificationProvider>
                <GlobalLoadingProvider>
                  <RouterProvider router={router} />
                </GlobalLoadingProvider>
              </NotificationProvider>
            </Provider>
          );

          try {
            await waitFor(
              () => {
                expect(
                  screen.queryByRole('status', { name: 'Loading page content' })
                ).not.toBeInTheDocument();
              },
              { timeout: 8000 }
            );

            if (step.accordionSelector) {
              const accordion = document.querySelector<HTMLElement>(step.accordionSelector);
              if (accordion && accordion.getAttribute('aria-expanded') !== 'true') {
                fireEvent.click(accordion);
              }
            }
            if (step.tabSelector) {
              const tab = document.querySelector<HTMLElement>(step.tabSelector);
              if (tab && tab.getAttribute('aria-selected') !== 'true') {
                fireEvent.click(tab);
              }
            }

            const selector = step.targetSelector;
            await waitFor(
              () => {
                const el = document.querySelector<HTMLElement>(selector);
                expect(el, `Missing selector ${selector} on route ${route}`).not.toBeNull();
              },
              { timeout: 4000 }
            );
          } catch (err) {
            failures.push(
              `${tour.id} / ${step.id} (${route}): ${err instanceof Error ? err.message : String(err)}`
            );
          } finally {
            unmount();
          }
        }
      }

      expect(failures, failures.join('\n')).toEqual([]);
    },
    240000
  );
});
