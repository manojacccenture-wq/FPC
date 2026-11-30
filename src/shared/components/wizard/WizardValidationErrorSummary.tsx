import React from 'react';
import { AlertCircle, ArrowRight, X } from 'lucide-react';
import type { WizardValidationError } from '../../forms/wizard/types';

export interface WizardValidationErrorSummaryProps<
  TError extends WizardValidationError = WizardValidationError,
> {
  errors: TError[];
  activeError?: TError | null;
  onSelectError: (error: TError) => void;
  onDismiss: () => void;
}

/**
 * Displays a scannable summary of every incomplete or invalid requirement across
 * all wizard steps after a failed submission attempt, letting the user jump directly to any field.
 */
export function WizardValidationErrorSummary<
  TError extends WizardValidationError = WizardValidationError,
>({
  errors,
  activeError,
  onSelectError,
  onDismiss,
}: WizardValidationErrorSummaryProps<TError>): React.ReactElement | null {
  if (errors.length === 0) return null;

  const uniqueStepsCount = new Set(errors.map((e) => e.step)).size;

  const groupedByStep = errors.reduce<
    Array<{ step: number; stepTitle: string; items: TError[] }>
  >((groups, err) => {
    let group = groups.find((g) => g.step === err.step);
    if (!group) {
      group = { step: err.step, stepTitle: err.stepTitle, items: [] };
      groups.push(group);
    }
    group.items.push(err);
    return groups;
  }, []);

  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger/30 bg-danger-soft/40 p-4 sm:p-5 shadow-2xs space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-primary">
              Complete {errors.length} required {errors.length === 1 ? 'item' : 'items'} across{' '}
              {uniqueStepsCount} {uniqueStepsCount === 1 ? 'step' : 'steps'} before submitting
            </h4>
            {activeError && (
              <p className="text-xs text-danger font-medium mt-0.5">
                Current issue (Step {activeError.step} • {activeError.stepTitle}): {activeError.message}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss validation summary"
          className="text-neutral-500 hover:text-primary p-1 rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-56 overflow-y-auto pr-1 space-y-2.5 border-t border-danger/15 pt-3">
        {groupedByStep.map((group) => (
          <div key={group.step} className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
              Step {group.step}: {group.stepTitle} ({group.items.length})
            </p>
            <ul className="space-y-1">
              {group.items.map((item, idx) => {
                const isCurrent =
                  activeError?.step === item.step &&
                  activeError?.field === item.field &&
                  activeError?.message === item.message;

                return (
                  <li key={`${item.step}-${item.field}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onSelectError(item)}
                      className={`w-full text-left flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-white border border-danger/40 text-danger font-semibold shadow-2xs'
                          : 'bg-white/70 hover:bg-white border border-transparent hover:border-neutral-200 text-primary'
                      }`}
                    >
                      <span className="truncate">{item.message}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand shrink-0">
                        Go to field <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
