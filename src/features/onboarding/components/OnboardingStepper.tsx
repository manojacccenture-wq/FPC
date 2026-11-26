import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '../../../shared/utils/cn';
import { Button } from '../../../shared/components/Button';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import type { OnboardingWizardStep, StepCompletionStatus } from '../types';

export interface OnboardingStepperProps {
  currentStep?: number;
  completedStepsCount?: number;
  stepStatuses?: Record<number, StepCompletionStatus>;
  className?: string;
  onStepClick?: (stepNumber: number) => void;
  disabled?: boolean;
}

const ONBOARDING_STEPS: OnboardingWizardStep[] = [
  { number: 1, id: 'basic', label: 'BASIC DETAILS', status: 'completed' },
  { number: 2, id: 'legal', label: 'LEGAL & REGISTRATION', status: 'completed' },
  { number: 3, id: 'financial', label: 'FINANCIAL INFORMATION', status: 'completed' },
  { number: 4, id: 'board', label: 'BOARD & DIRECTORS', status: 'completed' },
  { number: 5, id: 'documents', label: 'LOGO & DOCUMENTS', status: 'completed' },
  { number: 6, id: 'address', label: 'ADDRESS & LOCATION', status: 'completed' },
  { number: 7, id: 'business', label: 'BUSINESS ACTIVITIES', status: 'completed' },
  { number: 8, id: 'review', label: 'FINAL REVIEW', status: 'active' },
];

export const OnboardingStepper: React.FC<OnboardingStepperProps> = ({
  currentStep = 1,
  completedStepsCount,
  stepStatuses,
  className,
  onStepClick,
  disabled = false,
}) => {
  const verifiedStepsCount = stepStatuses
    ? [1, 2, 3, 4, 5, 6, 7].filter((stepNum) => stepStatuses[stepNum] === 'completed').length
    : completedStepsCount ?? 0;

  const percentComplete = stepStatuses
    ? Math.min(100, Math.round((verifiedStepsCount / 7) * 100))
    : Math.min(100, Math.round((verifiedStepsCount / ONBOARDING_STEPS.length) * 100));

  const activeStep = ONBOARDING_STEPS[currentStep - 1] || ONBOARDING_STEPS[0];

  return (
    <div
      className={cn(
        "w-full bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-2xs",
        className
      )}
    >
      {/* Top step progress info: clearly separates active step navigation from verified completion */}
      <div className="text-center mb-4">
        <p className="floating-label font-semibold text-secondary">
          STEP {currentStep} OF {ONBOARDING_STEPS.length} • {activeStep.label} •{' '}
          {verifiedStepsCount}/7 SECTIONS COMPLETE ({percentComplete}%)
        </p>
      </div>

      {/* Steps horizontal pills: every step is clickable; current, completed and incomplete are visually distinct */}
      <div className="overflow-x-auto pb-1 scrollbar-none">
        <div className="flex items-center gap-2 min-w-max">
          {ONBOARDING_STEPS.map((step) => {
            const isActive = step.number === currentStep;
            const isCompleted = stepStatuses
              ? stepStatuses[step.number] === 'completed' && !isActive
              : completedStepsCount !== undefined && step.number <= completedStepsCount && !isActive;

            return (
              <div key={step.id} className="flex flex-col items-center">
                <Button
                  type="button"
                  variant={isActive ? "primary" : isCompleted ? "secondary" : "ghost"}
                  size="xs"
                  disabled={disabled}
                  onClick={() => onStepClick?.(step.number)}
                  title={
                    isActive
                      ? `Current step: ${step.label}`
                      : isCompleted
                        ? `${step.label} (Completed)`
                        : `${step.label} (Incomplete — click to inspect or edit)`
                  }
                  className={cn(
                    "rounded-full text-xs font-semibold select-none transition-all px-3.5 py-1.5 h-auto flex items-center gap-1.5 cursor-pointer",
                    isActive
                      ? "shadow-2xs border-0"
                      : isCompleted
                        ? "bg-emerald-50 text-[#0F4C36] border border-emerald-200/80 hover:bg-emerald-100"
                        : "bg-[#F3F5F4] text-neutral-700 border border-neutral-200/70 hover:text-primary hover:bg-neutral-200"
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
