import { useCallback, useState } from 'react';
import type { WizardValidationError, WizardValidationTarget } from './types';

export interface UseWizardValidationReturn<
  TError extends WizardValidationError = WizardValidationError,
> {
  /** The current array of cross-step validation errors. */
  errors: TError[];
  /** Sets the list of validation errors. */
  setErrors: (errors: TError[]) => void;
  /** Clears all validation errors and active targets. */
  clearErrors: () => void;
  /** The active target error being focused/scrolled to. */
  activeTarget: WizardValidationTarget | null;
  /** Explicitly sets or clears the active validation target. */
  setActiveTarget: (target: WizardValidationTarget | null) => void;
  /** Clears only the active validation target. */
  clearActiveTarget: () => void;
  /** Navigates to a specific validation error's step and dispatches the target nonce for scrolling. */
  navigateToError: (error: TError, onNavigate: (stepNumber: number) => void) => void;
  /** Navigates to the first validation error in the current list, returning false if no errors exist. */
  navigateToFirstError: (onNavigate: (stepNumber: number) => void) => boolean;
}

/**
 * Workflow-agnostic validation coordination hook managing cross-step validation errors,
 * target dispatching, and automated navigation to invalid fields.
 */
export function useWizardValidation<
  TError extends WizardValidationError = WizardValidationError,
>(initialErrors: TError[] = []): UseWizardValidationReturn<TError> {
  const [errors, setErrorsState] = useState<TError[]>(initialErrors);
  const [activeTarget, setActiveTarget] = useState<WizardValidationTarget | null>(null);

  const setErrors = useCallback((newErrors: TError[]) => {
    setErrorsState(newErrors);
  }, []);

  const clearErrors = useCallback(() => {
    setErrorsState([]);
    setActiveTarget(null);
  }, []);

  const navigateToError = useCallback(
    (error: TError, onNavigate: (stepNumber: number) => void) => {
      setActiveTarget({
        nonce: Date.now() + Math.random(),
        error,
      });
      onNavigate(error.step);
    },
    []
  );

  const navigateToFirstError = useCallback(
    (onNavigate: (stepNumber: number) => void): boolean => {
      if (errors.length === 0) return false;
      navigateToError(errors[0], onNavigate);
      return true;
    },
    [errors, navigateToError]
  );

  const clearActiveTarget = useCallback(() => {
    setActiveTarget(null);
  }, []);

  return {
    errors,
    setErrors,
    clearErrors,
    activeTarget,
    setActiveTarget,
    clearActiveTarget,
    navigateToError,
    navigateToFirstError,
  };
}
