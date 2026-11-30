import React from 'react';
import { WizardValidationErrorSummary } from '../../../shared/components/wizard/WizardValidationErrorSummary';
import type { StepValidationError } from '../types';

export interface ValidationErrorSummaryProps {
  errors: StepValidationError[];
  activeError?: StepValidationError | null;
  onSelectError: (error: StepValidationError) => void;
  onDismiss: () => void;
}

/**
 * Displays a scannable summary of every incomplete or invalid registration requirement across
 * all steps after a failed final submission attempt, letting the user jump directly to any issue.
 */
export const ValidationErrorSummary: React.FC<ValidationErrorSummaryProps> = (props) => (
  <WizardValidationErrorSummary {...props} />
);
