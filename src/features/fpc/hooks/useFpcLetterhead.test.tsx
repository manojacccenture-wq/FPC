import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../../auth/slices/authSlice';

const mockUseGetFpcDetailsQuery = vi.fn();

vi.mock('../api/fpcApi', () => ({
  useGetFpcDetailsQuery: (...args: unknown[]) => mockUseGetFpcDetailsQuery(...args),
}));

import { useFpcLetterhead } from './useFpcLetterhead';

describe('useFpcLetterhead', () => {
  it('builds letterhead from FPC details and active logo URL', () => {
    mockUseGetFpcDetailsQuery.mockReturnValue({
      data: {
        name: 'Sahyadri Agro Producers',
        addressLine1: 'Plot 12, MIDC',
        addressLine2: 'Station Road',
        district: 'Nashik',
        state: 'Maharashtra',
        pincode: '422001',
        primaryMobile: '9876543210',
        primaryEmail: 'office@sahyadri.in',
      },
    });

    const store = configureStore({
      reducer: { auth: authReducer },
      preloadedState: {
        auth: {
          isAuthenticated: true,
          currentUser: null,
          activeFpcId: 'fpc-1',
          activeRole: 'FpcAdmin',
          activeFpcLogoUrl: 'https://cdn.example.com/logo.png',
          availableMemberships: [],
          isInitialized: true,
          pendingTwoFactor: null,
        },
      },
    });

    const { result } = renderHook(() => useFpcLetterhead(), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current.fpcName).toBe('Sahyadri Agro Producers');
    expect(result.current.initials).toBe('SAP');
    expect(result.current.logoUrl).toBe('https://cdn.example.com/logo.png');
    expect(result.current.addressLines).toEqual([
      'Plot 12, MIDC',
      'Station Road',
      'Nashik, Maharashtra',
      'PIN - 422001',
    ]);
    expect(result.current.contactLine).toBe('9876543210 · office@sahyadri.in');
  });

  it('skips query and falls back cleanly when activeFpcId is absent', () => {
    mockUseGetFpcDetailsQuery.mockReturnValue({ data: undefined });

    const store = configureStore({
      reducer: { auth: authReducer },
      preloadedState: {
        auth: {
          isAuthenticated: true,
          currentUser: null,
          activeFpcId: null,
          activeRole: 'TsfAdmin',
          activeFpcLogoUrl: null,
          availableMemberships: [],
          isInitialized: true,
          pendingTwoFactor: null,
        },
      },
    });

    const { result } = renderHook(() => useFpcLetterhead(), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(mockUseGetFpcDetailsQuery).toHaveBeenCalledWith('', { skip: true });
    expect(result.current.fpcName).toBe('');
    expect(result.current.initials).toBe('');
    expect(result.current.addressLines).toEqual([]);
  });
});
