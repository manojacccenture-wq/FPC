import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { type AuthState, type CurrentUserProfile } from '../../features/auth/slices/authSlice';
import { AuthGuard } from './AuthGuard';
import { RoleGuard } from './RoleGuard';
import { PermissionGuard } from './PermissionGuard';
import { hasAnyPermission } from './permissions';

vi.mock('../../features/auth/components/ChangePasswordModal', () => ({
  ChangePasswordModal: () => <div data-testid="change-password-modal">Change Password Required</div>,
}));

const sampleUser: CurrentUserProfile = {
  userId: 'u-1',
  email: 'user@fpc.in',
  fullName: 'Test User',
  isTwoFactorEnabled: false,
  activeFpcId: 'fpc-1',
  activeFpcName: 'Test FPC',
  activeRoleCode: 'FpcAdmin',
  permissions: ['inventory:view', 'farmer:read'],
  memberships: [],
};

function renderWithAuth(authState: Partial<AuthState>, ui: React.ReactElement, initialPath = '/protected') {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        isAuthenticated: false,
        currentUser: null,
        activeFpcId: null,
        activeRole: null,
        activeFpcLogoUrl: null,
        availableMemberships: [],
        isInitialized: true,
        pendingTwoFactor: null,
        ...authState,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/fallback" element={<div>Fallback Page</div>} />
          <Route path="/protected" element={ui} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe('Route guards & permissions', () => {
  it('AuthGuard waits for initialization before redirecting', () => {
    renderWithAuth(
      { isInitialized: false, isAuthenticated: false },
      <AuthGuard fallback={<div>Checking session...</div>}>
        <div>Secret</div>
      </AuthGuard>
    );
    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('AuthGuard redirects unauthenticated users to /login', () => {
    renderWithAuth(
      { isInitialized: true, isAuthenticated: false },
      <AuthGuard>
        <div>Secret</div>
      </AuthGuard>
    );
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('AuthGuard renders mandatory ChangePasswordModal when mustChangePassword is true', () => {
    renderWithAuth(
      {
        isInitialized: true,
        isAuthenticated: true,
        mustChangePassword: true,
        currentUser: { ...sampleUser, mustChangePassword: true },
      },
      <AuthGuard>
        <div>Protected Content</div>
      </AuthGuard>
    );
    expect(screen.getByTestId('change-password-modal')).toBeInTheDocument();
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('RoleGuard permits matching roles and redirects disallowed roles', () => {
    renderWithAuth(
      { activeRole: 'FpcAdmin' },
      <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fallback">
        <div>Admin Panel</div>
      </RoleGuard>
    );
    expect(screen.getByText('Admin Panel')).toBeInTheDocument();

    renderWithAuth(
      { activeRole: 'Farmer' },
      <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fallback">
        <div>Admin Panel</div>
      </RoleGuard>
    );
    expect(screen.getByText('Fallback Page')).toBeInTheDocument();
  });

  it('PermissionGuard supports matchAll and any-permission checks', () => {
    expect(hasAnyPermission(null, ['inventory:view'])).toBe(false);
    expect(hasAnyPermission(sampleUser, [])).toBe(false);
    expect(hasAnyPermission(sampleUser, ['inventory:view', 'inventory:create'], false)).toBe(true);
    expect(hasAnyPermission(sampleUser, ['inventory:view', 'inventory:create'], true)).toBe(false);

    renderWithAuth(
      { currentUser: sampleUser, isAuthenticated: true },
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fallback">
        <div>Inventory View</div>
      </PermissionGuard>
    );
    expect(screen.getByText('Inventory View')).toBeInTheDocument();

    renderWithAuth(
      { currentUser: sampleUser, isAuthenticated: true },
      <PermissionGuard requiredPermissions={['inventory:create']} fallbackUrl="/fallback">
        <div>Inventory Create</div>
      </PermissionGuard>
    );
    expect(screen.getByText('Fallback Page')).toBeInTheDocument();
  });
});
