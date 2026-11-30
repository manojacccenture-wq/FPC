import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import type { WizardStepStatus, WizardValidationError } from '../../../shared/forms/wizard/types';

/**
 * Coordinated in-memory draft shape across the three-step Farmer Registration wizard.
 * Step 1 carries the identity/contact fields together with the bank account rows and consent.
 */
export interface FarmerRegistrationDrafts {
  step1: Partial<FarmerStepOneFormValues> | null;
  step2: Partial<SurveyFormValues> | null;
}

/**
 * Summary of verified completion status across the tracked steps (1-2).
 */
export interface FarmerStatusSummary {
  stepStatuses: Record<number, WizardStepStatus>;
  errorsByStep: Record<number, WizardValidationError[]>;
  allErrors: WizardValidationError[];
  completedCount: number;
  readinessPercent: number;
}

export interface FarmerStepFormHandle<T = unknown> {
  getDraftValues: () => T;
}
