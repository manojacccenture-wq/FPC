import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

vi.mock('../../shared/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/config/env')>();
  return {
    ...actual,
    API_BASE_URL: 'http://localhost:5173/api/v1',
  };
});

import { rootReducer } from '../../app/store/rootReducer';
import { baseApi } from '../../app/api/baseApi';
import { geocodingApi } from '../../features/onboarding/api/geocodingApi';
import { ifscApi } from '../../features/onboarding/api/ifscApi';
import type { AuthState } from '../auth/slices/authSlice';
import { startTour } from './slices/tourSlice';
import { ALL_REGISTERED_TOURS, getTourById } from './index';
import { AuthGuard } from '../../shared/guards/AuthGuard';
import { NotificationProvider } from '../../shared/notifications';
import { GlobalLoadingProvider } from '../../shared/loading';
import { fpcAdminRoutes } from '../../roles/fpc-admin/routing';
import { tsfAdminRoutes } from '../../roles/tsf-admin/routing';
import { clearDemoMode, isDemoModeActive } from './demo/demoMode';
import {
  getDemoState,
  getUnhandledDemoRequests,
  resetDemoApiBackend,
} from './demo/demoApiBackend';
import { DEMO_FPC_ID } from './demo/demoFixtures';

function mockRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

function makeAuthState(overrides: Partial<AuthState> = {}): AuthState {
  return {
    isAuthenticated: true,
    isInitialized: true,
    activeRole: 'FpcAdmin',
    activeFpcId: DEMO_FPC_ID,
    activeFpcLogoUrl: null,
    availableMemberships: [],
    pendingTwoFactor: null,
    mustChangePassword: false,
    currentUser: {
      userId: 'user-1',
      email: 'admin@example.invalid',
      fullName: 'Test Admin',
      isTwoFactorEnabled: false,
      activeFpcId: DEMO_FPC_ID,
      activeFpcName: 'Sample Producer Company Ltd (Demo)',
      organizationName: 'Sample Producer Company Ltd (Demo)',
      activeRoleCode: 'FpcAdmin',
      permissions: [
        'farmer:view',
        'farmer:create',
        'farmer_sale:view',
        'farmer_sale:manage_pricing',
        'survey:view',
        'shareholder:view',
        'buyer:view',
        'store:view',
        'supplier:view',
        'procurement:view',
        'sales:view',
        'supplier_procurement:view',
        'tsf:all',
      ],
      memberships: [
        {
          fpcId: DEMO_FPC_ID,
          fpcName: 'Sample Producer Company Ltd (Demo)',
          roleId: 'role-fpc-admin',
          roleCode: 'FpcAdmin',
          roleName: 'FPC Administrator',
          isActive: true,
          logoUrl: null,
        },
      ],
    },
    ...overrides,
  };
}

function createTestStore(authOverrides: Partial<AuthState> = {}) {
  return configureStore({
    reducer: rootReducer,
    preloadedState: { auth: makeAuthState(authOverrides) },
    middleware: (gDM) =>
      gDM({ serializableCheck: false }).concat(
        baseApi.middleware,
        geocodingApi.middleware,
        ifscApi.middleware
      ),
  });
}

const userTourResponse = () =>
  new Response(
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

describe('Deep nested inner-feature tours on real routes with in-memory demo backend', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let localSetSpy: ReturnType<typeof vi.spyOn>;
  let sessionSetSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
      mockRect(180, 160, 260, 44)
    );
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/user-tours')) {
        return userTourResponse();
      }
      throw new Error(`Unexpected real network request in demo mode: ${url}`);
    });
    localSetSpy = vi.spyOn(Storage.prototype, 'setItem');
    sessionSetSpy = vi.spyOn(sessionStorage, 'setItem');
    resetDemoApiBackend();
    clearDemoMode();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearDemoMode();
    resetDemoApiBackend();
  });

  it('registers all 23 tours including all 6 deep inner-feature tours', () => {
    expect(ALL_REGISTERED_TOURS).toHaveLength(23);
    const ids = ALL_REGISTERED_TOURS.map((t) => t.id);
    for (const innerId of [
      'inner-organization-wizard',
      'inner-farmer-wizard',
      'inner-survey-sections',
      'inner-shareholder-wizard',
      'inner-buyer-profile',
      'inner-farmer-order-demo',
    ]) {
      expect(ids).toContain(innerId);
      const def = getTourById(innerId as never);
      expect(def?.kind).toBe('inner');
      expect(def?.demoId).toBeDefined();
    }
  });

  it('drills into Organization 8-step route-based walkthrough, navigates real steps, and returns to parent', async () => {
    const store = createTestStore();
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <AuthGuard />,
          children: [tsfAdminRoutes, fpcAdminRoutes],
        },
        { path: '*', element: <div>Not found</div> },
      ],
      { initialEntries: ['/fpc/dashboard'] }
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

    await waitFor(
      () => {
        expect(screen.queryByRole('status', { name: 'Loading page content' })).not.toBeInTheDocument();
        expect(document.querySelector('[data-tour="dash-open-reg"]')).not.toBeNull();
      },
      { timeout: 8000 }
    );

    fetchSpy.mockClear();
    localSetSpy.mockClear();
    sessionSetSpy.mockClear();

    // Start parent Organization tour at final step (index 4) which chains `inner-organization-wizard`
    store.dispatch(
      startTour({
        tourId: 'feat-organization',
        tourVersion: 1,
        mode: 'replay',
        startIndex: 4,
      })
    );

    expect(await screen.findByTestId('tour-explore-child-btn')).toBeInTheDocument();
    expect(isDemoModeActive()).toBe(true);
    expect(screen.getByTestId('demo-mode-banner')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tour-explore-child-btn'));

    await waitFor(() => {
      expect(isDemoModeActive()).toBe(true);
      expect(store.getState().homeTour.parentStack).toHaveLength(1);
    });
    expect(await screen.findByTestId('tour-return-parent-btn')).toBeInTheDocument();
    expect(await screen.findByText('Company Profile & CIN')).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByTestId('home-tour-overlay')).toHaveAttribute('data-anchored', 'true');
        expect(document.querySelector('[data-tour="fpc-step-1"]')).not.toBeNull();
      },
      { timeout: 8000 }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' })); // Step 2 Legal
    expect(await screen.findByText('PAN, GSTIN & Statutory IDs')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' })); // Step 3 Bank
    expect(await screen.findByText('Bank IFSC Lookup & Share Capital')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' })); // Step 4 Directors
    expect(await screen.findByText('Directors, DOB & Shareholding')).toBeInTheDocument();
    await waitFor(
      () => {
        expect(document.querySelector('[data-tour="fpc-step-4"]')).not.toBeNull();
        expect(screen.getByTestId('home-tour-overlay')).toHaveAttribute('data-anchored', 'true');
      },
      { timeout: 5000 }
    );
    // The wizard actually moved to Step 4 via URL query synchronization
    expect(router.state.location.pathname).toBe('/fpc/register');
    expect(router.state.location.search).toBe('?step=4');

    // Return to parent tour restores exact parent tourId & step index
    fireEvent.click(screen.getByTestId('tour-return-parent-btn'));
    await waitFor(() => {
      expect(store.getState().homeTour.tourId).toBe('feat-organization');
      expect(store.getState().homeTour.currentStepIndex).toBe(4);
      expect(store.getState().homeTour.parentStack).toHaveLength(0);
    });
    // Parent feature tour is also route-based demo mode, so banner stays until the tour closes.
    expect(screen.getByTestId('demo-mode-banner')).toBeInTheDocument();

    // While the demo tour is active, zero real business API calls or storage writes happen.
    const demoNonTourCalls = fetchSpy.mock.calls
      .map((call: unknown[]) => {
        const input = call[0];
        if (typeof input === 'string') return input;
        if (input instanceof URL) return input.toString();
        if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
        return String(input);
      })
      .filter((url: string) => !url.includes('/user-tours'));
    expect(demoNonTourCalls).toEqual([]);
    expect(getUnhandledDemoRequests()).toEqual([]);
    expect(localSetSpy).not.toHaveBeenCalled();
    expect(sessionSetSpy).not.toHaveBeenCalled();

    // Close the tour and confirm demo mode cleanup
    fireEvent.click(screen.getByRole('button', { name: 'Finish Tour' }));
    await waitFor(() => {
      expect(store.getState().homeTour.isOpen).toBe(false);
      expect(isDemoModeActive()).toBe(false);
    });
    await waitFor(() => {
      expect(screen.queryByTestId('demo-mode-banner')).not.toBeInTheDocument();
    });
    expect(localSetSpy).not.toHaveBeenCalled();
    expect(sessionSetSpy).not.toHaveBeenCalled();
    unmount();
  }, 30000);

  it('allows a safe in-memory withdrawal interaction from the farmer finance inner tour and shows the simulated result', async () => {
    const store = createTestStore();
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <AuthGuard />,
          children: [tsfAdminRoutes, fpcAdminRoutes],
        },
        { path: '*', element: <div>Not found</div> },
      ],
      { initialEntries: ['/fpc/farmers/demo-farmer-1/finance'] }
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

    store.dispatch(
      startTour({
        tourId: 'inner-farmer-wizard',
        tourVersion: 1,
        mode: 'replay',
        startIndex: 2,
      })
    );

    await waitFor(
      () => {
        expect(screen.getByTestId('home-tour-overlay')).toHaveAttribute('data-anchored', 'true');
        expect(document.querySelector('[data-tour="farmer-new-withdrawal"]')).not.toBeNull();
      },
      { timeout: 8000 }
    );

    fetchSpy.mockClear();
    localSetSpy.mockClear();
    sessionSetSpy.mockClear();
    const withdrawalsBefore = (getDemoState().farmerWithdrawals['demo-farmer-1'] ?? []).length;

    fireEvent.click(screen.getByRole('button', { name: 'New withdrawal request' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Select bank account...' }));
    fireEvent.click(await screen.findByRole('option', { name: /Demo State Bank/i }));
    fireEvent.change(screen.getByPlaceholderText('Enter amount'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));

    expect(
      await screen.findByText('Withdrawal request submitted and amount placed on hold.')
    ).toBeInTheDocument();

    const withdrawalsAfter = getDemoState().farmerWithdrawals['demo-farmer-1'] ?? [];
    expect(withdrawalsAfter.length).toBe(withdrawalsBefore + 1);
    expect(withdrawalsAfter[0]?.amount).toBe(500);

    const nonTourCalls = fetchSpy.mock.calls
      .map((call: unknown[]) => {
        const input = call[0];
        if (typeof input === 'string') return input;
        if (input instanceof URL) return input.toString();
        if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
        return String(input);
      })
      .filter((url: string) => !url.includes('/user-tours'));
    expect(nonTourCalls).toEqual([]);
    expect(getUnhandledDemoRequests()).toEqual([]);
    expect(localSetSpy).not.toHaveBeenCalled();
    expect(sessionSetSpy).not.toHaveBeenCalled();
    unmount();
  }, 30000);
});
