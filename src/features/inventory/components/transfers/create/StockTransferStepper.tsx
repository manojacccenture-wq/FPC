import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../../../../shared/utils/cn';

const STOCK_TRANSFER_STEPS = [
  { number: 1, label: 'Information' },
  { number: 2, label: 'Select items' },
  { number: 3, label: 'Validate stock' },
  { number: 4, label: 'Review' },
] as const;

interface StockTransferStepperProps {
  currentStep: number;
}

export const StockTransferStepper: React.FC<StockTransferStepperProps> = ({ currentStep }) => (
  <nav
    className="rounded-2xl border border-default bg-surface px-4 py-3.5"
    aria-label="Create stock transfer steps"
  >
    <ol className="flex items-center gap-2 overflow-x-auto">
      {STOCK_TRANSFER_STEPS.map((step) => {
        const isActive = step.number === currentStep;
        const isComplete = step.number < currentStep;
        return (
          <li
            key={step.number}
            className={cn(
              'inline-flex flex-1 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold',
              isActive
                ? 'border-forest-600 bg-forest-700 text-white'
                : isComplete
                  ? 'border-forest-200 bg-forest-100 text-forest-800'
                  : 'border-default bg-surface-muted text-secondary'
            )}
            aria-current={isActive ? 'step' : undefined}
          >
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-md text-[10px] font-bold',
                isActive ? 'bg-white/20 text-white' : 'bg-white/75 text-forest-800'
              )}
            >
              {isComplete ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : (
                String(step.number).padStart(2, '0')
              )}
            </span>
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  </nav>
);
