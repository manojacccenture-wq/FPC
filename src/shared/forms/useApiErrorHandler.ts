import { useCallback } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import {
  applyServerErrors,
  normalizeApiError,
  resolveErrorMessage,
  type NormalizedApiError,
} from './apiErrors';
import { emitGlobalNotification } from '../notifications/NotificationProvider';

export interface UseApiErrorHandlerOptions<TFieldValues extends FieldValues> {
  setError?: UseFormSetError<TFieldValues>;
  knownFields?: readonly Path<TFieldValues>[];
  fallbackMessage?: string;
  /** When true, emits a global toast for non-field errors (excluding 5xx/network already handled by middleware). */
  notifyOnError?: boolean;
}

export function useApiErrorHandler<TFieldValues extends FieldValues = FieldValues>(
  options: UseApiErrorHandlerOptions<TFieldValues> = {}
) {
  const { setError, knownFields, fallbackMessage, notifyOnError = false } = options;

  const handleApiError = useCallback(
    (error: unknown, overrideFallback?: string): NormalizedApiError => {
      const normalized = normalizeApiError(error, overrideFallback ?? fallbackMessage);

      if (setError) {
        const applied = applyServerErrors(error, setError, {
          knownFields,
          fallbackMessage: overrideFallback ?? fallbackMessage,
        });
        if (
          notifyOnError &&
          applied.fieldErrors.length === 0 &&
          normalized.category !== 'server' &&
          normalized.category !== 'network' &&
          normalized.category !== 'auth'
        ) {
          emitGlobalNotification(normalized.message, 'danger', normalized.title);
        }
        return normalized;
      }

      if (
        notifyOnError &&
        normalized.category !== 'server' &&
        normalized.category !== 'network' &&
        normalized.category !== 'auth'
      ) {
        emitGlobalNotification(normalized.message, 'danger', normalized.title);
      }

      return normalized;
    },
    [setError, knownFields, fallbackMessage, notifyOnError]
  );

  return {
    handleApiError,
    resolveErrorMessage,
    normalizeApiError,
  };
}
