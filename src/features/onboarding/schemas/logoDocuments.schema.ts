import { z } from 'zod';
import { futureOrTodayDateSchema } from '../../../shared/validation/schemas';

export const logoDocumentsSchema = z
  .object({
    logoFileName: z.string().optional(),
    incorporationCertName: z.string().optional(),
    panCertName: z.string().optional(),
    gstinCertName: z.string().optional(),
    fssaiLicenseName: z.string().optional(),
    fssaiExpiryDate: futureOrTodayDateSchema('FSSAI license expiry date', false),
    seedLicenseName: z.string().optional(),
    seedLicenseExpiryDate: futureOrTodayDateSchema('Seed license expiry date', false),
    fertilizerLicenseName: z.string().optional(),
    fertilizerLicenseExpiryDate: futureOrTodayDateSchema('Fertilizer license expiry date', false),
    rocDocName: z.string().optional(),
    moaDocName: z.string().optional(),
    aoaDocName: z.string().optional(),
    /** Deprecated combined field retained read-only for backward compatibility with historical records. */
    moaAoaDocName: z.string().optional(),
    boardResolutionDocName: z.string().optional(),
    /** Optional per-slot remarks entered alongside newly attached files in Step 5. */
    remarks: z.record(z.string(), z.string().max(500, 'Remarks cannot exceed 500 characters').optional()).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.fssaiLicenseName && data.fssaiLicenseName.trim()) {
      if (!data.fssaiExpiryDate || !data.fssaiExpiryDate.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Expiry date is required when FSSAI license is uploaded',
          path: ['fssaiExpiryDate'],
        });
      }
    }
    if (data.seedLicenseName && data.seedLicenseName.trim()) {
      if (!data.seedLicenseExpiryDate || !data.seedLicenseExpiryDate.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Expiry date is required when Seed license is uploaded',
          path: ['seedLicenseExpiryDate'],
        });
      }
    }
    if (data.fertilizerLicenseName && data.fertilizerLicenseName.trim()) {
      if (!data.fertilizerLicenseExpiryDate || !data.fertilizerLicenseExpiryDate.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Expiry date is required when Fertilizer license is uploaded',
          path: ['fertilizerLicenseExpiryDate'],
        });
      }
    }
  });

export type LogoDocumentsFormValues = z.infer<typeof logoDocumentsSchema>;

