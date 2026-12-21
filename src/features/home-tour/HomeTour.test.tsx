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
import authReducer, { type AuthState } from '../auth/slices/authSlice';
import uiReducer from '../../shared/slices/uiSlice';
import syncReducer from '../../shared/slices/syncSlice';
import homeTourReducer, { requestTourReplay } from './slices/tourSlice';
import {
  filterStepsForUser,
  getTourDefinitionForRole,
  HomeTourController,
} from './index';
import { AppHeader } from '../../shared/layout/AppHeader';
import type { UserTourStateDto } from './types/tour.types';

const baseTourState = (overrides: Partial<UserTourStateDto> = {}): UserTourStateDto => ({
  tourId: 'fpc-admin-home',
  fpcId: 'fpc-1',
  status: 'NotStarted',
  tourVersion: 1,
  completedVersion: null,
  skippedVersion: null,
  completedAtUtc: null,
  skippedAtUtc: null,
  lastReplayedAtUtc: null,
  replayCount: 0,
  lastStepId: null,
  shouldAutoStart: true,
  ...overrides,
});

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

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
      activeFpcName: 'Green Valley FPC',
      activeRoleCode: 'FpcAdmin',
      permissions: ['farmer:view', 'procurement:view'],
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
      [baseApi.reducerPath]: baseApi.reducer,
    },
    preloadedState: {
      auth: makeAuthState(authOverrides),
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });
}

async function resolveFetchRequest(input: RequestInfo | URL, init?: RequestInit) {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  let parsedBody: unknown = undefined;
  if (init?.body && typeof init.body === 'string') {
    parsedBody = JSON.parse(init.body);
  } else if (input instanceof Request && method !== 'GET' && method !== 'HEAD') {
    const text = await input.clone().text();
    if (text) parsedBody = JSON.parse(text);
  }
  return { url, method, body: parsedBody };
}

describe('HomeTour catalog & filtering', () => {
  it('returns distinct tour definitions for FpcAdmin and TsfAdmin and excludes inactive TSF routes', () => {
    const fpcTour = getTourDefinitionForRole('FpcAdmin');
    const tsfTour = getTourDefinitionForRole('TsfAdmin');
    const unknownTour = getTourDefinitionForRole('FarmerMember');

    expect(fpcTour?.id).toBe('fpc-admin-home');
    expect(tsfTour?.id).toBe('tsf-admin-home');
    expect(unknownTour).toBeNull();

    const tsfRoutes = tsfTour?.steps.map((s) => s.route).filter(Boolean) ?? [];
    for (const forbidden of [
      '/admin/dashboard',
      '/admin/monitoring',
      '/admin/network-data',
      '/admin/analytics',
      '/admin/gallery',
      '/admin/administration',
    ]) {
      expect(tsfRoutes).not.toContain(forbidden);
    }
  });

  it('filters FPC steps by user permissions', () => {
    const fpcTour = getTourDefinitionForRole('FpcAdmin')!;
    const minimalSteps = filterStepsForUser(fpcTour, 'FpcAdmin', ['farmer:view']);
    const ids = minimalSteps.map((s) => s.id);

    expect(ids).toContain('fpc-welcome');
    expect(ids).toContain('fpc-farmers');
    expect(ids).not.toContain('fpc-procurement');
    expect(ids).not.toContain('fpc-buyer-sales');
    expect(ids).not.toContain('fpc-purchase-orders');
    expect(ids).not.toContain('fpc-farmer-orders');
  });
});

describe('HomeTourController & Header Help integration', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('auto-starts once when backend returns shouldAutoStart=true and skips cleanly via Skip Tour', async () => {
    const skipSpy = vi.fn();
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = await resolveFetchRequest(input, init);
      if (req.method === 'GET' && req.url.includes('/user-tours/')) {
        return makeJsonResponse({ success: true, data: baseTourState({ shouldAutoStart: true }) });
      }
      if (req.method === 'POST' && req.url.endsWith('/skip')) {
        skipSpy(req.body);
        return makeJsonResponse({
          success: true,
          data: baseTourState({ status: 'Skipped', skippedVersion: 1, shouldAutoStart: false }),
        });
      }
      return makeJsonResponse({ success: true, data: null });
    });

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByTestId('home-tour-overlay')).toBeInTheDocument();
    expect(screen.getByText('Welcome to your FPC Portal')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Skip Tour' }));

    await waitFor(() => {
      expect(skipSpy).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('home-tour-overlay')).not.toBeInTheDocument();
    });
    expect(skipSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tourVersion: 1,
        lastStepId: 'fpc-welcome',
        fpcId: 'fpc-1',
      })
    );
  });

  it('does not auto-start when backend returns shouldAutoStart=false', async () => {
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = await resolveFetchRequest(input, init);
      if (req.method === 'GET' && req.url.includes('/user-tours/')) {
        return makeJsonResponse({
          success: true,
          data: baseTourState({ status: 'Completed', completedVersion: 1, shouldAutoStart: false }),
        });
      }
      return makeJsonResponse({ success: true, data: null });
    });

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
      expect(store.getState().homeTour.isOpen).toBe(false);
    });
    expect(screen.queryByTestId('home-tour-overlay')).not.toBeInTheDocument();
  });

  it('opens Help dropdown with Home Tour and preserves Help & Support Desk modal', async () => {
    const replaySpy = vi.fn();
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = await resolveFetchRequest(input, init);
      if (req.method === 'GET' && req.url.includes('/user-tours/')) {
        return makeJsonResponse({
          success: true,
          data: baseTourState({ status: 'Completed', completedVersion: 1, shouldAutoStart: false }),
        });
      }
      if (req.method === 'POST' && req.url.endsWith('/replay')) {
        replaySpy(req.body);
        return makeJsonResponse({
          success: true,
          data: baseTourState({
            status: 'Completed',
            completedVersion: 1,
            replayCount: 1,
            shouldAutoStart: false,
          }),
        });
      }
      return makeJsonResponse({ success: true, data: null });
    });

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <AppHeader />
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    // Open Help menu -> click Help & Support Desk
    fireEvent.click(screen.getByRole('button', { name: 'Help and Support' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Help & Support Desk/i }));
    expect(await screen.findByText('Help & Support Desk')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Open Help menu -> click Home Tour
    fireEvent.click(screen.getByRole('button', { name: 'Help and Support' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Home Tour/i }));

    expect(await screen.findByTestId('home-tour-overlay')).toBeInTheDocument();
    await waitFor(() => {
      expect(replaySpy).toHaveBeenCalledTimes(1);
    });
  });

  it('completes the tour and still works gracefully if replay API fails', async () => {
    const completeSpy = vi.fn();
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = await resolveFetchRequest(input, init);
      if (req.method === 'GET' && req.url.includes('/user-tours/')) {
        return makeJsonResponse({
          success: true,
          data: baseTourState({ status: 'Skipped', skippedVersion: 1, shouldAutoStart: false }),
        });
      }
      if (req.method === 'POST' && req.url.endsWith('/replay')) {
        return makeJsonResponse({ success: false, message: 'Server error' }, 500);
      }
      if (req.method === 'POST' && req.url.endsWith('/complete')) {
        completeSpy(req.body);
        return makeJsonResponse({
          success: true,
          data: baseTourState({ status: 'Completed', completedVersion: 1, shouldAutoStart: false }),
        });
      }
      return makeJsonResponse({ success: true, data: null });
    });

    const store = createTestStore({
      currentUser: {
        ...makeAuthState().currentUser!,
        permissions: [],
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    store.dispatch(requestTourReplay());
    expect(await screen.findByTestId('home-tour-overlay')).toBeInTheDocument();

    let safety = 0;
    while (safety < 20) {
      safety += 1;
      const finishBtn = screen.queryByRole('button', { name: 'Finish Tour' });
      if (finishBtn) {
        fireEvent.click(finishBtn);
        break;
      }
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    }

    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('home-tour-overlay')).not.toBeInTheDocument();
    });
  });

  it('does not crash when initial tour status API returns 500', async () => {
    fetchSpy.mockImplementation(async () =>
      makeJsonResponse({ success: false, message: 'boom' }, 500)
    );

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/dashboard']}>
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
      expect(store.getState().homeTour.isOpen).toBe(false);
    });
    expect(screen.queryByTestId('home-tour-overlay')).not.toBeInTheDocument();
  });
});
