import { useEffect, useRef } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { StepValidationError, ValidationTarget } from '../types';
import { scrollToAndHighlightField } from '../../../shared/utils/errorNavigation';

/**
 * Shared hook used by onboarding step forms to apply cross-step final-submission errors
 * onto React Hook Form fields and smoothly scroll/highlight the active target field once mounted.
 */
export function useStepValidationTarget<TFieldValues extends FieldValues>(
  stepNumber: number,
  setError: UseFormSetError<TFieldValues>,
  stepErrors?: StepValidationError[],
  validationTarget?: ValidationTarget | null
): void {
  const handledNonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!validationTarget || validationTarget.error.step !== stepNumber) {
      return;
    }

    if (handledNonceRef.current === validationTarget.nonce) {
      return;
    }
    handledNonceRef.current = validationTarget.nonce;

    const toApply = stepErrors && stepErrors.length > 0 ? stepErrors : [validationTarget.error];
    for (const item of toApply) {
      if (item.field && item.field !== 'directors' && item.field !== 'bankAccounts') {
        setError(item.field as Path<TFieldValues>, {
          type: 'manual',
          message: item.message,
        });
      }
    }

    const timer = window.setTimeout(() => {
      scrollToAndHighlightField(validationTarget.error.selector);
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, [stepNumber, setError, stepErrors, validationTarget]);
}
