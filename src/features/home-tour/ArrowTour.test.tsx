import React, { useState } from 'react';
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
import homeTourReducer, { startTour } from './slices/tourSlice';
import homeTourDemoReducer from './demo/demoSlice';
import { TabNav } from '../../shared/components';
import {
  ALL_REGISTERED_TOURS,
  getAvailableFeatureTours,
  HomeTourController,
  TourOverlay,
} from './index';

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
        'farmer_sale:view',
        'farmer_sale:create',
        'farmer_sale:manage_pricing',
        'farmer_sale:approve_product',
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
    preloadedState: { auth: makeAuthState(authOverrides) },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });
}

const FarmerOrdersMockPage: React.FC = () => {
  const [tab, setTab] = useState<'pricing' | 'approvals' | 'batches'>('pricing');
  return (
    <div>
      <button type="button" data-tour="fo-purchase-history">Purchase History</button>
      <button type="button" data-tour="fo-farmer-products">Farmer Products</button>
      <TabNav
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'pricing', label: 'Store-wise Selling Prices' },
          { key: 'approvals', label: 'Product Approvals' },
          { key: 'batches', label: 'Store Input Batches' },
        ]}
      />
      {tab === 'pricing' && (
        <div>
          <div data-tour="fo-search-products">Search products</div>
          <div data-tour="fo-price-scope">Price scope</div>
          <button type="button" data-tour="fo-configure-price">+ Configure Selling Price</button>
        </div>
      )}
      {tab === 'approvals' && <div data-tour="fo-approval-status">Approval status</div>}
      {tab === 'batches' && <button type="button" data-tour="fo-add-batch">+ Add Store Batch Intake</button>}
    </div>
  );
};

describe('Arrow-based interactive guided tour engine', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
      mockRect(200, 140, 180, 40)
    );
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fetchSpy.mockRestore();
  });

  it('renders spotlight + directional arrow when target rect is present', () => {
    render(
      <TourOverlay
        isOpen
        step={{
          id: 's1',
          module: 'Farmer Order Products',
          title: 'Store-wise Selling Prices',
          description: 'Manage prices per store.',
          targetSelector: '[data-tour="tab-pricing"]',
          placement: 'bottom',
          isSafeMutationBoundary: true,
        }}
        stepIndex={0}
        totalSteps={4}
        targetRect={mockRect(200, 140, 180, 40)}
        isWaitingForTarget={false}
        isTargetMissing={false}
        isSaving={false}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onSkip={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const dialog = screen.getByTestId('home-tour-overlay');
    expect(dialog).toHaveAttribute('data-anchored', 'true');
    expect(dialog).toHaveAttribute('data-arrow-side', 'bottom');
    expect(screen.getByTestId('home-tour-spotlight')).toBeInTheDocument();
    expect(screen.getByTestId('home-tour-arrow')).toBeInTheDocument();
    expect(screen.getByText(/Safe walkthrough stop:/i)).toBeInTheDocument();
  });

  it('auto-activates tabs and moves spotlight + arrow across Farmer Order Products steps', async () => {
    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/fpc/procurement/farmer-orders/manage']}>
          <FarmerOrdersMockPage />
          <HomeTourController />
        </MemoryRouter>
      </Provider>
    );

    store.dispatch(
      startTour({
        tourId: 'feat-farmer-orders',
        tourVersion: 1,
        mode: 'replay',
        startIndex: 0,
      })
    );

    // Step 1: Store-wise Selling Prices tab anchored with arrow
    await waitFor(() => {
      expect(screen.getByTestId('home-tour-overlay')).toHaveAttribute('data-anchored', 'true');
      expect(screen.getByTestId('home-tour-arrow')).toBeInTheDocument();
    });
    expect(screen.getByText('Store-wise Selling Prices', { selector: 'h2' })).toBeInTheDocument();

    // Advance through Search, Price Scope, Configure Selling Price -> auto-switch to Product Approvals tab!
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Search Products')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Price Scope Filter')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Configure Selling Price')).toBeInTheDocument();
    expect(screen.getByText(/Safe walkthrough stop:/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Product Approvals', { selector: 'h2' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Product Approvals' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });

    // Previous moves back cleanly to Configure Selling Price on tab 1
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Configure Selling Price')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Store-wise Selling Prices' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });
  });

  it('registers all active FPC and TSF Admin tours and excludes inactive TSF routes', () => {
    const ids = ALL_REGISTERED_TOURS.map((t) => t.id);
    for (const required of [
      'fpc-admin-home',
      'tsf-admin-home',
      'feat-organization',
      'feat-farmers',
      'feat-surveys',
      'feat-shareholders',
      'feat-stores',
      'feat-buyers',
      'feat-suppliers',
      'feat-procurement',
      'feat-sales',
      'feat-supplier-procurement',
      'feat-farmer-orders',
      'flow03-supplier-procurement-demo',
      'feat-tsf-fpc-management',
      'feat-tsf-catalog',
      'feat-tsf-oversight',
    ]) {
      expect(ids).toContain(required);
    }

    const tsfRoutes = ALL_REGISTERED_TOURS.filter((t) => t.role === 'TsfAdmin').flatMap((t) =>
      t.steps.map((s) => s.route).filter(Boolean)
    );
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

    // View-only TSF Admin never gets FPC-only mutation tours
    const tsfAvailable = getAvailableFeatureTours('TsfAdmin', ['tsf:all', 'store:view']).map(
      (t) => t.id
    );
    expect(tsfAvailable).toContain('feat-tsf-catalog');
    expect(tsfAvailable).not.toContain('feat-farmers');
    expect(tsfAvailable).not.toContain('feat-procurement');
  });
});
