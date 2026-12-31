import React from 'react';
import { Button } from '../../../../shared/components/Button';
import { NetworkStatusBadge } from '../../../../shared/components/NetworkStatusBadge';
import { ValidationModeToggle } from '../../../../shared/components/ValidationModeToggle';

export interface RegistrationHeaderBarProps {
  onBackToLogin: () => void;
  showValidationToggle?: boolean;
  className?: string;
}

/**
 * Shared header bar rendered across invitation onboarding states.
 */
export const RegistrationHeaderBar: React.FC<RegistrationHeaderBarProps> = ({
  onBackToLogin,
  showValidationToggle = false,
  className = '',
}) => (
  <header className={`flex items-center justify-between ${className}`.trim()}>
    <Button
      type="button"
      variant="outline"
      onClick={onBackToLogin}
      className="rounded-full bg-white text-secondary text-xs px-4 py-1.5 border-neutral-200 shadow-2xs hover:bg-neutral-50"
    >
      Back to Login
    </Button>
    <div className="flex items-center gap-3">
      {showValidationToggle && <ValidationModeToggle />}
      <NetworkStatusBadge />
      <Button
        type="button"
        variant="secondary"
        className="rounded-full bg-brand-soft text-brand text-xs px-4 py-1.5 border-none font-medium"
      >
        English
      </Button>
    </div>
  </header>
);
