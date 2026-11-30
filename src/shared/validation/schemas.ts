import { z } from 'zod';
import { isFutureOrToday, parseDateString } from '../utils/date';

/**
 * Centralized, reusable validation rules based on Zod.
 * Shared across features to ensure consistent validation patterns and error messages.
 */

export const requiredString = (fieldName: string, minLength = 1) =>
  z.string()
    .trim()
    .min(minLength, `${fieldName} is required`);

/**
 * Positive whole-number string validation for integer-backed database columns.
 * Digits only: rejects zero, negatives, decimals, exponents and separators, and
 * caps the value at the PostgreSQL `integer` maximum so it always fits the column.
 */
export const positiveIntegerStringSchema = (fieldName: string) =>
  z
    .string()
    .trim()
    .min(1, `${fieldName} is required`)
    .regex(/^[0-9]+$/, `${fieldName} must be a whole number`)
    .refine((val) => Number(val) > 0, {
      message: `${fieldName} must be greater than zero`,
    })
    .refine((val) => Number(val) <= 2_147_483_647, {
      message: `${fieldName} cannot exceed 2,147,483,647`,
    });

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required')
  .email('Please enter a valid email address');

export const optionalEmailSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val || val === '') return true;
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    },
    { message: 'Please enter a valid email address' }
  );

export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .regex(
    /^(\+91[\s-]?)?[6789]\d{9}$/,
    'Please enter a valid 10-digit mobile number'
  );

/**
 * MCA Corporate Identification Number (CIN) Validation:
 * Exactly 21 alphanumeric characters.
 * Format: [L/U][5 digits][2 state letters][4 year digits][3 letters][6 digits]
 */
export const cinSchema = z
  .string()
  .trim()
  .min(1, 'CIN is required')
  .length(21, 'CIN must be exactly 21 alphanumeric characters')
  .regex(
    /^[LUlu][0-9]{5}[A-Za-z]{2}[0-9]{4}[A-Za-z]{3}[0-9]{6}$/,
    'Invalid CIN format (e.g. U01100OD2026PTC000001)'
  );

/**
 * Director Identification Number (DIN) Validation:
 * Exactly 8 digits (e.g. 12345678)
 */
export const dinSchema = z
  .string()
  .trim()
  .min(1, 'DIN is required')
  .length(8, 'DIN must be exactly 8 digits')
  .regex(
    /^[0-9]{8}$/,
    'DIN must contain only 8 digits'
  );

/**
 * Permanent Account Number (PAN) Validation:
 * Exactly 10 characters: 5 letters, 4 digits, 1 letter (e.g. AABCK6954F)
 */
export const panSchema = z
  .string()
  .trim()
  .min(1, 'Company PAN is required')
  .length(10, 'PAN must be exactly 10 characters')
  .regex(
    /^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/,
    'Invalid PAN format (e.g. AABCK6954F)'
  );

/**
 * Director Personal PAN Validation (with customizable label)
 */
export const directorPanSchema = z
  .string()
  .trim()
  .min(1, 'Director PAN is required')
  .length(10, 'PAN must be exactly 10 characters')
  .regex(
    /^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/,
    'Invalid PAN format (e.g. AABCK6954F)'
  );

/**
 * Tax Deduction and Collection Account Number (TAN) Validation:
 * Exactly 10 characters: 4 letters, 5 digits, 1 letter (e.g. BBSK01234A)
 */
export const tanSchema = z
  .string()
  .trim()
  .min(1, 'Company TAN is required')
  .length(10, 'TAN must be exactly 10 characters')
  .regex(
    /^[A-Za-z]{4}[0-9]{5}[A-Za-z]{1}$/,
    'Invalid TAN format (e.g. BBSK01234A)'
  );

/**
 * Goods and Services Tax Identification Number (GSTIN) Validation:
 * Exactly 15 characters (e.g. 21AABCK6954F1Z5)
 */
export const gstinSchema = z
  .string()
  .trim()
  .min(1, 'GSTIN is required')
  .length(15, 'GSTIN must be exactly 15 characters')
  .regex(
    /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}[1-9A-Za-z]{1}[Zz][0-9A-Za-z]{1}$/,
    'Invalid GSTIN format (e.g. 21AABCK6954F1Z5)'
  );

/**
 * Food Safety and Standards Authority of India (FSSAI) License Number:
 * Exactly 14 digits (e.g. 12026021000123)
 */
export const fssaiSchema = z
  .string()
  .trim()
  .min(1, 'FSSAI license number is required')
  .length(14, 'FSSAI license must be exactly 14 digits')
  .regex(
    /^[0-9]{14}$/,
    'FSSAI license must contain only 14 digits'
  );

/**
 * Indian Financial System Code (IFSC) Validation:
 * Exactly 11 characters: 4 alphabets, '0', 6 alphanumeric characters (e.g. SBIN0001234)
 */
export const ifscSchema = z
  .string()
  .trim()
  .min(1, 'IFSC code is required')
  .length(11, 'IFSC code must be exactly 11 characters')
  .regex(
    /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/,
    'Invalid IFSC code format (e.g. SBIN0001234)'
  );

/**
 * Bank Account Number Validation:
 * Between 9 and 18 digits.
 */
export const bankAccountSchema = z
  .string()
  .trim()
  .min(1, 'Account number is required')
  .regex(
    /^[0-9]{9,18}$/,
    'Account number must be between 9 and 18 digits'
  );

/**
 * Indian PIN Code Validation:
 * Exactly 6 digits (e.g. 755019)
 */
export const pinCodeSchema = z
  .string()
  .trim()
  .min(1, 'PIN code is required')
  .length(6, 'PIN code must be exactly 6 digits')
  .regex(
    /^[1-9][0-9]{5}$/,
    'PIN code must contain 6 digits'
  );

/**
 * Optional decimal-degree coordinate field.
 * Accepts an empty value, rejects non-numeric input, more than 6 decimals and
 * anything outside the given axis range.
 */
export const coordinateStringSchema = (fieldName: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        if (!/^[+-]?\d{1,3}(\.\d{1,6})?$/.test(val)) return false;
        const parsed = Number(val);
        return Number.isFinite(parsed) && parsed >= min && parsed <= max;
      },
      { message: `${fieldName} must be a decimal degree value between ${min} and ${max}` }
    );

/**
 * Mandatory decimal-degree coordinate field.
 * Rejects empty/whitespace values, non-numeric input, more than 6 decimals and
 * anything outside the given axis range.
 */
export const requiredCoordinateStringSchema = (fieldName: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${fieldName} is required`)
    .refine(
      (val) => {
        if (!/^[+-]?\d{1,3}(\.\d{1,6})?$/.test(val)) return false;
        const parsed = Number(val);
        return Number.isFinite(parsed) && parsed >= min && parsed <= max;
      },
      { message: `${fieldName} must be a decimal degree value between ${min} and ${max}` }
    );

export const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val || val === '') return true;
      try {
        const url = val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`;
        new URL(url);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Please enter a valid website URL' }
  );

export const dateStringSchema = (fieldName: string) =>
  z.string()
    .trim()
    .min(1, `${fieldName} is required`);

/**
 * Future or today date validation schema (e.g. for statutory document expiry dates).
 * Prevents past dates (yesterday and earlier), while allowing today and any future date.
 */
export const futureOrTodayDateSchema = (fieldName: string, isRequired = false) => {
  if (isRequired) {
    return z
      .string()
      .trim()
      .min(1, `${fieldName} is required`)
      .refine(
        (val: string) => {
          const parsed = parseDateString(val);
          if (!parsed) return false;
          return isFutureOrToday(parsed);
        },
        { message: `${fieldName} must be today or a future date` }
      );
  }

  return z
    .string()
    .trim()
    .optional()
    .refine(
      (val?: string) => {
        if (!val || val === '') return true;
        const parsed = parseDateString(val);
        if (!parsed) return false;
        return isFutureOrToday(parsed);
      },
      { message: `${fieldName} must be today or a future date` }
    );
};

// Verhoeff dihedral multiplication, permutation and inverse tables used by UIDAI Aadhaar checksums.
const VERHOEFF_D: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/** Normalizes an Aadhaar input string by stripping whitespace and hyphens. */
export function normalizeAadhaarDigits(value: string): string {
  return value.trim().replace(/[\s-]+/g, '');
}

/** Validates a numeric string using the Verhoeff checksum algorithm. */
export function isValidVerhoeff(digits: string): boolean {
  if (!/^\d+$/.test(digits)) {
    return false;
  }

  let checksum = 0;
  for (let idx = 0; idx < digits.length; idx += 1) {
    const digit = Number(digits[digits.length - 1 - idx]);
    checksum = VERHOEFF_D[checksum][VERHOEFF_P[idx % 8][digit]];
  }
  return checksum === 0;
}

const AADHAAR_DIGIT_PATTERN = /^[2-9]\d{11}$/;

/**
 * Shared 12-digit Aadhaar validation schema with UIDAI leading-digit (`2-9`) and Verhoeff checksum checks.
 * Accepts formatted strings with spaces or hyphens (e.g. `2341 2341 2346`) and normalizes whitespace on check.
 */
export const aadhaarSchema = (isRequired = true, fieldName = 'Aadhaar number') => {
  if (isRequired) {
    // `error` keeps the base type check Zod-4 compatible: a missing value is
    // reported as the field being required rather than a raw "expected string"
    // issue. It does not change the accepted input type (still `string`).
    return z
      .string({ error: `${fieldName} is required` })
      .transform((val) => normalizeAadhaarDigits(val))
      .refine((val) => val.length > 0, { message: `${fieldName} is required` })
      .refine((val) => AADHAAR_DIGIT_PATTERN.test(val), {
        message: `${fieldName} must be a valid 12-digit number (cannot start with 0 or 1)`,
      })
      .refine((val) => isValidVerhoeff(val), {
        message: `${fieldName} checksum is invalid`,
      });
  }

  // Optional Aadhaar: an absent value is valid and normalizes to the empty
  // string the forms use. Zod 4 validates the base type before `.transform`,
  // so `undefined` must be accepted as input here; otherwise an
  // unregistered/reset optional field fails with `invalid_type` instead of
  // being treated as "not provided".
  const optionalAadhaar = z
    .string()
    .optional()
    .transform((val) => normalizeAadhaarDigits(val ?? ''))
    .refine((val) => !val || AADHAAR_DIGIT_PATTERN.test(val), {
      message: `${fieldName} must be a valid 12-digit number (cannot start with 0 or 1)`,
    })
    .refine((val) => !val || isValidVerhoeff(val), {
      message: `${fieldName} checksum is invalid`,
    });

  // Forms always hold a string (empty string = "not provided"), and
  // `useFpcForm` requires `ZodType<T, T>`. Keep that declared contract while
  // the runtime schema above still tolerates a missing value.
  return optionalAadhaar as unknown as z.ZodType<string, string>;
};
