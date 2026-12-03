import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAsyncThunk } from '@reduxjs/toolkit';
import {
  applyServerErrors,
  normalizeApiError,
  resolveErrorMessage,
} from './apiErrors';
import {
  rtkQueryErrorMiddleware,
  resetErrorMiddlewareDedupeForTests,
} from '../../app/api/errorMiddleware';
const mockEmitGlobalNotification = vi.fn();
vi.mock('../notifications/NotificationProvider', () => ({
  emitGlobalNotification: (...args: unknown[]) => mockEmitGlobalNotification(...args),
}));

describe('apiErrors centralized error normalization', () => {
  beforeEach(() => {
    resetErrorMiddlewareDedupeForTests();
    vi.clearAllMocks();
  });

  it('handles HTTP 400 with field-level validation errors and multiple messages per field', () => {
    const err = {
      status: 400,
      data: {
        status: 400,
        title: 'Validation Failed',
        detail: 'One or more validation errors occurred.',
        errors: {
          CompanyPan: ['PAN is required.', 'PAN format is invalid.'],
          'AdditionalLicenses[0].LicenseNumber': ['License number is required.'],
        },
      },
    };

    const normalized = normalizeApiError(err);
    expect(normalized.category).toBe('validation');
    expect(normalized.status).toBe(400);

    const setError = vi.fn();
    const applied = applyServerErrors(err, setError);
    expect(applied.fieldErrors).toEqual([
      { field: 'companyPan', message: 'PAN is required. PAN format is invalid.' },
      { field: 'additionalLicenses.0.licenseNumber', message: 'License number is required.' },
    ]);
    expect(setError).toHaveBeenCalledWith(
      'companyPan',
      { type: 'server', message: 'PAN is required. PAN format is invalid.' },
      { shouldFocus: true }
    );
  });

  it('handles HTTP 400 general business-rule validation without field dictionary', () => {
    const err = {
      status: 400,
      data: { status: 400, title: 'Validation Failed', detail: 'Draft cannot be submitted yet.' },
    };
    const normalized = normalizeApiError(err);
    expect(normalized.category).toBe('business_rule');
    expect(normalized.message).toBe('Draft cannot be submitted yet.');
  });

  it('handles HTTP 401 authentication failure', () => {
    const err = { status: 401, data: { status: 401, detail: 'Token expired' } };
    const normalized = normalizeApiError(err);
    expect(normalized.category).toBe('auth');
    expect(normalized.message).toBe('Your session has expired. Please sign in again.');
  });

  it('handles HTTP 403, 404, and 409 responses accurately', () => {
    expect(normalizeApiError({ status: 403, data: { detail: 'Forbidden resource' } })).toMatchObject({
      category: 'forbidden',
      message: 'Forbidden resource',
    });
    expect(normalizeApiError({ status: 404, data: { detail: 'FPC not found' } })).toMatchObject({
      category: 'not_found',
      message: 'FPC not found',
    });
    expect(normalizeApiError({ status: 409, data: { detail: 'Duplicate PAN conflict' } })).toMatchObject({
      category: 'conflict',
      message: 'Duplicate PAN conflict',
    });
  });

  it('handles HTTP 500 with correlationId and network FETCH_ERROR', () => {
    const serverErr = {
      status: 500,
      data: { status: 500, detail: 'Unexpected server error.', correlationId: 'corr-123' },
    };
    expect(normalizeApiError(serverErr)).toMatchObject({
      category: 'server',
      message: 'Unexpected server error. (Reference: corr-123)',
    });

    const netErr = { status: 'FETCH_ERROR', error: 'Failed to fetch' };
    expect(normalizeApiError(netErr)).toMatchObject({
      category: 'network',
      message: 'We could not reach the server. Check your connection and try again.',
    });
  });

  it('handles legacy { message } and malformed/unexpected API responses', () => {
    expect(resolveErrorMessage({ status: 400, data: { message: 'Legacy error message' } })).toBe(
      'Legacy error message'
    );
    expect(resolveErrorMessage({ status: 400, data: null }, 'Fallback')).toBe('Fallback');
  });

  it('deduplicates global notifications for unexpected 500/network errors and ignores 400/401', () => {
    const next = vi.fn();
    const mw = rtkQueryErrorMiddleware({ dispatch: vi.fn(), getState: vi.fn() })(next);
    const thunk = createAsyncThunk('test/call', async () => null);

    const rejected500 = thunk.rejected(
      new Error('Rejected'),
      'req-1',
      undefined,
      { status: 500, data: { detail: 'Server down', correlationId: 'c1' } }
    );
    const rejected400 = thunk.rejected(
      new Error('Rejected'),
      'req-2',
      undefined,
      { status: 400, data: { detail: 'Bad input' } }
    );
    const rejected401 = thunk.rejected(
      new Error('Rejected'),
      'req-3',
      undefined,
      { status: 401, data: { detail: 'Unauthorized' } }
    );

    mw(rejected400);
    mw(rejected401);
    expect(mockEmitGlobalNotification).not.toHaveBeenCalled();

    mw(rejected500);
    mw(rejected500); // Duplicate within 4s window should be suppressed
    expect(mockEmitGlobalNotification).toHaveBeenCalledTimes(1);
    expect(mockEmitGlobalNotification).toHaveBeenCalledWith(
      'Server down (Reference: c1)',
      'danger',
      'Server Error'
    );
  });
});
