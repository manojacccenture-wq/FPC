import type { WizardValidationError } from '../../../shared/forms/wizard/types';
import type { ShareholderFormValues } from '../types/shareholderWizard.types';
import {
  createShareholderStep1Schema,
  createShareholderStep2Schema,
  createShareholderStep3Schema,
  createShareholderStep4Schema,
} from '../schemas/shareholder.schema';

const STEP_TITLES: Record<number, string> = {
  1: 'Personal Data',
  2: 'Address & Geography',
  3: 'Bank Details',
  4: 'Share Capital & Payment',
};

/**
 * Validates a single step or all steps of the Shareholder Registration wizard.
 * Returns a list of WizardValidationError objects mapped to the specific step and field.
 */
export function validateShareholderForm(
  values: ShareholderFormValues,
  isFinalSubmit = true
): WizardValidationError[] {
  const errors: WizardValidationError[] = [];
  const isLinked = Boolean(values.isFarmerLinked || values.personId || values.maskedAadhaar);

  // Validate Step 1
  const step1Result = createShareholderStep1Schema(isFinalSubmit, isLinked).safeParse(values);
  if (!step1Result.success) {
    for (const issue of step1Result.error.issues) {
      const fieldPath = issue.path.join('.');
      errors.push({
        step: 1,
        stepTitle: STEP_TITLES[1],
        field: fieldPath,
        message: issue.message,
        selector: `[name="${fieldPath}"]`,
      });
    }
  }

  // Validate Step 2
  const step2Result = createShareholderStep2Schema(isFinalSubmit).safeParse(values);
  if (!step2Result.success) {
    for (const issue of step2Result.error.issues) {
      const fieldPath = issue.path.join('.');
      errors.push({
        step: 2,
        stepTitle: STEP_TITLES[2],
        field: fieldPath,
        message: issue.message,
        selector: `[name="${fieldPath}"]`,
      });
    }
  }

  // Validate Step 3
  const step3Result = createShareholderStep3Schema(isFinalSubmit).safeParse(values);
  if (!step3Result.success) {
    for (const issue of step3Result.error.issues) {
      const fieldPath = issue.path.join('.');
      errors.push({
        step: 3,
        stepTitle: STEP_TITLES[3],
        field: fieldPath,
        message: issue.message,
        selector: `[name="${fieldPath}"]`,
      });
    }
  }

  // Validate Step 4
  const step4Result = createShareholderStep4Schema(isFinalSubmit).safeParse(values);
  if (!step4Result.success) {
    for (const issue of step4Result.error.issues) {
      const fieldPath = issue.path.join('.');
      errors.push({
        step: 4,
        stepTitle: STEP_TITLES[4],
        field: fieldPath,
        message: issue.message,
        selector: `[name="${fieldPath}"]`,
      });
    }
  }

  return errors;
}

/**
 * Validates only the given step number.
 */
export function validateShareholderStep(
  stepNumber: number,
  values: ShareholderFormValues,
  isFinalSubmit = false
): WizardValidationError[] {
  const isLinked = Boolean(values.isFarmerLinked || values.personId || values.maskedAadhaar);
  const errors: WizardValidationError[] = [];

  if (stepNumber === 1) {
    const res = createShareholderStep1Schema(isFinalSubmit, isLinked).safeParse(values);
    if (!res.success) {
      for (const issue of res.error.issues) {
        const fieldPath = issue.path.join('.');
        errors.push({
          step: 1,
          stepTitle: STEP_TITLES[1],
          field: fieldPath,
          message: issue.message,
          selector: `[name="${fieldPath}"]`,
        });
      }
    }
  } else if (stepNumber === 2) {
    const res = createShareholderStep2Schema(isFinalSubmit).safeParse(values);
    if (!res.success) {
      for (const issue of res.error.issues) {
        const fieldPath = issue.path.join('.');
        errors.push({
          step: 2,
          stepTitle: STEP_TITLES[2],
          field: fieldPath,
          message: issue.message,
          selector: `[name="${fieldPath}"]`,
        });
      }
    }
  } else if (stepNumber === 3) {
    const res = createShareholderStep3Schema(isFinalSubmit).safeParse(values);
    if (!res.success) {
      for (const issue of res.error.issues) {
        const fieldPath = issue.path.join('.');
        errors.push({
          step: 3,
          stepTitle: STEP_TITLES[3],
          field: fieldPath,
          message: issue.message,
          selector: `[name="${fieldPath}"]`,
        });
      }
    }
  } else if (stepNumber === 4) {
    const res = createShareholderStep4Schema(isFinalSubmit).safeParse(values);
    if (!res.success) {
      for (const issue of res.error.issues) {
        const fieldPath = issue.path.join('.');
        errors.push({
          step: 4,
          stepTitle: STEP_TITLES[4],
          field: fieldPath,
          message: issue.message,
          selector: `[name="${fieldPath}"]`,
        });
      }
    }
  }

  return errors;
}
