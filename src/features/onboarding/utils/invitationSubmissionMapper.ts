import { formatDateToISO } from '../../../shared/utils/date';
import {
  CANONICAL_DOCUMENT_TYPES,
  DIRECTOR_IDENTITY_DOCUMENTS,
} from '../constants/documentTypes';
import type {
  CompleteFpcInvitationRequest,
  FpcDocumentPayload,
  InvitationValidationResult,
} from '../api/fpcInvitationApi';
import type {
  FpcAddressLocationFormData,
  FpcBoardOfDirectorsFormData,
  FpcInvitation,
  FpcLogoDocumentsFormData,
} from '../types';
import type { BasicDetailsFormValues } from '../schemas/basicDetails.schema';
import type { LegalRegistrationFormValues } from '../schemas/legalRegistration.schema';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import type { BoardOfDirectorsFormValues } from '../schemas/boardOfDirectors.schema';
import type { AddressLocationFormValues } from '../schemas/addressLocation.schema';
import type { BusinessActivitiesFormValues } from '../schemas/businessActivities.schema';

export interface InvitationRegistrationDrafts {
  step1: Partial<BasicDetailsFormValues> | null;
  step2: Partial<LegalRegistrationFormValues> | null;
  step3: Partial<FinancialInformationFormValues> | null;
  step4: Partial<BoardOfDirectorsFormValues> | null;
  step5: Partial<FpcLogoDocumentsFormData> | null;
  step6: Partial<AddressLocationFormValues> | null;
  step7: Partial<BusinessActivitiesFormValues> | null;
}

export type SubmittedInvitationDocument = FpcDocumentPayload & {
  directorKey?: string;
};

interface Step5DocumentSlotSpec {
  fileNameField: keyof FpcLogoDocumentsFormData;
  documentIdKey: string;
  documentType: string;
  expiryField?: keyof FpcLogoDocumentsFormData;
}

const STEP5_DOCUMENT_SLOTS: readonly Step5DocumentSlotSpec[] = [
  {
    fileNameField: 'logoFileName',
    documentIdKey: 'logoFileName',
    documentType: CANONICAL_DOCUMENT_TYPES.CompanyLogo,
  },
  {
    fileNameField: 'incorporationCertName',
    documentIdKey: 'incorporationCertName',
    documentType: CANONICAL_DOCUMENT_TYPES.CertificateOfIncorporation,
  },
  {
    fileNameField: 'panCertName',
    documentIdKey: 'panCertName',
    documentType: CANONICAL_DOCUMENT_TYPES.PanCard,
  },
  {
    fileNameField: 'gstinCertName',
    documentIdKey: 'gstinCertName',
    documentType: CANONICAL_DOCUMENT_TYPES.GstinCertificate,
  },
  {
    fileNameField: 'fssaiLicenseName',
    documentIdKey: 'fssaiLicenseName',
    documentType: CANONICAL_DOCUMENT_TYPES.FssaiLicense,
    expiryField: 'fssaiExpiryDate',
  },
  {
    fileNameField: 'seedLicenseName',
    documentIdKey: 'seedLicenseName',
    documentType: CANONICAL_DOCUMENT_TYPES.SeedLicense,
    expiryField: 'seedLicenseExpiryDate',
  },
  {
    fileNameField: 'fertilizerLicenseName',
    documentIdKey: 'fertilizerLicenseName',
    documentType: CANONICAL_DOCUMENT_TYPES.FertilizerLicense,
    expiryField: 'fertilizerLicenseExpiryDate',
  },
  {
    fileNameField: 'rocDocName',
    documentIdKey: 'rocDocName',
    documentType: CANONICAL_DOCUMENT_TYPES.RocStatutoryFiling,
  },
  {
    fileNameField: 'moaDocName',
    documentIdKey: 'moaDocName',
    documentType: CANONICAL_DOCUMENT_TYPES.MemorandumOfAssociation,
  },
  {
    fileNameField: 'aoaDocName',
    documentIdKey: 'aoaDocName',
    documentType: CANONICAL_DOCUMENT_TYPES.ArticlesOfAssociation,
  },
  {
    fileNameField: 'moaAoaDocName',
    documentIdKey: 'moaAoaDocName',
    documentType: CANONICAL_DOCUMENT_TYPES.MoaAoa,
  },
  {
    fileNameField: 'boardResolutionDocName',
    documentIdKey: 'boardResolutionDocName',
    documentType: CANONICAL_DOCUMENT_TYPES.BoardResolution,
  },
];

export const DEFAULT_INVITATION_REGISTRATION_NUMBER = 'FPC-IND-001';
export const DEFAULT_INVITATION_COMPANY_CATEGORY =
  'Producer Company under Section 378A of CA 2013';

/**
 * Merges invitation metadata and standard registration defaults into Step 1 drafts
 * without overwriting values already entered by the user.
 */
export function applyInvitationStepOneDefaults(
  drafts: InvitationRegistrationDrafts,
  validationResult?: InvitationValidationResult | null
): InvitationRegistrationDrafts {
  return {
    ...drafts,
    step1: {
      legalName: drafts.step1?.legalName || validationResult?.companyName || '',
      cin: drafts.step1?.cin || '',
      registrationNumber:
        drafts.step1?.registrationNumber || DEFAULT_INVITATION_REGISTRATION_NUMBER,
      rocOffice: drafts.step1?.rocOffice || '',
      dateOfIncorporation: drafts.step1?.dateOfIncorporation || '',
      companyCategory:
        drafts.step1?.companyCategory || DEFAULT_INVITATION_COMPANY_CATEGORY,
      farmers: drafts.step1?.farmers || '',
      employees: drafts.step1?.employees || '',
      contactEmail: drafts.step1?.contactEmail || validationResult?.email || '',
      contactMobile: drafts.step1?.contactMobile || validationResult?.phoneNumber || '',
      website: drafts.step1?.website || '',
    },
  };
}

/**
 * Maps validated invitation response metadata to the `FpcInvitation` model expected by child forms.
 */
export function buildInvitationSummary(
  token: string,
  validationResult: InvitationValidationResult
): FpcInvitation {
  return {
    token,
    companyName: validationResult.companyName || '',
    nominatedAdmin: validationResult.nominatedAdmin || '',
    email: validationResult.email || '',
    phoneNumber: validationResult.phoneNumber || '',
    createdAt: '',
    expiresAt: validationResult.expiresAtUtc || '',
    status: 'pending',
  };
}

/**
 * Collects all uploaded company, premises, and director documents from steps 4–6
 * into the completion payload attachment list, associating director documents by `directorKey`.
 */
export function buildInvitationSubmittedDocuments(args: {
  step4?: Partial<FpcBoardOfDirectorsFormData> | null;
  step5?: Partial<FpcLogoDocumentsFormData> | null;
  step6?: Partial<FpcAddressLocationFormData> | null;
}): SubmittedInvitationDocument[] {
  const { step4, step5, step6 } = args;
  const step5DocumentIds = step5?.documentIds ?? {};
  const documents: SubmittedInvitationDocument[] = [];

  for (const slot of STEP5_DOCUMENT_SLOTS) {
    const fileName = step5?.[slot.fileNameField];
    if (typeof fileName !== 'string' || !fileName) continue;

    const entry: SubmittedInvitationDocument = {
      documentType: slot.documentType,
      fileName,
      documentId: step5DocumentIds[slot.documentIdKey],
    };

    if (slot.expiryField) {
      const rawExpiry = step5?.[slot.expiryField];
      entry.expiryDate = formatDateToISO(typeof rawExpiry === 'string' ? rawExpiry : undefined);
    }

    documents.push(entry);
  }

  if (step6?.premisesPhotoName) {
    documents.push({
      documentType: CANONICAL_DOCUMENT_TYPES.BusinessLocationPhoto,
      fileName: step6.premisesPhotoName,
      documentId: step6.premisesPhotoId,
    });
  }

  // Director identity documents are attached by stable director key, never by index.
  for (const director of step4?.directors ?? []) {
    if (!director.directorKey) continue;

    for (const identityConfig of DIRECTOR_IDENTITY_DOCUMENTS) {
      const fileName = director[identityConfig.key];
      if (!fileName) continue;

      documents.push({
        documentType: identityConfig.documentType,
        fileName,
        documentId: director[identityConfig.idKey],
        directorKey: director.directorKey,
      });
    }
  }

  return documents;
}

export interface BuildCompleteInvitationPayloadArgs {
  token: string;
  step1: Partial<BasicDetailsFormValues> | null;
  step2: Partial<LegalRegistrationFormValues> | null;
  step3: Partial<FinancialInformationFormValues> | null;
  step4: Partial<BoardOfDirectorsFormValues> | null;
  step5: Partial<FpcLogoDocumentsFormData> | null;
  step6: Partial<AddressLocationFormValues> | null;
  step7: Partial<BusinessActivitiesFormValues> | null;
}

/**
 * Builds the `CompleteFpcInvitationRequest` payload from collected step 1–7 drafts.
 */
export function buildCompleteInvitationPayload(
  args: BuildCompleteInvitationPayloadArgs
): CompleteFpcInvitationRequest {
  const { token, step1, step2, step3, step4, step5, step6, step7 } = args;
  const primaryBank = step3?.bankAccounts?.[0];
  const address2Parts = [step6?.block, step6?.village].filter(Boolean);
  const documents = buildInvitationSubmittedDocuments({ step4, step5, step6 });

  return {
    token,
    legalName: step1?.legalName,
    cin: step1?.cin,
    registrationDate: formatDateToISO(step1?.dateOfIncorporation),
    officialEmail: step1?.contactEmail,
    officialMobile: step1?.contactMobile,
    pan: step2?.companyPan,
    tan: step2?.companyTan,
    gstin: step2?.gstin,
    bankName: primaryBank?.bankName,
    bankAccountNumber: primaryBank?.accountNumber,
    bankIfsc: primaryBank?.ifscCode,
    addressLine1: step6?.streetAddress,
    addressLine2: address2Parts.length > 0 ? address2Parts.join(', ') : undefined,
    pincode: step6?.pinCode,
    district: step6?.district,
    state: step6?.state,
    totalEquitySharesAllotted: step3?.totalEquitySharesAllotted
      ? Number(step3.totalEquitySharesAllotted)
      : undefined,
    documents: documents.length > 0 ? documents : undefined,
    registrationDataJson: JSON.stringify({
      step1,
      step2,
      step3,
      step4,
      step5,
      step6,
      step7,
    }),
  };
}
