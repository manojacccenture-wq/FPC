/**
 * Centralized endpoint header and tenant-scope policy for `baseQueryWithReauth`.
 *
 * New platform-level or invitation endpoints should either:
 * 1. Pass `extraOptions: { skipActiveFpcHeader: true }` in the RTK Query endpoint definition, or
 * 2. Be added to `PLATFORM_OR_INVITATION_ENDPOINTS` below.
 *
 * New multipart upload endpoints should pass `extraOptions: { isFormData: true }`
 * (or pass a `FormData` body, which `baseQueryWithReauth` detects automatically).
 */

export interface EndpointHeaderExtra {
  isFormData?: boolean;
  skipActiveFpcHeader?: boolean;
}

/**
 * Legacy platform-level and invitation endpoint names that must NOT receive `X-Active-Fpc-Id`.
 * Preserved verbatim to maintain exact backward compatibility with existing RTK Query endpoints.
 */
export const PLATFORM_OR_INVITATION_ENDPOINTS: ReadonlySet<string> = new Set([
  'completeInvitation',
  'validateFpcInvitation',
  'createFpcInvitation',
  'getFpcInvitations',
  'getOnboardRecords',
  'getFpcInvitationById',
  'revokeFpcInvitation',
  'uploadDocument',
  'approveFpc',
  'rejectFpc',
  'deleteFpc',
  'getFpcs',
  'getFpcsPaged',
  'getFpcById',
  'getFpcDetails',
  'getFpcDocumentContent',
  'getBusinessCatalog',
  'getCommoditiesPaged',
  'getActivitiesPaged',
  'createCommodity',
  'updateCommodity',
  'createActivity',
  'updateActivity',
]);

/**
 * Legacy multipart upload endpoint names for which `Content-Type` must stay unset
 * so the browser can supply the multipart boundary.
 */
export const MULTIPART_UPLOAD_ENDPOINTS: ReadonlySet<string> = new Set([
  'uploadDocument',
  'uploadFpcDocument',
]);

const PLATFORM_OR_AUTH_URL_SEGMENTS: readonly string[] = [
  '/auth/',
  '/catalog/',
  '/fpcs/invitations',
  '/onboard',
  '/approve',
  '/reject',
];

const DEMO_BYPASS_URL_SEGMENTS: readonly string[] = [
  '/auth/',
  '/user-tours',
  '/email-verification/',
];

export function shouldAttachActiveFpcHeader(
  endpoint: string,
  activeFpcId: string | null | undefined,
  extra?: unknown
): boolean {
  if (!activeFpcId) return false;
  if ((extra as EndpointHeaderExtra | undefined)?.skipActiveFpcHeader) return false;
  return !PLATFORM_OR_INVITATION_ENDPOINTS.has(endpoint);
}

export function isMultipartRequest(endpoint: string, extra?: unknown): boolean {
  return Boolean(
    (extra as EndpointHeaderExtra | undefined)?.isFormData ||
      MULTIPART_UPLOAD_ENDPOINTS.has(endpoint)
  );
}

export function isPlatformOrAuthUrl(url: string): boolean {
  return PLATFORM_OR_AUTH_URL_SEGMENTS.some((segment) => url.includes(segment));
}

export function isDemoBypassUrl(url: string): boolean {
  return DEMO_BYPASS_URL_SEGMENTS.some((segment) => url.includes(segment));
}
