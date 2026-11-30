export type WizardStepStatus = 'completed' | 'incomplete';

export interface WizardStepDefinition {
  number: number;
  id: string;
  label: string;
  description?: string;
  status?: WizardStepStatus | 'active' | 'pending' | 'upcoming';
}

export interface WizardSubSectionDefinition {
  number: number;
  id: string;
  title: string;
  subtitle?: string;
  status?: WizardStepStatus;
  badgeText?: string;
}

export interface WizardValidationError {
  step: number;
  stepTitle: string;
  field: string;
  message: string;
  selector?: string;
  subSectionId?: string;
}

export interface WizardValidationTarget {
  error: WizardValidationError;
  nonce: number;
}

export interface WizardStepFormHandle<TData = unknown> {
  validateStep?: () => Promise<boolean>;
  getDraftValues?: () => TData;
  getDraftFiles?: () => unknown;
}
