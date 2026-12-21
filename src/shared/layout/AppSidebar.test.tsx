import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CurrentUserProfile } from '../../features/auth/slices/authSlice';
import uiReducer from '../slices/uiSlice';
import { AppSidebar, type AppSidebarProps } from './AppSidebar';

vi.mock('../../features/fpc/api/fpcApi', () => ({
  useGetFpcsQuery: () => ({ data: [] }),
}));

vi.mock('../components/OrganizationSwitcher', () => ({
  OrganizationSwitcher: () => <span>Green Valley FPC</span>,
}));

const FULL_PERMS = [
  'fpc:read',
  'fpc:update',
  'farmer:view',
  'shareholder:view',
  'survey:view',
  'store:view',
  'buyer:view',
  'supplier:view',
  'procurement:view',
  'sales:view',
  'supplier_procurement:view',
  'farmer_sale:view',
];

function createTestUser(permissions: string[] = FULL_PERMS): CurrentUserProfile {
  return {
    userId: 'u-1',
    email: 'fpc@example.com',
    fullName: 'Ramesh Kumar',
    isTwoFactorEnabled: false,
    activeFpcId: 'fpc-1',
    activeFpcName: 'Green Valley FPC',
    activeRoleCode: 'FpcAdmin',
    permissions,
    memberships: [
      {
        fpcId: 'fpc-1',
        fpcName: 'Green Valley FPC',
        roleId: 'r-1',
        roleName: 'FPC Administrator',
        roleCode: 'FpcAdmin',
        isActive: true,
      },
    ],
  };
}

function NavHarness() {
  const navigate = useNavigate();
  return (
    <div>
      <button type="button" onClick={() => navigate('/fpc/sales/orders/ord-1/review')}>
        Go Sale Review
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Go Back
      </button>
    </div>
  );
}

function renderSidebar(
  initialEntries: string[] = ['/fpc/dashboard'],
  permissions: string[] = FULL_PERMS,
  sidebarProps: AppSidebarProps = {}
) {
  const authSliceReducer = (
    state = {
      isAuthenticated: true,
      currentUser: createTestUser(permissions),
      activeFpcId: 'fpc-1',
      activeRole: 'FpcAdmin',
      activeFpcLogoUrl: null,
      availableMemberships: [],
      isInitialized: true,
      pendingTwoFactor: null,
    }
  ) => state;

  const store = configureStore({
    reducer: combineReducers({
      auth: authSliceReducer,
      ui: uiReducer,
    }),
  });

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppSidebar {...sidebarProps} />
          <Routes>
            <Route path="*" element={<NavHarness />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    ),
  };
}

describe('AppSidebar (FPC Admin)', () => {
  it('renders the 4 organized sections and keeps Buying/Selling collapsed by default on dashboard', () => {
    const { container } = renderSidebar(['/fpc/dashboard']);

    const sectionLabels = Array.from(
      container.querySelectorAll('.sidebar-section-label')
    ).map((el) => el.textContent);
    expect(sectionLabels).toEqual([
      'Overview',
      'Members & Community',
      'Partners & Stores',
      'Trading & Procurement',
    ]);

    expect(screen.getByRole('button', { name: /members & surveys/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('button', { name: /^buying$/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /^selling$/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard & Profile' });
    expect(dashboardLink).toHaveAttribute('aria-current', 'page');
    expect(dashboardLink).toHaveAttribute('data-tour', 'nav-fpc-dashboard');
  });

  it('auto-expands Selling on nested buyer sale routes and updates on Back navigation', () => {
    renderSidebar(['/fpc/dashboard']);

    fireEvent.click(screen.getByRole('button', { name: 'Go Sale Review' }));
    expect(screen.getByRole('button', { name: /^selling$/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('link', { name: 'Commodity Sales (Buyers)' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: /^buying$/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    // Manual collapse of the active accordion keeps user on the page
    fireEvent.click(screen.getByRole('button', { name: /^selling$/i }));
    expect(screen.getByRole('button', { name: /^selling$/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    // Navigating back highlights Dashboard again
    fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));
    expect(screen.getByRole('link', { name: 'Dashboard & Profile' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('hides unauthorized items and empty sections based on permissions', () => {
    renderSidebar(['/fpc/dashboard'], ['fpc:read', 'farmer:view']);

    expect(screen.getByRole('link', { name: 'Farmers' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Baseline Surveys' })).not.toBeInTheDocument();
    expect(screen.queryByText('Partners & Stores')).not.toBeInTheDocument();
    expect(screen.queryByText('Trading & Procurement')).not.toBeInTheDocument();
  });

  it('supports Ctrl+K / Cmd+K search focus, legacy keyword search, empty state, and Escape handling', () => {
    const onCloseMobile = vi.fn();
    renderSidebar(['/fpc/dashboard'], FULL_PERMS, { isMobileOpen: true, onCloseMobile });

    const searchInput = screen.getByPlaceholderText('Search pages');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(searchInput).toHaveFocus();
    searchInput.blur();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(searchInput).toHaveFocus();

    fireEvent.change(searchInput, { target: { value: 'farmer order products' } });
    expect(screen.getByRole('link', { name: 'Farmer Input Orders' })).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'no-such-screen' } });
    expect(screen.getByRole('status')).toHaveTextContent(/no pages match/i);

    // First Escape clears search without closing mobile drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(searchInput).toHaveValue('');
    expect(onCloseMobile).not.toHaveBeenCalled();

    // Second Escape closes mobile drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseMobile).toHaveBeenCalledTimes(1);
  });

  it('expands a collapsed desktop rail when clicking an accordion button', () => {
    const { store } = renderSidebar(['/fpc/dashboard'], FULL_PERMS, { isCollapsed: true });

    const buyingBtn = screen.getByRole('button', { name: 'Buying' });
    fireEvent.click(buyingBtn);
    expect(store.getState().ui.isSidebarCollapsed).toBe(false);
    expect(screen.getByRole('link', { name: 'Produce Purchases' })).toBeInTheDocument();
  });
});
