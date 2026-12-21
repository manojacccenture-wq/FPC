import { describe, expect, it } from 'vitest';
import { formatRegistrationError } from './registrationErrors';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';

describe('formatRegistrationError', () => {
  it('formats CIN 409 conflict with required friendly title, message, and correlationId', () => {
    const formatted = formatRegistrationError({
      status: 409,
      data: {
        title: 'Conflict',
        status: 409,
        detail: 'CIN is already registered to another FPC.',
        instance: '/api/v1/fpcs/01a296ef-5c2b-7634-93ea-6f1953934851/draft',
        correlationId: '01a29804201e74d091d28f5fa38d32dd',
        errorCode: 'CONFLICT_ERROR',
      },
    });

    expect(formatted).toMatchObject({
      title: 'Registration Conflict',
      message:
        'The CIN entered is already registered to another FPC. Please verify the CIN or contact the administrator if you believe this is incorrect.',
      category: 'conflict',
      status: 409,
      errorCode: 'CONFLICT_ERROR',
      correlationId: '01a29804201e74d091d28f5fa38d32dd',
      shouldNotifyToast: true,
    });
  });

  it('sanitizes backend stack traces and raw JSON from 500 responses', () => {
    const stackTrace = 'System.InvalidOperationException: Boom\n   at Fpc.Api.Controllers.FpcsController.SaveDraft()';
    const formatted = formatRegistrationError({
      status: 500,
      data: {
        title: 'Internal Server Error',
        status: 500,
        detail: stackTrace,
        correlationId: 'corr-500-abc',
        errorCode: 'INTERNAL_SERVER_ERROR',
      },
    });

    expect(formatted.title).toBe('Server Error');
    expect(formatted.message).not.toContain('InvalidOperationException');
    expect(formatted.message).not.toContain('at Fpc.Api');
    expect(formatted.correlationId).toBe('corr-500-abc');
    expect(formatted.shouldNotifyToast).toBe(false);

    const resolved = resolveErrorMessage({
      status: 500,
      data: { detail: '{"raw":"json"}', correlationId: 'corr-json' },
    });
    expect(resolved).not.toContain('"raw"');
    expect(resolved).toContain('corr-json');
  });

  it('formats 401, 403, and network errors appropriately', () => {
    expect(formatRegistrationError({ status: 401, data: { status: 401 } })).toMatchObject({
      title: 'Authentication Required',
      status: 401,
      shouldNotifyToast: true,
    });
    expect(formatRegistrationError({ status: 403, data: { status: 403 } })).toMatchObject({
      title: 'Permission Denied',
      status: 403,
      shouldNotifyToast: true,
    });
    expect(formatRegistrationError({ status: 'FETCH_ERROR', error: 'Failed to fetch' })).toMatchObject({
      title: 'Connection Error',
      shouldNotifyToast: false,
    });
  });
});
