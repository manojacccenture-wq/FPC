import { normalizeApiError, type ApiErrorCategory, type NormalizedApiError } from '../../../shared/forms/apiErrors';

export interface FormattedRegistrationError {
  title: string;
  message: string;
  category: ApiErrorCategory;
  status: NormalizedApiError['status'];
  errorCode?: string | null;
  correlationId?: string;
  /** True when the error toast was not already shown by global middleware (4xx/unknown). */
  shouldNotifyToast: boolean;
}

export const CIN_CONFLICT_MESSAGE =
  'The CIN entered is already registered to another FPC. Please verify the CIN or contact the administrator if you believe this is incorrect.';

export const PAN_CONFLICT_MESSAGE =
  'The Company PAN entered is already registered to another FPC. Please verify the PAN or contact the administrator if you believe this is incorrect.';

const CONCURRENCY_CONFLICT_MESSAGE =
  'A newer version of this registration exists on the server. Please refresh the page and try again.';

const SERVER_FALLBACK_MESSAGE =
  'We could not save your registration due to a server error. Please try again or contact support.';

function stripReferenceSuffix(message: string): string {
  return message.replace(/\s*\(Reference:\s*[^)]+\)\s*$/i, '').trim();
}

/**
 * Formats an API error from any FPC registration step or final submission into
 * user-friendly copy with clear conflict messaging and diagnostic metadata,
 * without exposing raw JSON or technical stack traces.
 */
export function formatRegistrationError(
  error: unknown,
  fallbackMessage: string = 'We could not save your registration progress. Please try again.'
): FormattedRegistrationError {
  const normalized = normalizeApiError(error, fallbackMessage);
  const rawDetail = `${normalized.detail ?? ''} ${normalized.message ?? ''}`.toLowerCase();

  // Conflict cases (HTTP 409)
  if (normalized.category === 'conflict' || normalized.status === 409) {
    if (rawDetail.includes('cin') && rawDetail.includes('already registered')) {
      return {
        title: 'Registration Conflict',
        message: CIN_CONFLICT_MESSAGE,
        category: 'conflict',
        status: 409,
        errorCode: normalized.errorCode,
        correlationId: normalized.correlationId,
        shouldNotifyToast: true,
      };
    }

    if (rawDetail.includes('pan') && rawDetail.includes('already registered')) {
      return {
        title: 'Registration Conflict',
        message: PAN_CONFLICT_MESSAGE,
        category: 'conflict',
        status: 409,
        errorCode: normalized.errorCode,
        correlationId: normalized.correlationId,
        shouldNotifyToast: true,
      };
    }

    if (
      rawDetail.includes('concurrent_modification_conflict') ||
      rawDetail.includes('newer draft')
    ) {
      return {
        title: 'Registration Conflict',
        message: CONCURRENCY_CONFLICT_MESSAGE,
        category: 'conflict',
        status: 409,
        errorCode: normalized.errorCode,
        correlationId: normalized.correlationId,
        shouldNotifyToast: true,
      };
    }

    return {
      title: 'Registration Conflict',
      message: normalized.message || 'This registration conflicts with an existing record. Please verify your details and try again.',
      category: 'conflict',
      status: 409,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      shouldNotifyToast: true,
    };
  }

  // Authentication failure (HTTP 401)
  if (normalized.category === 'auth') {
    return {
      title: 'Authentication Required',
      message: 'Your session has expired. Please sign in again to continue your registration.',
      category: 'auth',
      status: 401,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      shouldNotifyToast: true,
    };
  }

  // Permission failure (HTTP 403)
  if (normalized.category === 'forbidden') {
    return {
      title: 'Permission Denied',
      message: normalized.detail?.trim()
        ? normalized.message
        : 'You do not have permission to save or update this FPC registration.',
      category: 'forbidden',
      status: 403,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      shouldNotifyToast: true,
    };
  }

  // Missing resource (HTTP 404)
  if (normalized.category === 'not_found') {
    return {
      title: 'Registration Not Found',
      message: normalized.detail?.trim()
        ? normalized.message
        : 'This FPC registration record could not be found. Please refresh or contact the administrator.',
      category: 'not_found',
      status: 404,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      shouldNotifyToast: true,
    };
  }

  // Validation / business rule (HTTP 400 / 422)
  if (normalized.category === 'validation' || normalized.category === 'business_rule') {
    return {
      title: normalized.category === 'validation' ? 'Validation Failed' : 'Unable to Save Registration',
      message: normalized.message,
      category: normalized.category,
      status: normalized.status,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      shouldNotifyToast: true,
    };
  }

  // Network / timeout (FETCH_ERROR / TIMEOUT_ERROR)
  if (normalized.category === 'network') {
    return {
      title: 'Connection Error',
      message: normalized.message,
      category: 'network',
      status: normalized.status,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      // Global rtkQueryErrorMiddleware already shows a toast for network errors
      shouldNotifyToast: false,
    };
  }

  // Server failure (HTTP 5xx)
  if (normalized.category === 'server') {
    return {
      title: 'Server Error',
      message: stripReferenceSuffix(normalized.message) || SERVER_FALLBACK_MESSAGE,
      category: 'server',
      status: normalized.status,
      errorCode: normalized.errorCode,
      correlationId: normalized.correlationId,
      // Global rtkQueryErrorMiddleware already shows a toast for 5xx errors
      shouldNotifyToast: false,
    };
  }

  return {
    title: 'Unable to Save Registration',
    message: normalized.message || fallbackMessage,
    category: normalized.category,
    status: normalized.status,
    errorCode: normalized.errorCode,
    correlationId: normalized.correlationId,
    shouldNotifyToast: true,
  };
}
