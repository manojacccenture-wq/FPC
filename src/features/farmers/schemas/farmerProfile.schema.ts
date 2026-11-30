import { z } from 'zod';
import { aadhaarSchema, phoneSchema, requiredString } from '../../../shared/validation/schemas';
import { GENDER_VALUES, SOCIAL_CATEGORY_VALUES } from '../constants/farmerOptions';
import { getStartOfToday, parseDateString } from '../../../shared/utils/date';
import {
  FARMER_CONSENT_REQUIRED_MESSAGE,
  farmerBankAccountRowSchema,
} from './farmerBankKyc.schema';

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
 * as unsaved rows, and the farmer consent. Declared as an object factory so the
 * inferred type stays an object (no union with the refined step schema) and
 * `useFpcForm` keeps its `ZodType<T, T>` guarantee.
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

/**
 * Step-exit / submission schema: adds the mandatory farmer consent on top of the
 * field rules, so drafts stay saveable while leaving the step still requires it.
 */
export const createFarmerStepOneStepSchema = (aadhaarRequired: boolean) =>
  farmerStepOneObjectSchema(aadhaarRequired).refine((values) => values.consentAccepted, {
    path: ['consentAccepted'],
    message: FARMER_CONSENT_REQUIRED_MESSAGE,
  });
