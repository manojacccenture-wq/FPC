import type { DirectorDocumentsFileMap } from '../../constants/documentTypes';
import type { LogoDocumentsFileMap, StoredFpcDocument } from '../../components/FpcLogoDocumentsForm';
import type { AddressLocationFileMap } from '../../utils/documentUpload';
import type { StepCompletionStatus, StepValidationError } from '../../types';

export interface RegistrationPendingFiles {
  step4?: DirectorDocumentsFileMap;
  step5?: LogoDocumentsFileMap;
  step6?: AddressLocationFileMap;
}

export interface RegistrationValidationContext {
  pendingFiles?: RegistrationPendingFiles;
  storedDocuments?: StoredFpcDocument[] | null;
}

export interface RegistrationStatusSummary {
  stepStatuses: Record<number, StepCompletionStatus>;
  errorsByStep: Record<number, StepValidationError[]>;
  allErrors: StepValidationError[];
  completedCount: number;
  readinessPercent: number;
}

export const REGISTRATION_STEP_TITLES: Record<number, string> = {
  1: 'Basic Details',
  2: 'Legal & Registration',
  3: 'Financial Information',
  4: 'Board & Directors',
  5: 'Logo & Documents',
  6: 'Address & Location',
  7: 'Business Activities',
  8: 'Final Review',
};
