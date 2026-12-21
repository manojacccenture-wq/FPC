import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * RFC 7807 payload returned by the FPC API for every handled failure
 * (`Fpc.Api/Middleware/GlobalExceptionMiddleware.cs`).
 *
 * Note: the backend writes dictionary keys verbatim, so `errors` is keyed with
 * PascalCase property names (e.g. `CompanyName`) even though the envelope itself
 * is camelCase. Mapping into React Hook Form therefore has to be case-insensitive.
 */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  correlationId?: string;
  errorCode?: string | null;
  errors?: Record<string, string[]> | null;
  timestampUtc?: string;
}

type ServerStatus = number | 'FETCH_ERROR' | 'PARSING_ERROR' | 'TIMEOUT_ERROR' | 'CUSTOM_ERROR';

interface ExtractedError {
  problem: ProblemDetails | null;
  status: ServerStatus | null;
  /** Message carried by a plain thrown `Error`, when the rejection is not an API response. */
  thrownMessage: string | null;
}

const NETWORK_MESSAGE = 'We could not reach the server. Check your connection and try again.';
const SESSION_MESSAGE = 'Your session has expired. Please sign in again.';
const FORBIDDEN_MESSAGE = 'You do not have permission to perform this action.';
const RATE_LIMIT_MESSAGE = 'Too many attempts. Please wait a moment and try again.';
const SERVER_ERROR_MESSAGE = 'An unexpected server error occurred. Please try again or contact support.';
const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

function isUnsafeTechnicalDetail(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  // Detect .NET/JS stack traces or raw JSON payloads so they are never shown to users.
  if (
    /\n\s*at\s+\S+/.test(trimmed) ||
    /^(System|Microsoft|Npgsql)\.\w+Exception\b/.test(trimmed) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    return true;
  }
  return false;
}

export type ApiErrorCategory =
  | 'validation'
  | 'business_rule'
  | 'auth'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'network'
  | 'server'
  | 'unknown';

export interface NormalizedApiError {
  category: ApiErrorCategory;
  status: ServerStatus | null;
  message: string;
  title?: string;
  detail?: string;
  errorCode?: string | null;
  correlationId?: string;
  fieldErrors: Record<string, string[]>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function toStringArray(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  return [];
}

/** Normalizes an RTK Query rejection (or thrown value) into a problem-details shape. */
export function extractProblemDetails(error: unknown): ExtractedError {
  if (isRecord(error) && 'status' in error) {
    const status = error.status as ServerStatus;
    const data = error.data;

    if (isRecord(data)) {
      const detail =
        typeof data.detail === 'string' && data.detail.trim().length > 0
          ? data.detail
          : typeof data.message === 'string' && data.message.trim().length > 0
            ? data.message
            : undefined;

      const problem: ProblemDetails = {
        type: typeof data.type === 'string' ? data.type : undefined,
        title: typeof data.title === 'string' ? data.title : undefined,
        status:
          typeof data.status === 'number'
            ? data.status
            : typeof status === 'number'
              ? status
              : undefined,
        detail,
        instance: typeof data.instance === 'string' ? data.instance : undefined,
        correlationId: typeof data.correlationId === 'string' ? data.correlationId : undefined,
        errorCode: typeof data.errorCode === 'string' ? data.errorCode : null,
        timestampUtc: typeof data.timestampUtc === 'string' ? data.timestampUtc : undefined,
        errors: null,
      };

      if (isRecord(data.errors)) {
        const fieldErrors: Record<string, string[]> = {};
        for (const [name, value] of Object.entries(data.errors)) {
          const messages = toStringArray(value);
          if (messages.length > 0) fieldErrors[name] = messages;
        }
        problem.errors = fieldErrors;
      }

      return { problem, status, thrownMessage: null };
    }

    // Network/timeout failures carry a string in `data.error`.
    return {
      problem: null,
      status,
      thrownMessage: typeof data === 'string' && data.length > 0 ? data : null,
    };
  }

  if (error instanceof Error) {
    return { problem: null, status: null, thrownMessage: error.message || null };
  }

  if (typeof error === 'string') {
    return { problem: null, status: null, thrownMessage: error || null };
  }

  return { problem: null, status: null, thrownMessage: null };
}

/**
 * Converts a backend field key into the camelCase path React Hook Form uses.
 * `CompanyName` → `companyName`, `Directors[0].FullName` → `directors.0.fullName`.
 */
export function normalizeFieldName(rawName: string): string {
  return rawName
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter((segment) => segment.length > 0)
    .map((segment) => (/^\d+$/.test(segment) ? segment : segment.charAt(0).toLowerCase() + segment.slice(1)))
    .join('.');
}



/** Human-readable, safe message for any rejection. Never includes request payloads or stack traces. */
export function resolveErrorMessage(error: unknown, fallback: string = GENERIC_MESSAGE): string {
  const { problem, status, thrownMessage } = extractProblemDetails(error);

  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return NETWORK_MESSAGE;
  if (status === 401) return SESSION_MESSAGE;
  if (status === 429) return RATE_LIMIT_MESSAGE;

  const rawDetail = problem?.detail?.trim();
  const detail = rawDetail && !isUnsafeTechnicalDetail(rawDetail) ? rawDetail : undefined;
  const title = problem?.title?.trim();

  if (typeof status === 'number' && status >= 500) {
    const base = detail && detail.length > 0 ? detail : rawDetail ? SERVER_ERROR_MESSAGE : GENERIC_MESSAGE;
    return problem?.correlationId ? `${base} (Reference: ${problem.correlationId})` : base;
  }

  if (status === 403 && !detail) return FORBIDDEN_MESSAGE;

  const safeThrown = thrownMessage && !isUnsafeTechnicalDetail(thrownMessage) ? thrownMessage : null;
  return detail || title || safeThrown || fallback;
}

/** Classifies and normalizes any API or runtime error into a consistent structure. */
export function normalizeApiError(error: unknown, fallback: string = GENERIC_MESSAGE): NormalizedApiError {
  const { problem, status } = extractProblemDetails(error);
  const effectiveStatus: ServerStatus | null = problem?.status ?? status;
  const fieldErrors = problem?.errors ?? {};
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  let category: ApiErrorCategory = 'unknown';
  if (effectiveStatus === 'FETCH_ERROR' || effectiveStatus === 'TIMEOUT_ERROR') {
    category = 'network';
  } else if (effectiveStatus === 401) {
    category = 'auth';
  } else if (effectiveStatus === 403) {
    category = 'forbidden';
  } else if (effectiveStatus === 404) {
    category = 'not_found';
  } else if (effectiveStatus === 409) {
    category = 'conflict';
  } else if (effectiveStatus === 422) {
    category = 'business_rule';
  } else if (effectiveStatus === 400) {
    category = hasFieldErrors ? 'validation' : 'business_rule';
  } else if (typeof effectiveStatus === 'number' && effectiveStatus >= 500) {
    category = 'server';
  }

  return {
    category,
    status: effectiveStatus,
    message: resolveErrorMessage(error, fallback),
    title: problem?.title,
    detail: problem?.detail,
    errorCode: problem?.errorCode,
    correlationId: problem?.correlationId,
    fieldErrors,
  };
}

export interface ApplyServerErrorsOptions<TFieldValues extends FieldValues> {
  /**
   * Fields the form actually renders. Backend keys that do not resolve to one of
   * these are promoted to a form-level message instead of being silently dropped.
   */
  knownFields?: readonly Path<TFieldValues>[];
  fallbackMessage?: string;
}

export interface AppliedServerErrors {
  fieldErrors: Array<{ field: string; message: string }>;
  message: string | null;
}

/**
 * Maps backend validation failures into React Hook Form.
 *
 * Field errors are registered with `setError(..., { type: 'server' })` so they
 * render through the exact same `FormField` path as Zod errors. Anything that
 * cannot be attributed to a rendered field is returned and set on `root.server`,
 * which `FormServerError` displays. No `useState` is required for API messages.
 */
export function applyServerErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  options: ApplyServerErrorsOptions<TFieldValues> = {}
): AppliedServerErrors {
  const { knownFields = [], fallbackMessage } = options;
  const { problem } = extractProblemDetails(error);

  const fieldErrors: Array<{ field: string; message: string }> = [];
  const unmatched: string[] = [];

  if (problem?.errors) {
    const canonicalFields = new Map<string, Path<TFieldValues>>();
    for (const field of knownFields) {
      canonicalFields.set(String(field).toLowerCase(), field);
    }

    for (const [rawName, messages] of Object.entries(problem.errors)) {
      const message = messages.filter(Boolean).join(' ');
      if (!message) continue;

      const normalized = normalizeFieldName(rawName);

      if (knownFields.length > 0) {
        const canonical = canonicalFields.get(normalized.toLowerCase());
        if (!canonical) {
          unmatched.push(message);
          continue;
        }
        fieldErrors.push({ field: String(canonical), message });
        continue;
      }

      fieldErrors.push({ field: normalized, message });
    }

    fieldErrors.forEach((entry, index) => {
      setError(entry.field as Path<TFieldValues>, { type: 'server', message: entry.message }, {
        shouldFocus: index === 0,
      });
    });
  }

  let message: string | null = null;
  if (unmatched.length > 0) {
    message = unmatched[0];
  } else if (fieldErrors.length === 0) {
    message = resolveErrorMessage(error, fallbackMessage);
  }

  if (message) {
    setError('root.server', { type: 'server', message }, { shouldFocus: false });
  }

  return { fieldErrors, message };
}
