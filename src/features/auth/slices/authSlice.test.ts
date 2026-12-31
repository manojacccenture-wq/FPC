import { describe, expect, it, beforeEach } from 'vitest';
import authReducer, {
  clearPendingTwoFactor,
  loggedOut,
  passwordChanged,
  setActiveFpc,
  setCredentials,
  setInitialized,
  setPendingTwoFactor,
  type AuthState,
  type CurrentUserProfile,
} from './authSlice';

const baseUser: CurrentUserProfile = {
  userId: 'u-1',
  email: 'admin@fpc.in',
  fullName: 'FPC Admin',
  isTwoFactorEnabled: false,
  activeFpcId: 'fpc-1',
  activeFpcName: 'Green Valley FPC',
  activeRoleCode: 'FpcAdmin',
  permissions: ['inventory:view'],
  mustChangePassword: true,
  activeFpcLogoUrl: 'https://cdn.example.com/logo-1.png',
  memberships: [
    {
      fpcId: 'fpc-1',
      fpcName: 'Green Valley FPC',
      roleId: 'r-1',
      roleName: 'FPC Admin',
      roleCode: 'FpcAdmin',
      isActive: true,
      logoUrl: 'https://cdn.example.com/logo-1.png',
    },
    {
      fpcId: 'fpc-2',
      fpcName: 'Sahyadri Agro FPC',
      roleId: 'r-2',
      roleName: 'Director',
      roleCode: 'FpcAdmin',
      isActive: true,
      logoUrl: 'https://cdn.example.com/logo-2.png',
    },
  ],
};

const emptyState: AuthState = {
  isAuthenticated: false,
  currentUser: null,
  activeFpcId: null,
  activeRole: null,
  activeFpcLogoUrl: null,
  availableMemberships: [],
  isInitialized: false,
  pendingTwoFactor: null,
};

describe('authSlice', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('persists and clears pending 2FA challenge in sessionStorage', () => {
    const withChallenge = authReducer(
      emptyState,
      setPendingTwoFactor({ challengeId: 'ch-1', email: 'admin@fpc.in' })
    );
    expect(withChallenge.pendingTwoFactor?.challengeId).toBe('ch-1');
    expect(sessionStorage.getItem('fpc_pending_2fa')).toContain('ch-1');

    const cleared = authReducer(withChallenge, clearPendingTwoFactor());
    expect(cleared.pendingTwoFactor).toBeNull();
    expect(sessionStorage.getItem('fpc_pending_2fa')).toBeNull();
  });

  it('sets credentials, marks initialized, and clears pending 2FA challenge', () => {
    const pending = authReducer(
      emptyState,
      setPendingTwoFactor({ challengeId: 'ch-2', email: 'admin@fpc.in' })
    );
    const authed = authReducer(pending, setCredentials({ user: baseUser }));

    expect(authed.isAuthenticated).toBe(true);
    expect(authed.isInitialized).toBe(true);
    expect(authed.activeFpcId).toBe('fpc-1');
    expect(authed.activeRole).toBe('FpcAdmin');
    expect(authed.mustChangePassword).toBe(true);
    expect(authed.pendingTwoFactor).toBeNull();
    expect(sessionStorage.getItem('fpc_pending_2fa')).toBeNull();
  });

  it('clears mustChangePassword flag on passwordChanged', () => {
    const authed = authReducer(emptyState, setCredentials({ user: baseUser }));
    const updated = authReducer(authed, passwordChanged());
    expect(updated.mustChangePassword).toBe(false);
    expect(updated.currentUser?.mustChangePassword).toBe(false);
  });

  it('switches active FPC and clears stale logo when membership is unmatched', () => {
    const authed = authReducer(emptyState, setCredentials({ user: baseUser }));
    const switched = authReducer(authed, setActiveFpc({ fpcId: 'fpc-2' }));
    expect(switched.activeFpcId).toBe('fpc-2');
    expect(switched.currentUser?.activeFpcName).toBe('Sahyadri Agro FPC');
    expect(switched.activeFpcLogoUrl).toBe('https://cdn.example.com/logo-2.png');

    const unmatched = authReducer(switched, setActiveFpc({ fpcId: 'fpc-unknown' }));
    expect(unmatched.activeFpcLogoUrl).toBeNull();
    expect(unmatched.currentUser?.activeFpcLogoUrl).toBeNull();
  });

  it('resets auth state cleanly on loggedOut and marks initialized', () => {
    const authed = authReducer(emptyState, setCredentials({ user: baseUser }));
    const out = authReducer(authed, loggedOut());
    expect(out.isAuthenticated).toBe(false);
    expect(out.currentUser).toBeNull();
    expect(out.activeFpcId).toBeNull();
    expect(out.availableMemberships).toEqual([]);
    expect(out.isInitialized).toBe(true);
    expect(sessionStorage.getItem('fpc_pending_2fa')).toBeNull();
  });

  it('sets isInitialized via setInitialized', () => {
    const state = authReducer(emptyState, setInitialized());
    expect(state.isInitialized).toBe(true);
  });
});
