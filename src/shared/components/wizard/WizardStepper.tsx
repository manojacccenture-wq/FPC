import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';
import { ProgressBar } from '../ProgressBar';
import type { WizardStepDefinition, WizardStepStatus } from '../../forms/wizard/types';

export interface WizardStepperProps {
  steps: readonly WizardStepDefinition[];
  currentStep?: number;
  completedStepsCount?: number;
  stepStatuses?: Record<number, WizardStepStatus>;
  /** Number of steps counted toward section completion (e.g. 7 in onboarding where step 8 is review). */
  trackedStepCount?: number;
  className?: string;
  onStepClick?: (stepNumber: number) => void;
  disabled?: boolean;
  /** Alignment of step pills: 'auto' (balanced when <=5, spread when >5), 'balanced', or 'spread'. */
  alignment?: 'auto' | 'balanced' | 'spread';
}

/**
 * Shared horizontal wizard stepper bar with clickable step pills, active zero-padded
 * step badges, completion checkmarks, and a verified-progress bar underneath.
 */
export const WizardStepper: React.FC<WizardStepperProps> = ({
  steps,
  currentStep = 1,
  completedStepsCount,
  stepStatuses,
  trackedStepCount,
  className,
  onStepClick,
  disabled = false,
  alignment = 'auto',
}) => {
  const totalTracked = trackedStepCount ?? steps.length;
  const verifiedStepsCount = stepStatuses
    ? steps
        .slice(0, totalTracked)
        .filter((step) => stepStatuses[step.number] === 'completed').length
    : completedStepsCount ?? 0;

  const percentComplete = stepStatuses
    ? totalTracked > 0
      ? Math.min(100, Math.round((verifiedStepsCount / totalTracked) * 100))
      : 0
    : steps.length > 0
      ? Math.min(100, Math.round((verifiedStepsCount / steps.length) * 100))
      : 0;

  const activeStep = steps.find((step) => step.number === currentStep) ?? steps[0];

  const isBalanced =
    alignment === 'balanced' || (alignment !== 'spread' && steps.length <= 5);

  return (
    <div
      className={cn(
        'w-full bg-white rounded-sm border border-neutral-200/80 p-5 shadow-2xs',
        className
      )}
    >
      {/* Top step progress info: clearly separates active step navigation from verified completion */}
      <div className="text-center mb-4">
        <p className="floating-label font-semibold text-secondary">
          STEP {currentStep} OF {steps.length} • {activeStep?.label ?? ''} •{' '}
          {verifiedStepsCount}/{totalTracked} SECTIONS COMPLETE ({percentComplete}%)
        </p>
      </div>

      {/* Steps horizontal pills: every step is clickable; current, completed and incomplete are visually distinct */}
      <div className="w-full overflow-x-auto pb-1 scrollbar-none">
        <div
          className={cn(
            'flex items-center gap-2.5',
            isBalanced
              ? 'justify-center flex-wrap min-w-full'
              : 'justify-between w-max min-w-full'
          )}
        >
          {steps.map((step) => {
            const isActive = step.number === currentStep;
            const isCompleted = stepStatuses
              ? stepStatuses[step.number] === 'completed' && !isActive
              : completedStepsCount !== undefined && step.number <= completedStepsCount && !isActive;

            return (
              <div key={step.id} className="flex shrink-0 flex-col items-center">
                <Button
                  type="button"
                  variant={isActive ? 'primary' : isCompleted ? 'secondary' : 'ghost'}
                  size="xs"
                  disabled={disabled}
                  data-tour={`wizard-step-${step.number}`}
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => onStepClick?.(step.number)}
                  title={
                    isActive
                      ? `Current step: ${step.label}`
                      : isCompleted
                        ? `${step.label} (Completed)`
                        : `${step.label} (Incomplete — click to inspect or edit)`
                  }
                  className={cn(
                    'rounded-full text-xs font-semibold select-none transition-all px-3.5 py-1.5 h-auto flex items-center gap-1.5 cursor-pointer',
                    isActive
                      ? 'shadow-2xs border-0'
                      : isCompleted
                        ? 'bg-emerald-50 text-[#0F4C36] border border-emerald-200/80 hover:bg-emerald-100'
                        : 'bg-[#F3F5F4] text-neutral-700 border border-neutral-200/70 hover:text-primary hover:bg-neutral-200'
                  )}
                >
                  {isActive && (
                    <span className="px-1.5 py-0.5 rounded floating-label font-bold bg-white/20 text-white leading-none">
                      {String(step.number).padStart(2, '0')}
                    </span>
                  )}
                  {!isActive && isCompleted && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F4C36] shrink-0" />
                  )}
                  <span>{step.label}</span>
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Progress bar reflects verified completion rather than cursor position */}
      <ProgressBar percent={percentComplete} size="xs" className="mt-3" />
    </div>
  );
};
