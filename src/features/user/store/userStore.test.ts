import { describe, expect, it } from 'vitest';
import { initialUserState } from './index';

describe('initialUserState', () => {
  it('starts unauthenticated with no current user and not loading', () => {
    expect(initialUserState).toEqual({
      currentUser: null,
      isAuthenticated: false,
      isLoading: false,
    });
  });
});
