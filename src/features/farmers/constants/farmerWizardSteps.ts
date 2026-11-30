import type { WizardStepDefinition } from '../../../shared/forms/wizard/types';

/**
 * The single source of truth for the Farmer registration steps.
 *
 * Shared by the wizard and the submission acknowledgement screen so the
 * "completed steps" list there always uses the real wizard step names.
 *
 * Bank & KYC is not its own step: those fields live inside Profile & Contact.
 */
export const FARMER_WIZARD_STEPS: readonly WizardStepDefinition[] = [
  { number: 1, id: 'profile', label: 'PROFILE & CONTACT' },
  { number: 2, id: 'survey', label: 'BASELINE SURVEY' },
  { number: 3, id: 'review-submit', label: 'REVIEW & SUBMIT' },
];

export const FARMER_REVIEW_STEP = 3;
export const FARMER_TRACKED_STEP_COUNT = 2;
