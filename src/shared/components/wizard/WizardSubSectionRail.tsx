import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { WizardSubSectionDefinition } from '../../forms/wizard/types';

export interface WizardSubSectionRailProps {
  subSections: readonly WizardSubSectionDefinition[];
  activeSubSectionId: string;
  onSelect: (subSectionId: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Numbered left sub-section navigation rail used for structured long-form tabs
 * such as the 9 Baseline & Survey sub-sections. Collapses to horizontal scroll on mobile.
 */
export const WizardSubSectionRail: React.FC<WizardSubSectionRailProps> = ({
  subSections,
  activeSubSectionId,
  onSelect,
  disabled = false,
  className,
}) => {
  return (
    <nav
      aria-label="Form sub-sections"
      data-tour="survey-section-rail"
      className={cn(
        'flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 scrollbar-none',
        className
      )}
    >
      {subSections.map((item) => {
        const isActive = item.id === activeSubSectionId;
        const isCompleted = item.status === 'completed';

        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(item.id)}
            data-tour={`sub-${item.id}`}
            aria-selected={isActive}
            aria-current={isActive ? 'step' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer shrink-0 lg:shrink lg:w-full',
              isActive
                ? 'border-[#0F4C36]/40 bg-emerald-50/70 shadow-2xs'
                : isCompleted
                  ? 'border-emerald-200/70 bg-white hover:bg-emerald-50/30'
                  : 'border-neutral-200/80 bg-white hover:border-neutral-300 hover:bg-neutral-50/70',
              disabled && 'opacity-60 cursor-not-allowed'
            )}
          >
            <span
              className={cn(
                'inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold shrink-0',
                isActive
                  ? 'bg-[#0F4C36] text-white'
                  : isCompleted
                    ? 'bg-emerald-100 text-[#0F4C36]'
                    : 'bg-neutral-100 text-neutral-700'
              )}
            >
              {isCompleted && !isActive ? (
                <CheckCircle2 className="w-4 h-4 text-[#0F4C36]" />
              ) : (
                String(item.number).padStart(2, '0')
              )}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={cn(
                    'text-xs font-semibold truncate',
                    isActive ? 'text-[#0F4C36]' : 'text-primary'
                  )}
                >
                  {item.title}
                </p>
                {item.badgeText && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 text-secondary shrink-0">
                    {item.badgeText}
                  </span>
                )}
              </div>
              {item.subtitle && (
                <p className="text-[11px] text-secondary truncate mt-0.5">
                  {item.subtitle}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </nav>
  );
};
