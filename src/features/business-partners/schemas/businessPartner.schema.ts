import { z } from 'zod';
import { ifscSchema } from '../../../shared/validation/schemas';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const PIN_REGEX = /^[0-9]{6}$/;
const ACCOUNT_REGEX = /^\d{9,18}$/;

export const commonPartnerSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(200),
  gstin: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => GSTIN_REGEX.test(v), 'Enter a valid 15-character GSTIN'),
  pan: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => PAN_REGEX.test(v), 'Enter a valid 10-character PAN (e.g. AAAAA0000A)'),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(150),
  mobileNumber: z.string().trim().regex(MOBILE_REGEX, 'Enter a valid 10-digit mobile number'),
  landlineNumber: z.string().trim().max(20).optional().or(z.literal('')),
  email: z.string().trim().email('Enter a valid email address').max(254),
  address: z.string().trim().min(3, 'Postal address is required').max(2000),
  stateCode: z.coerce.number().int().positive('State is required'),
  districtCode: z.coerce.number().int().positive('District is required'),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  pinCode: z.string().trim().regex(PIN_REGEX, 'PIN code must be 6 digits'),
});

export const bankAccountSchema = z.object({
  accountHolderName: z.string().trim().min(2, 'Account holder name is required').max(200),
  accountNumber: z.string().trim().regex(ACCOUNT_REGEX, 'Account number must be 9 to 18 digits'),
  ifscCode: ifscSchema.transform((v) => v.toUpperCase()),
  bankName: z.string().trim().min(2, 'Bank name is required').max(150),
  branchName: z.string().trim().max(150).optional().or(z.literal('')),
  accountType: z.string().trim().max(30).optional().or(z.literal('')),
});

export function createBuyerFormSchema(isEditMode: boolean, isLinkingExisting: boolean) {
  const base = z.object({
    buyerType: z.enum(['Mill', 'Trader', 'Processor', 'Wholesaler', 'FPO', 'Other']),
    creditLimit: z.coerce.number().min(0, 'Credit limit cannot be negative'),
    paymentTermsDays: z.coerce.number().int().min(0, 'Payment terms cannot be negative').max(365),
    status: z.enum(['Active', 'Inactive']),
  });

  if (isLinkingExisting) {
    return base;
  }

  const withPartner = base.merge(commonPartnerSchema);
  return isEditMode ? withPartner : withPartner.merge(bankAccountSchema);
}

export function createSupplierFormSchema(isEditMode: boolean, isLinkingExisting: boolean) {
  const base = z.object({
    supplierCategory: z.enum([
      'Fertiliser',
      'Seed',
      'Pesticide',
      'OrganicInputs',
      'Equipment',
      'Other',
    ]),
    paymentTermsDays: z.coerce.number().int().min(0, 'Payment terms cannot be negative').max(365),
    status: z.enum(['Active', 'Inactive']),
  });

  if (isLinkingExisting) {
    return base;
  }

  const withPartner = base.merge(commonPartnerSchema);
  return isEditMode ? withPartner : withPartner.merge(bankAccountSchema);
}
