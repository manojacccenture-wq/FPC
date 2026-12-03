import { isRejectedWithValue, type Middleware } from '@reduxjs/toolkit';
import { normalizeApiError } from '../../shared/forms/apiErrors';
import { emitGlobalNotification } from '../../shared/notifications/NotificationProvider';

const DEDUPE_WINDOW_MS = 4000;
const recentNotificationTimestamps = new Map<string, number>();

/**
 * Global RTK Query error middleware.
 * Surfaces unexpected server (5xx) and network/timeout errors via deduplicated global
 * notifications, while leaving 401 refresh/logout to `baseQueryWithReauth` and
 * 4xx validation/conflict errors to form/page-level handlers.
 */
export const rtkQueryErrorMiddleware: Middleware = () => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const normalized = normalizeApiError(action.payload);
    if (normalized.category === 'server' || normalized.category === 'network') {
      const dedupeKey = `${normalized.category}:${normalized.message}`;
      const now = Date.now();
      const lastShown = recentNotificationTimestamps.get(dedupeKey) ?? 0;

      if (now - lastShown > DEDUPE_WINDOW_MS) {
        recentNotificationTimestamps.set(dedupeKey, now);
        const title = normalized.category === 'network' ? 'Connection Issue' : 'Server Error';
        emitGlobalNotification(normalized.message, 'danger', title);
      }
    }
  }

  return next(action);
};

export function resetErrorMiddlewareDedupeForTests(): void {
  recentNotificationTimestamps.clear();
}
