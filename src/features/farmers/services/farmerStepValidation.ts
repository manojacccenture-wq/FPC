import { createFarmerIdentitySchema } from '../schemas/farmer.schema';

/**
 * Raw string values held in the Farmer wizard's Step 1 state. DOB stays in the
 * `DD-MM-YYYY` form that the shared `DatePicker` emits; conversion to the ISO
 * value expected by the backend happens only when building API payloads.
 */
export interface FarmerIdentityValues {
  fullName: string;
  gender: string;
  socialCategory: string;
  mobileNumber: string;
  aadhaarNumber: string;
  dateOfBirth: string;
}

export type FarmerIdentityFieldErrors = Partial<Record<keyof FarmerIdentityValues, string>>;

/**
 * Validates the "Profile & contact" step against its Zod schema and flattens the
 * issues into one message per field so the wizard can pass them straight to the
 * `Input` / `Select` / `DatePicker` `error` props.
 *
 * Only Continue/Submit calls this: draft auto-save deliberately stays lenient so
 * partially completed drafts keep persisting exactly as before.
 */
export function validateFarmerIdentityStep(
  values: FarmerIdentityValues,
  options: { aadhaarRequired: boolean }
): FarmerIdentityFieldErrors {
  const parsed = createFarmerIdentitySchema(options.aadhaarRequired).safeParse(values);
  if (parsed.success) {
    return {};
  }

  const errors: FarmerIdentityFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as keyof FarmerIdentityValues] = issue.message;
    }
  }
  return errors;
}
