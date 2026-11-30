import { useEffect, useRef } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { scrollToAndHighlightField } from '../../utils/errorNavigation';
import type { WizardValidationError, WizardValidationTarget } from './types';

export interface UseStepValidationTargetOptions {
  /** Field array/collection keys whose root-level error should not be bound directly via setError. */
  collectionFields?: readonly string[];
  /** Optional callback to switch to the offending sub-section (e.g. Baseline 01-09 rail) before scrolling. */
  onSubSectionFocus?: (subSectionId: string) => void;
}

/**
 * Shared hook used by multi-step wizard forms to apply cross-step validation errors
 * onto React Hook Form fields and smoothly scroll/highlight the active target field once mounted.
 */
export function useStepValidationTarget<TFieldValues extends FieldValues>(
  stepNumber: number,
  setError: UseFormSetError<TFieldValues>,
  stepErrors?: WizardValidationError[],
  validationTarget?: WizardValidationTarget | null,
  options?: UseStepValidationTargetOptions
): void {
  const handledNonceRef = useRef<number | null>(null);
  const collectionFields = options?.collectionFields;
  const onSubSectionFocus = options?.onSubSectionFocus;

  useEffect(() => {
    if (!validationTarget || validationTarget.error.step !== stepNumber) {
      return;
    }

    if (handledNonceRef.current === validationTarget.nonce) {
      return;
    }
    handledNonceRef.current = validationTarget.nonce;

    if (validationTarget.error.subSectionId && onSubSectionFocus) {
      onSubSectionFocus(validationTarget.error.subSectionId);
    }

    const ignoredFields = new Set(collectionFields ?? []);
    const toApply = stepErrors && stepErrors.length > 0 ? stepErrors : [validationTarget.error];
    for (const item of toApply) {
      if (item.field && !ignoredFields.has(item.field)) {
        setError(item.field as Path<TFieldValues>, {
          type: 'manual',
          message: item.message,
        });
      }
    }

    const targetSelector = validationTarget.error.selector;
    if (!targetSelector) {
      return;
    }

    const timer = window.setTimeout(() => {
      scrollToAndHighlightField(targetSelector);
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, [stepNumber, setError, stepErrors, validationTarget, collectionFields, onSubSectionFocus]);
}
