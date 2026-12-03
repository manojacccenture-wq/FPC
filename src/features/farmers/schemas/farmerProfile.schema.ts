import { z } from 'zod';
import { aadhaarSchema, phoneSchema, requiredString } from '../../../shared/validation/schemas';
import { GENDER_VALUES, SOCIAL_CATEGORY_VALUES } from '../constants/farmerOptions';
import { getStartOfToday, parseDateString } from '../../../shared/utils/date';
import { farmerBankAccountRowSchema } from './farmerBankKyc.schema';

const optionalChoice = (values: readonly string[], message: string) =>
  z
    .string()
    .trim()
    .refine((val) => !val || values.includes(val), { message });

const profileDateOfBirthSchema = z
  .string()
  .trim()
  .refine((val) => !val || parseDateString(val) !== null, {
    message: 'Date of birth must be a valid date (dd-mm-yyyy)',
  })
  .refine(
    (val) => {
      const parsed = parseDateString(val);
      return parsed === null || parsed <= getStartOfToday();
    },
    { message: 'Date of birth cannot be in the future' }
  );

/**
 * Step 1: Profile & Contact validation schema.
 * Aadhaar is mandatory for new farmers unless already linked to an existing verified Person record.
 */
export const createFarmerProfileSchema = (aadhaarRequired: boolean) =>
  z.object({
    fullName: requiredString('Farmer name', 2),
    gender: optionalChoice(GENDER_VALUES, 'Select a valid gender'),
    socialCategory: optionalChoice(SOCIAL_CATEGORY_VALUES, 'Select a valid category'),
    mobileNumber: phoneSchema,
    aadhaarNumber: aadhaarSchema(aadhaarRequired),
    dateOfBirth: profileDateOfBirthSchema,
    fatherOrSpouseName: z.string().trim(),
    occupation: z.string().trim(),
  });

export type FarmerProfileFormValues = z.infer<ReturnType<typeof createFarmerProfileSchema>>;

/**
 * Step 1 as a single form: identity/contact, the person's bank accounts entered
 * as unsaved rows, and the farmer consent.
 *
 * `consentAccepted` lives in this form because it is the wizard's single source of
 * truth for consent, but it is *not* validated here: consent is captured once, on
 * the final Review & Submit screen (Step 3), so nobody is sent back to Step 1 or 2.
 */
const farmerStepOneObjectSchema = (aadhaarRequired: boolean) =>
  createFarmerProfileSchema(aadhaarRequired).extend({
    accounts: z.array(farmerBankAccountRowSchema),
    consentAccepted: z.boolean(),
  });

export type FarmerStepOneFormValues = z.infer<ReturnType<typeof farmerStepOneObjectSchema>>;

/** Form schema for Step 1 (validation of individual fields only). */
export const createFarmerStepOneSchema = (aadhaarRequired: boolean) =>
  farmerStepOneObjectSchema(aadhaarRequired);
