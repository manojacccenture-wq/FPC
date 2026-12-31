import { basicDetailsSchema } from '../schemas/basicDetails.schema';
import {
  legalRegistrationSchema,
  normalizeStep2Draft,
} from '../schemas/legalRegistration.schema';
import { financialInformationSchema } from '../schemas/financialInformation.schema';
import { addressLocationSchema } from '../schemas/addressLocation.schema';
import { businessActivitiesSchema } from '../schemas/businessActivities.schema';
import {
  withLegacyHeadcounts,
  type RegistrationStepDrafts,
} from '../utils/fpcFormMapper';
import type { StepCompletionStatus, StepValidationError } from '../types';
import {
  REGISTRATION_STEP_TITLES,
  type RegistrationPendingFiles,
  type RegistrationStatusSummary,
  type RegistrationValidationContext,
} from './validation/validation.types';
import { collectZodStepIssues } from './validation/stepSelectorMapper';
import { validateStepFourDirectors } from './validation/step4DirectorValidation';
import { validateStepFiveDocuments } from './validation/step5DocumentValidation';
import { mapServerErrorsToStepErrors } from './validation/serverErrorMapper';

export type {
  RegistrationPendingFiles,
  RegistrationStatusSummary,
  RegistrationValidationContext,
};
export { REGISTRATION_STEP_TITLES, mapServerErrorsToStepErrors };

/**
 * Validates one individual step against both its frontend Zod schema and any backend-authoritative
 * domain rules (director DOB & identity attachments, statutory COI/PAN & expiry rules).
 */
export function validateStep(
  stepNumber: number,
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): StepValidationError[] {
  const errors: StepValidationError[] = [];

  switch (stepNumber) {
    case 1:
      collectZodStepIssues({
        stepNumber: 1,
        schema: basicDetailsSchema,
        data: withLegacyHeadcounts(drafts.step1, drafts.step3),
        fallbackField: 'legalName',
        errors,
      });
      break;

    case 2:
      collectZodStepIssues({
        stepNumber: 2,
        schema: legalRegistrationSchema,
        data: normalizeStep2Draft(drafts.step2),
        fallbackField: 'companyPan',
        errors,
      });
      break;

    case 3:
      collectZodStepIssues({
        stepNumber: 3,
        schema: financialInformationSchema,
        data: drafts.step3 ?? {},
        fallbackField: 'authorizedCapital',
        errors,
      });
      break;

    case 4:
      validateStepFourDirectors(drafts.step4, context, errors);
      break;

    case 5:
      validateStepFiveDocuments(drafts.step5, context, errors);
      break;

    case 6:
      collectZodStepIssues({
        stepNumber: 6,
        schema: addressLocationSchema,
        data: drafts.step6 ?? {},
        fallbackField: 'streetAddress',
        errors,
      });
      break;

    case 7:
      collectZodStepIssues({
        stepNumber: 7,
        schema: businessActivitiesSchema,
        data: {
          sectorIds: [],
          primaryActivityIds: [],
          otherActivityIds: [],
          commodityIds: [],
          focusedCommodityIds: [],
          commencementDate: '',
          targetFarmers: '',
          villagesCovered: '',
          activityScope: '',
          ...(drafts.step7 ?? {}),
        },
        fallbackField: 'primaryActivity',
        errors,
      });
      break;

    default:
      break;
  }

  return errors;
}

/**
 * Validates the entire 7-step registration dossier sequentially without short-circuiting,
 * returning all validation errors in deterministic step and field order.
 */
export function validateCompleteRegistration(
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): StepValidationError[] {
  const allErrors: StepValidationError[] = [];
  for (let step = 1; step <= 7; step += 1) {
    allErrors.push(...validateStep(step, drafts, context));
  }
  return allErrors;
}

/**
 * Computes live completion statuses (`completed` vs `incomplete`) for Steps 1-7
 * strictly from validation results, never from navigation position.
 */
export function evaluateStepStatuses(
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): RegistrationStatusSummary {
  const stepStatuses: Record<number, StepCompletionStatus> = {};
  const errorsByStep: Record<number, StepValidationError[]> = {};
  const allErrors: StepValidationError[] = [];
  let completedCount = 0;

  for (let step = 1; step <= 7; step += 1) {
    const stepErrors = validateStep(step, drafts, context);
    errorsByStep[step] = stepErrors;
    allErrors.push(...stepErrors);
    const isStepValid = stepErrors.length === 0;
    stepStatuses[step] = isStepValid ? 'completed' : 'incomplete';
    if (isStepValid) {
      completedCount += 1;
    }
  }

  stepStatuses[8] = completedCount === 7 ? 'completed' : 'incomplete';
  const readinessPercent = Math.round((completedCount / 7) * 100);

  return {
    stepStatuses,
    errorsByStep,
    allErrors,
    completedCount,
    readinessPercent,
  };
}
