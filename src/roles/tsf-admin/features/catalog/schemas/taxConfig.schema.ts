import { z } from 'zod';

export const taxConfigSchema = z
  .object({
    commodityId: z.string().trim().min(1, 'Select a commodity.'),
    cgstRatePercent: z
      .number({ error: 'CGST rate must be a valid number.' })
      .min(0, 'CGST rate cannot be negative.')
      .max(100, 'CGST rate cannot exceed 100%.'),
    sgstRatePercent: z
      .number({ error: 'SGST rate must be a valid number.' })
      .min(0, 'SGST rate cannot be negative.')
      .max(100, 'SGST rate cannot exceed 100%.'),
    igstRatePercent: z
      .number({ error: 'IGST rate must be a valid number.' })
      .min(0, 'IGST rate cannot be negative.')
      .max(100, 'IGST rate cannot exceed 100%.'),
    effectiveFromDate: z.string().trim().min(1, 'Effective From Date is required.'),
    effectiveToDate: z.string().trim().optional().or(z.literal('')),
    isActive: z.boolean(),
  })
  .refine(
    (data) =>
      !data.effectiveToDate || data.effectiveToDate >= data.effectiveFromDate,
    {
      message: 'Effective To Date must be on or after Effective From Date.',
      path: ['effectiveToDate'],
    }
  );

export type TaxConfigFormValues = z.infer<typeof taxConfigSchema>;
