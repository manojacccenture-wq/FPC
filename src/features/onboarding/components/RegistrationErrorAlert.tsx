import React from 'react';
import { Alert } from '../../../shared/components/Alert';
import type { FormattedRegistrationError } from '../utils/registrationErrors';

export interface RegistrationErrorAlertProps {
  error: FormattedRegistrationError;
  onClose?: () => void;
  className?: string;
}

/**
 * Shared registration error surface built on top of the existing `Alert` component.
 * Displays the user-friendly title and message, with support diagnostics (correlation ID,
 * HTTP status, error code) tucked inside an expandable technical-details disclosure.
 */
export const RegistrationErrorAlert = React.forwardRef<HTMLDivElement, RegistrationErrorAlertProps>(
  ({ error, onClose, className }, ref) => {
    const hasTechnicalDetails = Boolean(
      error.correlationId ||
      (typeof error.status === 'number' && error.status > 0) ||
      error.errorCode
    );

    return (
      <Alert
        ref={ref}
        tone="danger"
        variant="card"
        title={error.title}
        onClose={onClose}
        className={className}
      >
        <p>{error.message}</p>
        {hasTechnicalDetails && (
          <details className="mt-2 text-xs text-danger/90 select-text">
            <summary className="cursor-pointer font-medium hover:underline w-fit">
              Technical details
            </summary>
            <dl className="mt-1.5 space-y-0.5 pl-3 border-l border-danger-border/70 font-mono text-[11px]">
              {error.correlationId && (
                <div>
                  <dt className="inline font-semibold">Correlation ID: </dt>
                  <dd className="inline break-all">{error.correlationId}</dd>
                </div>
              )}
              {typeof error.status === 'number' && (
                <div>
                  <dt className="inline font-semibold">Status: </dt>
                  <dd className="inline">HTTP {error.status}</dd>
                </div>
              )}
              {error.errorCode && (
                <div>
                  <dt className="inline font-semibold">Error Code: </dt>
                  <dd className="inline">{error.errorCode}</dd>
                </div>
              )}
            </dl>
          </details>
        )}
      </Alert>
    );
  }
);

RegistrationErrorAlert.displayName = 'RegistrationErrorAlert';
