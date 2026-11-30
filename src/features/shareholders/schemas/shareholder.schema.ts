import { z } from 'zod';
import {
  aadhaarSchema,
  phoneSchema,
  pinCodeSchema,
  requiredString,
} from '../../../shared/validation/schemas';
import { getStartOfToday, parseDateString } from '../../../shared/utils/date';
import { GENDER_VALUES, SOCIAL_CATEGORY_VALUES } from '../constants/shareholderOptions';

/**
 * Validates date of birth string (DD-MM-YYYY).
 * NOTE: As per approved business decision, MINORS ARE PERMITTED as shareholders and nominees.
 * Therefore, NO minimum age of 18 is enforced. Only past or today's date is validated.
 */
export const shareholderDateOfBirthSchema = (isRequired: boolean) =>
  z
    .string()
    .trim()
    .refine((val) => !isRequired || val.length > 0, {
      message: 'Date of birth is required',
    })
    .refine((val) => !val || parseDateString(val) !== null, {
      message: 'Date of birth must be a valid date (dd-mm-yyyy)',
    })
    .refine(
      (val) => {
        if (!val) return true;
        const parsed = parseDateString(val);
        return parsed === null || parsed <= getStartOfToday();
      },
      { message: 'Date of birth cannot be in the future' }
    );

export const nomineeDateOfBirthSchema = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || parseDateString(val) !== null, {
    message: 'Nominee date of birth must be a valid date (dd-mm-yyyy)',
  })
  .refine(
    (val) => {
      if (!val) return true;
      const parsed = parseDateString(val);
      return parsed === null || parsed <= getStartOfToday();
    },
    { message: 'Nominee date of birth cannot be in the future' }
  );

export const createNomineeSchema = (isFinalSubmit: boolean) =>
  z.object({
    id: z.string().optional(),
    fullName: isFinalSubmit
      ? requiredString('Nominee name', 2)
      : z.string().trim(),
    relationship: isFinalSubmit
      ? requiredString('Relationship to shareholder', 2)
      : z.string().trim(),
    mobileNumber: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || /^(\+91[\s-]?)?[6789]\d{9}$/.test(val), {
        message: 'Nominee mobile number must be a valid 10-digit number',
      }),
    dateOfBirth: nomineeDateOfBirthSchema,
    gender: z.string().trim().optional(),
    occupation: z.string().trim().optional(),
    aadhaarNumber: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || /^[2-9]\d{11}$/.test(val.replace(/[\s-]+/g, '')), {
        message: 'Nominee Aadhaar must be a valid 12-digit number',
      }),
    aadhaarLastFour: z.string().trim().optional(),
    maskedAadhaar: z.string().trim().optional(),
    isPrimary: z.boolean(),
  });

/**
 * Step 1: Personal Data and Nominee validation schema.
 */
export const createShareholderStep1Schema = (isFinalSubmit: boolean, isLinkedPerson: boolean) =>
  z
    .object({
      farmerMemberCode: z.string().trim().optional(),
      isFarmerLinked: z.boolean().optional(),
      farmerId: z.string().nullable().optional(),
      personId: z.string().nullable().optional(),
      fullName: requiredString('Full name', 2),
      socialCategory: isFinalSubmit
        ? z
            .string()
            .trim()
            .min(1, 'Social category is required')
            .refine((val) => SOCIAL_CATEGORY_VALUES.includes(val as (typeof SOCIAL_CATEGORY_VALUES)[number]), {
              message: 'Select a valid social category',
            })
        : z.string().trim(),
      mobileNumber: isFinalSubmit ? phoneSchema : z.string().trim(),
      maskedMobileNumber: z.string().trim().optional(),
      aadhaarNumber: isLinkedPerson || !isFinalSubmit ? z.string().trim().optional() : aadhaarSchema(true, 'Aadhaar number'),
      aadhaarLastFour: z.string().trim().optional(),
      maskedAadhaar: z.string().trim().optional(),
      dateOfBirth: shareholderDateOfBirthSchema(isFinalSubmit),
      occupation: z.string().trim().optional(),
      gender: isFinalSubmit
        ? z
            .string()
            .trim()
            .min(1, 'Gender is required')
            .refine((val) => GENDER_VALUES.includes(val as (typeof GENDER_VALUES)[number]), {
              message: 'Select a valid gender',
            })
        : z.string().trim(),
      nominees: z.array(createNomineeSchema(isFinalSubmit)),
    })
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        if (!data.nominees || data.nominees.length === 0) return false;
        const primaryCount = data.nominees.filter((n) => n.isPrimary).length;
        return primaryCount === 1;
      },
      {
        message: 'Exactly one nominee must be designated as Primary',
        path: ['nominees'],
      }
    );

/**
 * Step 2: Address & Geography validation schema.
 */
export const createShareholderStep2Schema = (isFinalSubmit: boolean) =>
  z.object({
    state: isFinalSubmit ? requiredString('State', 2) : z.string().trim(),
    district: isFinalSubmit ? requiredString('District', 2) : z.string().trim(),
    blockName: z.string().trim().optional(),
    gramPanchayat: z.string().trim().optional(),
    village: isFinalSubmit ? requiredString('Village', 2) : z.string().trim(),
    pinCode: isFinalSubmit
      ? pinCodeSchema
      : z
          .string()
          .trim()
          .refine((val) => !val || /^[1-9][0-9]{5}$/.test(val), {
            message: 'PIN code must contain 6 digits',
          }),
    postalAddress: z.string().trim().optional(),
  });

/**
 * Step 3: Bank Details validation schema.
 */
export const createShareholderStep3Schema = (isFinalSubmit: boolean) =>
  z
    .object({
      selectedBankAccountId: z.string().nullable().optional(),
      bankName: z.string().trim().optional(),
      accountNumber: z.string().trim().optional(),
      maskedAccountNumber: z.string().trim().optional(),
      ifscCode: z.string().trim().optional(),
    })
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        if (data.selectedBankAccountId) return true;
        return !!(data.bankName && data.bankName.trim().length >= 2);
      },
      { message: 'Bank name is required', path: ['bankName'] }
    )
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        if (data.selectedBankAccountId) return true;
        return /^[0-9]{9,18}$/.test(data.accountNumber || '');
      },
      { message: 'Account number must be between 9 and 18 digits', path: ['accountNumber'] }
    )
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        if (data.selectedBankAccountId) return true;
        return /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(data.ifscCode || '');
      },
      { message: 'Invalid IFSC code format (e.g. SBIN0001234)', path: ['ifscCode'] }
    );

/**
 * Step 4: Share Capital & Payment validation schema.
 */
export const createShareholderStep4Schema = (isFinalSubmit: boolean) =>
  z
    .object({
      sharesCount: z
        .number({ error: 'Number of shares is required' })
        .int('Number of shares must be an integer')
        .min(1, 'Minimum 1 share is required')
        .max(500, 'Maximum 500 shares allowed'),
      faceValuePerShare: z.number(),
      paymentMode: z.enum(['UPI', 'CASH']),
      upiTransactionRef: z.string().trim().optional(),
      consentAccepted: z.boolean(),
    })
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        if (data.paymentMode === 'UPI') {
          return !!data.upiTransactionRef && data.upiTransactionRef.trim().length >= 6;
        }
        return true;
      },
      {
        message: 'UPI transaction reference (UTR) is required for UPI mode',
        path: ['upiTransactionRef'],
      }
    )
    .refine(
      (data) => {
        if (!isFinalSubmit) return true;
        return data.consentAccepted === true;
      },
      {
        message: 'Shareholder declaration and consent must be accepted',
        path: ['consentAccepted'],
      }
    );

/**
 * Full combined schema for final submission or step-by-step checking.
 */
export const createShareholderFormSchema = (isFinalSubmit: boolean, isLinkedPerson: boolean) =>
  createShareholderStep1Schema(isFinalSubmit, isLinkedPerson)
    .and(createShareholderStep2Schema(isFinalSubmit))
    .and(createShareholderStep3Schema(isFinalSubmit))
    .and(createShareholderStep4Schema(isFinalSubmit));
