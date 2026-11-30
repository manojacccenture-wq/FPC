import type { WizardStepDefinition } from '../../../shared/forms/wizard/types';

/**
 * Single source of truth for the 5-step Shareholder Registration wizard.
 */
export const SHAREHOLDER_WIZARD_STEPS: readonly WizardStepDefinition[] = [
  { number: 1, id: 'personal', label: 'PERSONAL DATA' },
  { number: 2, id: 'address', label: 'ADDRESS & GEOGRAPHY' },
  { number: 3, id: 'bank', label: 'BANK DETAILS' },
  { number: 4, id: 'shares-payment', label: 'SHARE CAPITAL & PAYMENT' },
  { number: 5, id: 'review', label: 'REVIEW & SUBMIT' },
];

export const SHAREHOLDER_REVIEW_STEP = 5;
export const SHAREHOLDER_TOTAL_STEPS = 5;
