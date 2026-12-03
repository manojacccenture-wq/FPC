import { z } from 'zod';
import {
  panSchema,
  tanSchema,
  gstinSchema,
  fssaiSchema,
  requiredString,
} from '../../../shared/validation/schemas';

export const operatingLicenseSchema = z
  .object({
    id: z.string().catch(''),
    licenseType: z.string().trim(),
    licenseNumber: z.string().trim(),
    issuingAuthority: z.string().trim(),
  })
  .superRefine((val, ctx) => {
    const hasAny =
      val.licenseType.length > 0 ||
      val.licenseNumber.length > 0 ||
      val.issuingAuthority.length > 0;
    if (!hasAny) return;

    if (!val.licenseType) {
      ctx.addIssue({ code: 'custom', path: ['licenseType'], message: 'License type is required' });
    }
    if (!val.licenseNumber) {
      ctx.addIssue({ code: 'custom', path: ['licenseNumber'], message: 'License number is required' });
    }
    if (!val.issuingAuthority) {
      ctx.addIssue({ code: 'custom', path: ['issuingAuthority'], message: 'Issuing authority is required' });
    }
  });

export const legalRegistrationSchema = z.object({
  companyPan: panSchema,
  companyTan: tanSchema,
  gstin: gstinSchema,
  fssaiLicense: fssaiSchema,
  seedLicense: requiredString('Seed license number'),
  fertilizerLicense: requiredString('Fertilizer license number'),
  additionalLicenses: z.array(operatingLicenseSchema),
});

export type LegalRegistrationFormValues = z.infer<typeof legalRegistrationSchema>;

export interface OperatingLicenseDraft {
  id?: string;
  licenseType?: string;
  licenseNumber?: string;
  issuingAuthority?: string;
}

/**
 * Normalizes raw/legacy Step 2 drafts (localStorage, Dexie, or server JSONB) and
 * excludes completely untouched empty additional-license rows while preserving
 * any partially or fully entered license rows for strict validation.
 */
export function normalizeStep2Draft(
  raw?: Partial<Omit<LegalRegistrationFormValues, 'additionalLicenses'>> & {
    additionalLicenses?: OperatingLicenseDraft[];
  } | null
): LegalRegistrationFormValues {
  const licenses = (raw?.additionalLicenses ?? [])
    .filter(
      (lic) =>
        Boolean(lic?.licenseType?.trim()) ||
        Boolean(lic?.licenseNumber?.trim()) ||
        Boolean(lic?.issuingAuthority?.trim())
    )
    .map((lic, idx) => ({
      id: lic?.id || `license-${idx + 1}`,
      licenseType: lic?.licenseType ?? '',
      licenseNumber: lic?.licenseNumber ?? '',
      issuingAuthority: lic?.issuingAuthority ?? '',
    }));

  return {
    companyPan: raw?.companyPan ?? '',
    companyTan: raw?.companyTan ?? '',
    gstin: raw?.gstin ?? '',
    fssaiLicense: raw?.fssaiLicense ?? '',
    seedLicense: raw?.seedLicense ?? '',
    fertilizerLicense: raw?.fertilizerLicense ?? '',
    additionalLicenses: licenses,
  };
}
