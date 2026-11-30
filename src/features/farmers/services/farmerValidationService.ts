import { createFarmerStepOneStepSchema } from '../schemas/farmerProfile.schema';
import {
  surveySubmitSchema,
  type SurveyFormValues,
} from '../../farmer-surveys/schemas/surveyForm.schema';
import { createEmptySurveyFormValues } from '../../farmer-surveys/services/surveyFormMapper';
import { sectionIdForFieldPath } from '../../farmer-surveys/constants/surveySections';
import type { WizardStepStatus, WizardValidationError } from '../../../shared/forms/wizard/types';
import type { FarmerRegistrationDrafts, FarmerStatusSummary } from '../types/farmerWizard.types';

export interface FarmerValidationContext {
  personId?: string | null;
  primaryBankAccountId?: string | null;
  isApproved?: boolean;
}

export const FARMER_STEP_TITLES: Record<number, string> = {
  1: 'Profile & Contact',
  2: 'Baseline Survey',
  3: 'Review & Submit',
};

const STEP1_SELECTOR_MAP: Record<string, string> = {
  fullName: '#farmer-full-name',
  gender: '#farmer-gender',
  socialCategory: '#farmer-social-category',
  mobileNumber: '#farmer-mobile-number',
  aadhaarNumber: '#farmer-aadhaar-number',
  dateOfBirth: '#farmer-date-of-birth',
  fatherOrSpouseName: '#farmer-father-spouse',
  occupation: '#farmer-occupation',
  accounts: '#farmer-bank-accounts',
  consentAccepted: '#farmer-consent',
};

const EMPTY_STEP_ONE = {
  fullName: '',
  gender: '',
  socialCategory: '',
  mobileNumber: '',
  aadhaarNumber: '',
  dateOfBirth: '',
  fatherOrSpouseName: '',
  occupation: '',
  accounts: [],
  consentAccepted: false,
};

export function validateFarmerStep(
  step: number,
  drafts: FarmerRegistrationDrafts,
  context?: FarmerValidationContext
): WizardValidationError[] {
  const errors: WizardValidationError[] = [];
  const stepTitle = FARMER_STEP_TITLES[step] ?? `Step ${step}`;

  switch (step) {
    case 1: {
      const step1 = {
        ...EMPTY_STEP_ONE,
        ...drafts.step1,
      };
      const schema = createFarmerStepOneStepSchema(!context?.personId);
      const parsed = schema.safeParse(step1);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'fullName';
          errors.push({
            step: 1,
            stepTitle,
            field,
            selector: STEP1_SELECTOR_MAP[String(issue.path[0] ?? '')] || '#farmer-full-name',
            message: issue.message,
          });
        }
      }

      // Ensure at least one account exists: either an already-saved primary account
      // or at least one new row entered in this step. Row-level issues already
      // report the section, so the requirement is only added when they do not.
      const hasSavedAccount = Boolean(context?.primaryBankAccountId);
      const hasNewRows = (step1.accounts?.length ?? 0) > 0;
      const accountsAlreadyInvalid = errors.some((error) => error.field.startsWith('accounts'));
      if (!accountsAlreadyInvalid && !hasSavedAccount && !hasNewRows) {
        errors.push({
          step: 1,
          stepTitle,
          field: 'accounts',
          selector: '#farmer-bank-accounts',
          message: 'Add at least one bank account and select the account payments should use.',
        });
      }
      break;
    }

    case 2: {
      const rawStep2 = drafts.step2 ?? {};
      const step2: SurveyFormValues = {
        ...createEmptySurveyFormValues(),
        ...rawStep2,
        agroforestry: {
          treeSpecies: '',
          ntfpActivities: '',
          ...((rawStep2 as Partial<SurveyFormValues>).agroforestry ?? {}),
        },
        dairy: {
          dairyDetails: '',
          estimatedDailyOutput: '',
          ...((rawStep2 as Partial<SurveyFormValues>).dairy ?? {}),
        },
      };
      const parsed = surveySubmitSchema.safeParse(step2);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.');
          const subSectionId = sectionIdForFieldPath(field);
          errors.push({
            step: 2,
            stepTitle,
            field,
            selector: '#survey-workspace',
            subSectionId,
            message: issue.message,
          });
        }
      }
      break;
    }

    case 3:
      // Review & Submit: when amending an approved farmer, the amendment reason is
      // validated directly at submission. There is nothing else to validate here.
      break;

    default:
      break;
  }

  return errors;
}

export function validateCompleteFarmerRegistration(
  drafts: FarmerRegistrationDrafts,
  context?: FarmerValidationContext
): WizardValidationError[] {
  const allErrors: WizardValidationError[] = [];
  for (let step = 1; step <= 2; step += 1) {
    allErrors.push(...validateFarmerStep(step, drafts, context));
  }
  return allErrors;
}

export function evaluateFarmerStepStatuses(
  drafts: FarmerRegistrationDrafts,
  context?: FarmerValidationContext
): FarmerStatusSummary {
  const stepStatuses: Record<number, WizardStepStatus> = {};
  const errorsByStep: Record<number, WizardValidationError[]> = {};
  const allErrors: WizardValidationError[] = [];
  let completedCount = 0;

  const trackedSteps = 2;
  for (let step = 1; step <= trackedSteps; step += 1) {
    const stepErrors = validateFarmerStep(step, drafts, context);
    errorsByStep[step] = stepErrors;
    allErrors.push(...stepErrors);
    const isValid = stepErrors.length === 0;
    stepStatuses[step] = isValid ? 'completed' : 'incomplete';
    if (isValid) completedCount += 1;
  }

  stepStatuses[3] = completedCount === trackedSteps ? 'completed' : 'incomplete';
  const readinessPercent = Math.round((completedCount / trackedSteps) * 100);

  return {
    stepStatuses,
    errorsByStep,
    allErrors,
    completedCount,
    readinessPercent,
  };
}
