import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../shared/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/config/env')>();
  return {
    ...actual,
    API_BASE_URL: 'http://localhost:5173/api/v1',
  };
});

import { baseApi } from '../../app/api/baseApi';
import authReducer from '../auth/slices/authSlice';
import uiReducer from '../../shared/slices/uiSlice';
import syncReducer from '../../shared/slices/syncSlice';
import homeTourReducer, { startTour } from './slices/tourSlice';
import homeTourDemoReducer from './demo/demoSlice';
import { AppInitGate } from '../../app/router/AppInitGate';
import { HomeTourController } from './index';
import { clearDemoMode, isDemoModeActive } from './demo/demoMode';

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
      sync: syncReducer,
      homeTour: homeTourReducer,
      homeTourDemo: homeTourDemoReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });
}

describe('Regression: selecting Organisation tour under AppInitGate never loops /api/v1/auth/me', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    clearDemoMode();
    Element.prototype.scrollIntoView = vi.fn();
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes('/auth/me')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              userId: 'user-1',
              email: 'admin@example.com',
              fullName: 'Test Admin',
              isTwoFactorEnabled: false,
              activeFpcId: 'fpc-1',
              activeFpcName: 'Sample FPC',
              activeRoleCode: 'FpcAdmin',
              permissions: ['fpc:read', 'fpc:update', 'farmer:view'],
              memberships: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/user-tours/')) {
        return new Response(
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
        );
      }

      return new Response(JSON.stringify({ success: true, data: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
  });

  afterEach(() => {
    clearDemoMode();
    vi.restoreAllMocks();
  });

  it('calls /auth/me exactly once during bootstrap and ZERO extra times when entering, navigating, and exiting Organisation tour', async () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <AppInitGate>
            <div data-tour="dash-statutory">Statutory Overview</div>
            <div data-tour="dash-open-reg">Open Registration Form</div>
            <HomeTourController />
          </AppInitGate>
        </MemoryRouter>
      </Provider>
    );

    // Initial bootstrap completes with exactly one /auth/me call
    await waitFor(() => {
      expect(store.getState().auth.isInitialized).toBe(true);
      expect(store.getState().auth.isAuthenticated).toBe(true);
    });

    const countMeCalls = () =>
      fetchSpy.mock.calls.filter((call: Parameters<typeof fetch>) => {
        const input = call[0];
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        return url.includes('/auth/me');
      }).length;

    expect(countMeCalls()).toBe(1);

    // Enter Organisation Feature Tour (route-based DEMO MODE)
    store.dispatch(
      startTour({
        tourId: 'feat-organization',
        tourVersion: 1,
        mode: 'replay',
        startIndex: 4,
      })
    );

    await waitFor(() => {
      expect(isDemoModeActive()).toBe(true);
      expect(screen.getByTestId('tour-explore-child-btn')).toBeInTheDocument();
    });

    // Drill into nested inner tour (parent -> child while staying in route-based demo mode)
    fireEvent.click(screen.getByTestId('tour-explore-child-btn'));
    await waitFor(() => {
      expect(store.getState().homeTour.tourId).toBe('inner-organization-wizard');
      expect(isDemoModeActive()).toBe(true);
    });

    // Return to parent tour and exit
    fireEvent.click(screen.getByTestId('tour-return-parent-btn'));
    await waitFor(() => {
      expect(store.getState().homeTour.tourId).toBe('feat-organization');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Finish Tour' }));
    await waitFor(() => {
      expect(store.getState().homeTour.isOpen).toBe(false);
      expect(isDemoModeActive()).toBe(false);
    });

    // AppInitGate never unmounted and /auth/me was NEVER re-called!
    expect(screen.queryByText('Verifying secure session...')).not.toBeInTheDocument();
    expect(countMeCalls()).toBe(1);
  });
});
