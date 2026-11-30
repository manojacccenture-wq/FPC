import { z } from 'zod';
import { aadhaarSchema, phoneSchema, requiredString } from '../../../shared/validation/schemas';
import { getStartOfToday, parseDateString } from '../../../shared/utils/date';
import { GENDER_VALUES, SOCIAL_CATEGORY_VALUES } from '../constants/farmerOptions';

/**
 * Optional dropdown value restricted to the values the Farmer wizard actually
 * persists. An empty string means "not selected yet" and is allowed, because
 * Gender, Category and DOB are captured progressively and drafts stay partial.
 */
const optionalChoice = (values: readonly string[], message: string) =>
  z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => !val || values.includes(val), { message });

/**
 * Date of birth captured by the shared `DatePicker`, which renders and emits
 * `DD-MM-YYYY`. Stored as a string here — the payload mapper converts it with
 * `formatDateToISO` because the backend binds `DateOnly?` (ISO `yyyy-MM-dd`).
 */
export const farmerDateOfBirthSchema = z
  .string()
  .trim()
  .optional()
  .default('')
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
 * Step 1: Profile & contact. Exactly the six identity fields displayed in the
 * reference layout — Member Code, Serial No, Father/Spouse Name and Occupation
 * belong to later steps.
 *
 * Aadhaar is only required when the farmer is not already linked to an existing
 * person identity; otherwise the masked value comes from the server.
 */
export const createFarmerIdentitySchema = (aadhaarRequired: boolean) =>
  z.object({
    fullName: requiredString('Farmer name', 2),
    gender: optionalChoice(GENDER_VALUES, 'Select a valid gender'),
    socialCategory: optionalChoice(SOCIAL_CATEGORY_VALUES, 'Select a valid category'),
    mobileNumber: phoneSchema,
    aadhaarNumber: aadhaarSchema(aadhaarRequired),
    dateOfBirth: farmerDateOfBirthSchema,
  });

export const farmerTab2Schema = z.object({
  memberCode: z.string().trim().optional().default(''),
  serialNo: z.string().trim().optional().default(''),
  fatherOrSpouseName: z.string().trim().optional().default(''),
  occupation: z.string().trim().optional().default(''),
  state: z.string().trim().optional().default(''),
  district: z.string().trim().optional().default(''),
  unitName: z.string().trim().optional().default(''),
  blockName: z.string().trim().optional().default(''),
  gramPanchayat: z.string().trim().optional().default(''),
  village: requiredString('Village', 2),
  pinCode: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => !v || /^[1-9][0-9]{5}$/.test(v), 'PIN code must be 6 digits'),
  typeOfFarmer: z.string().trim().optional().default(''),
});

export const memberBankAccountFormSchema = z.object({
  accountHolderName: requiredString('Account holder name', 2),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, 'Account number must be 9 to 18 digits'),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code format (e.g. SBIN0002054)'),
  bankName: requiredString('Bank name', 2),
  branchName: z.string().trim().optional().default(''),
  accountType: z.string().trim().optional().default('Savings'),
});
