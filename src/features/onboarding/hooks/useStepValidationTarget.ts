import type { FieldValues, UseFormSetError } from 'react-hook-form';
import { useStepValidationTarget as useSharedStepValidationTarget } from '../../../shared/forms/wizard/useStepValidationTarget';
import type { StepValidationError, ValidationTarget } from '../types';

const ONBOARDING_COLLECTION_FIELDS: readonly string[] = ['directors', 'bankAccounts'];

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
  useSharedStepValidationTarget(stepNumber, setError, stepErrors, validationTarget, {
    collectionFields: ONBOARDING_COLLECTION_FIELDS,
  });
}
