import React from 'react';
import { ArrowLeft, Building2, Save } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';
import { NetworkStatusBadge } from '../NetworkStatusBadge';

export interface WizardHeaderBarProps {
  variant?: 'standard' | 'action-card';
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  showNetworkStatus?: boolean;
  actions?: React.ReactNode;
  className?: string;
  // Action card props (when variant="action-card")
  backLabel?: string;
  onBack?: () => void;
  entityName?: string;
  entityIcon?: React.ReactNode;
  onSaveAndExit?: () => void;
  isSavingAndExit?: boolean;
  saveAndExitLabel?: string;
  rightSlot?: React.ReactNode;
}

/**
 * Consistent wizard page title bar supporting either a top category/title heading
 * or an interactive navigation card with back link, entity badge, and save & exit controls.
 */
export const WizardHeaderBar: React.FC<WizardHeaderBarProps> = ({
  variant = 'standard',
  eyebrow,
  title,
  subtitle,
  showNetworkStatus = true,
  actions,
  className,
  backLabel = 'Back',
  onBack,
  entityName,
  entityIcon,
  onSaveAndExit,
  isSavingAndExit = false,
  saveAndExitLabel = 'Save & Exit',
  rightSlot,
}) => {
  if (variant === 'action-card') {
    return (
      <div
        className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#E1E8E6] shadow-sm',
          className
        )}
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="text-[#5b6b63] hover:text-[#0E1B16] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              {backLabel}
            </Button>
          )}
          {onBack && entityName && <div className="h-4 w-px bg-[#E1E8E6]" />}
          {entityName && (
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0E1B16]">
              {entityIcon ?? <Building2 className="w-4 h-4 text-[#0F4C36]" />}
              <span>{entityName}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {rightSlot}
          {onSaveAndExit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSaveAndExit}
              disabled={isSavingAndExit}
              className="flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingAndExit ? 'Saving Draft...' : saveAndExitLabel}</span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pt-1',
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="floating-label font-bold text-brand uppercase tracking-wide">
            {eyebrow}
          </p>
        )}
        {title && <h1 className="page-heading text-primary mt-1">{title}</h1>}
        {subtitle && <p className="text-secondary mt-1">{subtitle}</p>}
      </div>

      {(showNetworkStatus || actions) && (
        <div className="flex items-center gap-2.5 shrink-0">
          {showNetworkStatus && <NetworkStatusBadge size="sm" />}
          {actions}
        </div>
      )}
    </div>
  );
};
