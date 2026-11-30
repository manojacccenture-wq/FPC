import React from 'react';
import { cn } from '../../utils/cn';
import { Badge } from '../Badge';

export interface WizardSectionCardProps {
  stepNumber?: number;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeVariant?: 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  statusSlot?: React.ReactNode;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  footerSlot?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Standardized card shell for wizard steps and sub-sections with header metadata,
 * locked-scope or workflow badges, auto-save status line, and generous form spacing.
 * When `stepNumber` is provided, renders the canonical zero-padded step badge header
 * matching the approved statutory registration design.
 */
export const WizardSectionCard: React.FC<WizardSectionCardProps> = ({
  stepNumber,
  title,
  subtitle,
  badgeText,
  badgeVariant = 'success',
  statusSlot,
  headerAction,
  children,
  footerSlot,
  className,
  bodyClassName,
}) => {
  return (
    <section
      className={cn(
        'rounded-2xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-2xs space-y-6',
        className
      )}
    >
      {stepNumber !== undefined ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 mb-6">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
              {String(stepNumber).padStart(2, '0')}
            </div>
            <div>
              <h3 className="text-primary font-bold text-lg">{title}</h3>
              {subtitle && (
                <p className="text-secondary text-sm mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          {(statusSlot || headerAction || badgeText) && (
            <div className="flex items-center gap-2.5 shrink-0">
              {badgeText && <Badge variant={badgeVariant} size="sm">{badgeText}</Badge>}
              {statusSlot}
              {headerAction}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-neutral-100 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="section-heading text-primary">{title}</h2>
              {badgeText && (
                <Badge variant={badgeVariant} size="sm">
                  {badgeText}
                </Badge>
              )}
            </div>
            {subtitle && <p className="text-xs sm:text-sm text-secondary">{subtitle}</p>}
            {statusSlot && <div className="pt-0.5">{statusSlot}</div>}
          </div>

          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}

      <div className={bodyClassName}>{children}</div>

      {footerSlot && <div className="pt-2">{footerSlot}</div>}
    </section>
  );
};
