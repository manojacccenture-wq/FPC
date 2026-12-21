import { z } from 'zod';
import {
  requiredString,
  ifscSchema,
  bankAccountSchema,
  positiveIntegerStringSchema,
} from '../../../shared/validation/schemas';

export const bankAccountItemSchema = z.object({
  id: z.string(),
  bankName: requiredString('Bank name'),
  accountNumber: bankAccountSchema,
  ifscCode: ifscSchema,
  branchName: requiredString('Branch name'),
  // Optional by design: it may be unavailable from the IFSC lookup, and manual
  // entry must never be blocked. Filled automatically when the lookup succeeds.
  bankAddress: z.string().trim().max(200, 'Bank address cannot exceed 200 characters'),
  accountType: requiredString('Account type'),
});

export const otherIncomeSourceItemSchema = z.object({
  id: z.string(),
  organization: requiredString('Organization'),
  financialYear: requiredString('Financial year'),
  scheme: requiredString('Scheme'),
  totalAmount: requiredString('Total amount'),
});

import {
  getFinancialYearDateRange,
  isValidTurnoverAmount,
  parseFinancialYearKey,
} from '../../../shared/utils/financialYear';

export const turnoverRecordSchema = z
  .object({
    id: z.string().optional(),
    financialYear: requiredString('Financial year').refine(
      (val) => parseFinancialYearKey(val) !== null,
      'Select a valid Indian financial year (e.g. 2025-26).'
    ),
    startDate: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
    turnover: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => isValidTurnoverAmount(val),
        'Enter a valid non-negative INR amount (up to 2 decimal places), or leave blank.'
      ),
  })
  .superRefine((record, ctx) => {
    const bounds = getFinancialYearDateRange(record.financialYear);
    if (!bounds) return;

    if (!record.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'Start date is required.',
      });
    } else if (record.startDate !== bounds.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: `Start date for FY ${record.financialYear} must be ${bounds.startDate}.`,
      });
    }
    if (!record.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date is required.',
      });
    } else if (record.endDate !== bounds.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: `End date for FY ${record.financialYear} must be ${bounds.endDate}.`,
      });
    }
    if (record.startDate && record.endDate && record.startDate >= record.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date must be later than start date.',
      });
    }
  });

export const DEFAULT_FACE_VALUE_PER_SHARE = '10';

export const financialInformationSchema = z.object({
  authorizedCapital: requiredString('Authorized capital'),
  paidUpCapital: requiredString('Paid-up capital'),
  faceValuePerShare: requiredString('Face value per share'),
  annualTurnover: z.string().trim().optional(),
  financialYear: z.string().trim().optional(),
  turnoverHistory: z
    .array(turnoverRecordSchema)
    .optional()
    .superRefine((records, ctx) => {
      if (!records || records.length === 0) return;
      const seen = new Map<string, number>();
      records.forEach((record, index) => {
        const parsed = parseFinancialYearKey(record.financialYear);
        if (!parsed) return;
        const key = `${parsed.startYear}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, 'financialYear'],
            message: `FY ${record.financialYear} has already been added. Choose a different financial year.`,
          });
        } else {
          seen.set(key, index);
        }
      });
    }),
  shareholders: requiredString('Shareholders'),
  totalEquitySharesAllotted: positiveIntegerStringSchema(
    'Total Number of Equity Shares Allotted'
  ),
  bankAccounts: z.array(bankAccountItemSchema).min(1, 'At least one bank account is required'),
  otherIncomeSources: z.array(otherIncomeSourceItemSchema),
});

export type FinancialInformationFormValues = z.infer<typeof financialInformationSchema>;
export type OtherIncomeSourceFormValues = z.infer<typeof otherIncomeSourceItemSchema>;
export type TurnoverRecordFormValues = z.infer<typeof turnoverRecordSchema>;

