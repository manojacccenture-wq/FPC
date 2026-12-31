import { getStartOfToday, parseDateString } from '../../../../shared/utils/date';
import type { StoredFpcDocument } from '../../components/FpcLogoDocumentsForm';
import { logoDocumentsSchema } from '../../schemas/logoDocuments.schema';
import type { FpcLogoDocumentsFormData, StepValidationError } from '../../types';
import {
  collectZodStepIssues,
  mapStep5Selector,
  pushUniqueError,
} from './stepSelectorMapper';
import {
  REGISTRATION_STEP_TITLES,
  type RegistrationValidationContext,
} from './validation.types';

interface Step5RequiredSlot {
  fieldKey: 'incorporationCertName' | 'panCertName';
  documentType: string;
  label: string;
}

const STEP5_REQUIRED_SLOTS: readonly Step5RequiredSlot[] = [
  {
    fieldKey: 'incorporationCertName',
    documentType: 'CertificateOfIncorporation',
    label: 'Certificate of Incorporation',
  },
  {
    fieldKey: 'panCertName',
    documentType: 'PanCard',
    label: 'Company PAN Certificate',
  },
];

interface Step5ExpiringSlot {
  fileKey: 'fssaiLicenseName' | 'seedLicenseName' | 'fertilizerLicenseName';
  expiryKey: 'fssaiExpiryDate' | 'seedLicenseExpiryDate' | 'fertilizerLicenseExpiryDate';
  documentType: string;
  label: string;
}

const STEP5_EXPIRING_SLOTS: readonly Step5ExpiringSlot[] = [
  {
    fileKey: 'fssaiLicenseName',
    expiryKey: 'fssaiExpiryDate',
    documentType: 'FssaiLicense',
    label: 'FSSAI Food Safety License',
  },
  {
    fileKey: 'seedLicenseName',
    expiryKey: 'seedLicenseExpiryDate',
    documentType: 'SeedLicense',
    label: 'Seed Production/Distribution License',
  },
  {
    fileKey: 'fertilizerLicenseName',
    expiryKey: 'fertilizerLicenseExpiryDate',
    documentType: 'FertilizerLicense',
    label: 'Fertilizer Retail/Wholesale License',
  },
];

export function findMatchingStoredDoc(
  storedDocuments: StoredFpcDocument[] | null | undefined,
  documentType: string,
  directorKey?: string
): StoredFpcDocument | undefined {
  if (!storedDocuments || storedDocuments.length === 0) return undefined;
  const targetType = documentType.toLowerCase();
  return storedDocuments.find((doc) => {
    const docType = (doc.documentType || '').toLowerCase();
    const matchesType =
      docType === targetType ||
      (targetType === 'certificateofincorporation' && docType === 'incorporationcertificate') ||
      (targetType === 'pancard' && docType === 'companypan');
    if (!matchesType) return false;
    if (directorKey) {
      return (doc.directorKey || '').toLowerCase() === directorKey.toLowerCase();
    }
    return true;
  });
}

/**
 * Validates Step 5 schema rules plus mandatory Certificate of Incorporation / Company PAN
 * attachment checks and statutory expiry/renewal date rules.
 */
export function validateStepFiveDocuments(
  rawStep5: Partial<FpcLogoDocumentsFormData> | null | undefined,
  context: RegistrationValidationContext | undefined,
  errors: StepValidationError[]
): void {
  const stepTitle = REGISTRATION_STEP_TITLES[5];
  const step5 = rawStep5 ?? {};
  const pendingFiles = context?.pendingFiles;
  const storedDocuments = context?.storedDocuments;

  collectZodStepIssues({
    stepNumber: 5,
    schema: logoDocumentsSchema,
    data: step5,
    fallbackField: 'incorporationCertName',
    errors,
    resolveSelector: mapStep5Selector,
  });

  // Mandatory COI and Company PAN Certificate (matches backend ValidateDocumentsCompleteness)
  for (const reqSlot of STEP5_REQUIRED_SLOTS) {
    const draftName = step5[reqSlot.fieldKey]?.trim();
    const draftDocId = step5.documentIds?.[reqSlot.fieldKey]?.trim();
    const pendingFile = pendingFiles?.step5?.[reqSlot.fieldKey];
    const storedMatch = findMatchingStoredDoc(storedDocuments, reqSlot.documentType);

    const isAttached =
      Boolean(pendingFile) || Boolean(draftDocId && draftName) || Boolean(storedMatch?.fileName);
    if (!isAttached) {
      pushUniqueError(errors, {
        step: 5,
        stepTitle,
        field: reqSlot.fieldKey,
        selector: `#file-${reqSlot.fieldKey}`,
        message: `Mandatory ${reqSlot.label} is missing or not uploaded.`,
        slotKey: reqSlot.documentType,
      });
    }
  }

  // Expiring statutory licenses & renewal-required check (matches FpcStatutoryExpirySync)
  const today = getStartOfToday();
  for (const expSlot of STEP5_EXPIRING_SLOTS) {
    const pendingFile = pendingFiles?.step5?.[expSlot.fileKey];
    const storedMatch = findMatchingStoredDoc(storedDocuments, expSlot.documentType);
    const draftFileName = step5[expSlot.fileKey]?.trim();
    const hasDocument =
      Boolean(pendingFile) || Boolean(storedMatch?.fileName) || Boolean(draftFileName);
    if (!hasDocument) continue;

    const storedExpiryStr = storedMatch?.expiryDate?.trim();
    const storedExpiryDate = storedExpiryStr ? parseDateString(storedExpiryStr) : null;
    if (storedExpiryDate && storedExpiryDate < today && !pendingFile) {
      pushUniqueError(errors, {
        step: 5,
        stepTitle,
        field: expSlot.fileKey,
        selector: `#file-${expSlot.fileKey}`,
        message: `${expSlot.label} expired on ${storedExpiryStr}. Please upload a valid renewal document.`,
        slotKey: expSlot.documentType,
      });
      continue;
    }

    const effectiveExpiry = step5[expSlot.expiryKey]?.trim() || storedExpiryStr || '';
    if (!effectiveExpiry) {
      pushUniqueError(errors, {
        step: 5,
        stepTitle,
        field: expSlot.expiryKey,
        selector: `#expiry-${expSlot.fileKey}`,
        message: `Expiry date is required for ${expSlot.label}.`,
        slotKey: expSlot.documentType,
      });
    } else {
      const parsedDate = parseDateString(effectiveExpiry);
      if (!parsedDate || parsedDate < today) {
        pushUniqueError(errors, {
          step: 5,
          stepTitle,
          field: expSlot.expiryKey,
          selector: `#expiry-${expSlot.fileKey}`,
          message: `${expSlot.label} expiry date must be today or a future date. Upload a valid renewal if expired.`,
          slotKey: expSlot.documentType,
        });
      }
    }
  }
}
