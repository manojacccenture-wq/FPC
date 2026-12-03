import { z } from 'zod';
import { memberBankAccountFormSchema } from './farmer.schema';

/**
 * Exact consent wording shown on the final Review & Submit screen. Consent is
 * captured once, there, and is mandatory before the registration is submitted.
 */
export const FARMER_CONSENT_LABEL =
  'I confirm the farmer reviewed this information and consented to its use by the cooperative.';

export const FARMER_CONSENT_HELPER_TEXT =
  "Consent is required to continue. The farmer's information stays masked by default.";

export const FARMER_CONSENT_REQUIRED_MESSAGE = 'Consent is required to continue.';

/**
 * Row shape for a bank account that has not been persisted yet.
 *
 * Every rule is reused from the shared `memberBankAccountFormSchema`; only
 * `branchName` and `accountType` are re-declared as plain strings because
 * `useFpcForm` requires `ZodType<T, T>` (identical input and output), and the
 * shared schema's `.optional().default()` breaks that equality.
 */
export const farmerBankAccountRowSchema = z.object({
  accountHolderName: memberBankAccountFormSchema.shape.accountHolderName,
  accountNumber: memberBankAccountFormSchema.shape.accountNumber,
  ifscCode: memberBankAccountFormSchema.shape.ifscCode,
  bankName: memberBankAccountFormSchema.shape.bankName,
  branchName: z.string().trim(),
  accountType: z.string().trim(),
});

export type FarmerBankAccountRowValues = z.infer<typeof farmerBankAccountRowSchema>;

/** Banks accept Current accounts for FPC farmer payouts; the step always sends this. */
export const FARMER_BANK_ACCOUNT_TYPE = 'Current';

export const createEmptyBankAccountRow = (holderName = ''): FarmerBankAccountRowValues => ({
  accountHolderName: holderName,
  accountNumber: '',
  ifscCode: '',
  bankName: '',
  branchName: '',
  accountType: FARMER_BANK_ACCOUNT_TYPE,
});
