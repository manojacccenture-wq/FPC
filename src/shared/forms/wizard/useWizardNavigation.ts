import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface UseWizardNavigationOptions {
  /** Total number of steps in the wizard. */
  totalSteps: number;
  /** Explicit initial step (defaults to 1 if not parsed from query param). */
  initialStep?: number;
  /** Whether to synchronize the active step with URL search params (e.g. ?step=2). */
  syncQueryParam?: boolean;
  /** Name of the URL search parameter to synchronize (default: 'step'). */
  queryParamKey?: string;
  /** Callback fired whenever the active step changes. */
  onStepChange?: (fromStep: number, toStep: number) => void;
  /** Whether to smoothly scroll to top on step changes (default: true). */
  scrollToTop?: boolean;
}

export interface UseWizardNavigationReturn {
  /** The 1-based active step index. */
  currentStep: number;
  /** Navigate directly to an arbitrary step between 1 and totalSteps. */
  goToStep: (stepNumber: number) => void;
  /** Advance to the next step if not already at the last step. */
  goNext: () => void;
  /** Return to the previous step if not already at the first step. */
  goPrevious: () => void;
  /** Alias for goPrevious. */
  goBack: () => void;
  /** True when currentStep > 1. */
  canGoBack: boolean;
  /** True when currentStep < totalSteps. */
  canGoNext: boolean;
  /** True when currentStep === 1. */
  isFirstStep: boolean;
  /** True when currentStep === totalSteps. */
  isLastStep: boolean;
}

/**
 * Workflow-agnostic navigation hook managing multi-step wizard cursors, boundary guards,
 * and URL query parameter synchronization without coupling to any domain model.
 */
export function useWizardNavigation({
  totalSteps,
  initialStep,
  syncQueryParam = true,
  queryParamKey = 'step',
  onStepChange,
  scrollToTop = true,
}: UseWizardNavigationOptions): UseWizardNavigationReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveInitialStep = (): number => {
    if (syncQueryParam) {
      const paramVal = Number(searchParams.get(queryParamKey));
      if (!Number.isNaN(paramVal) && paramVal >= 1 && paramVal <= totalSteps) {
        return paramVal;
      }
    }
    if (initialStep !== undefined && initialStep >= 1 && initialStep <= totalSteps) {
      return initialStep;
    }
    return 1;
  };

  const [currentStep, setCurrentStep] = useState<number>(resolveInitialStep);

  const goToStep = useCallback(
    (stepNumber: number) => {
      const clamped = Math.max(1, Math.min(totalSteps, Math.floor(stepNumber)));
      if (clamped === currentStep) return;

      const previousStep = currentStep;
      setCurrentStep(clamped);

      if (syncQueryParam) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set(queryParamKey, String(clamped));
          return next;
        });
      }

      if (scrollToTop && typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      onStepChange?.(previousStep, clamped);
    },
    [currentStep, totalSteps, syncQueryParam, queryParamKey, scrollToTop, onStepChange, setSearchParams]
  );

  const goNext = useCallback(() => {
    if (currentStep < totalSteps) {
      goToStep(currentStep + 1);
    }
  }, [currentStep, totalSteps, goToStep]);

  const goPrevious = useCallback(() => {
    if (currentStep > 1) {
      goToStep(currentStep - 1);
    }
  }, [currentStep, goToStep]);

  return {
    currentStep,
    goToStep,
    goNext,
    goPrevious,
    goBack: goPrevious,
    canGoBack: currentStep > 1,
    canGoNext: currentStep < totalSteps,
    isFirstStep: currentStep === 1,
    isLastStep: currentStep === totalSteps,
  };
}
