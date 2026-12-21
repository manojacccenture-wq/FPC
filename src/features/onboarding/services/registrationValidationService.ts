import {
  basicDetailsSchema,
} from '../schemas/basicDetails.schema';
import {
  legalRegistrationSchema,
  normalizeStep2Draft,
} from '../schemas/legalRegistration.schema';
import {
  financialInformationSchema,
} from '../schemas/financialInformation.schema';
import {
  boardOfDirectorsSchema,
  strictDateOfBirthSchema,
} from '../schemas/boardOfDirectors.schema';
import {
  logoDocumentsSchema,
} from '../schemas/logoDocuments.schema';
import {
  addressLocationSchema,
} from '../schemas/addressLocation.schema';
import {
  businessActivitiesSchema,
} from '../schemas/businessActivities.schema';
import {
  withLegacyHeadcounts,
  type RegistrationStepDrafts,
} from '../utils/fpcFormMapper';
import {
  DIRECTOR_IDENTITY_DOCUMENTS,
  directorUploadKey,
  buildSlotKey,
  type DirectorDocumentsFileMap,
} from '../constants/documentTypes';
import type { LogoDocumentsFileMap, StoredFpcDocument } from '../components/FpcLogoDocumentsForm';
import type { AddressLocationFileMap } from '../utils/documentUpload';
import { getStartOfToday, parseDateString } from '../../../shared/utils/date';
import { extractProblemDetails, normalizeFieldName } from '../../../shared/forms';
import type { StepCompletionStatus, StepValidationError } from '../types';

export interface RegistrationPendingFiles {
  step4?: DirectorDocumentsFileMap;
  step5?: LogoDocumentsFileMap;
  step6?: AddressLocationFileMap;
}

export interface RegistrationValidationContext {
  pendingFiles?: RegistrationPendingFiles;
  storedDocuments?: StoredFpcDocument[] | null;
}

export interface RegistrationStatusSummary {
  stepStatuses: Record<number, StepCompletionStatus>;
  errorsByStep: Record<number, StepValidationError[]>;
  allErrors: StepValidationError[];
  completedCount: number;
  readinessPercent: number;
}

export const REGISTRATION_STEP_TITLES: Record<number, string> = {
  1: 'Basic Details',
  2: 'Legal & Registration',
  3: 'Financial Information',
  4: 'Board & Directors',
  5: 'Logo & Documents',
  6: 'Address & Location',
  7: 'Business Activities',
  8: 'Final Review',
};

const STEP1_SELECTOR_MAP: Record<string, string> = {
  legalName: '#fpc-legal-name',
  cin: '#fpc-cin',
  registrationNumber: '#fpc-reg-number',
  rocOffice: '#fpc-roc-office',
  dateOfIncorporation: '#fpc-date-incorporation',
  companyCategory: '#fpc-company-category',
  farmers: '#fpc-farmers-count',
  employees: '#fpc-employees-count',
  contactEmail: '#fpc-contact-email',
  contactMobile: '#fpc-contact-mobile',
  website: '#fpc-website',
};

const STEP2_SELECTOR_MAP: Record<string, string> = {
  companyPan: '#fpc-company-pan',
  companyTan: '#fpc-company-tan',
  gstin: '#fpc-gstin',
  fssaiLicense: '#fpc-fssai',
  seedLicense: '#fpc-seed-license',
  fertilizerLicense: '#fpc-fertilizer-license',
};

const STEP3_SELECTOR_MAP: Record<string, string> = {
  authorizedCapital: '#fpc-auth-capital',
  paidUpCapital: '#fpc-paid-capital',
  faceValuePerShare: '#fpc-face-value',
  shareholders: '#fpc-shareholders-count',
  totalEquitySharesAllotted: '#fpc-total-equity-shares-allotted',
  bankAccounts: '#fpc-add-bank-account',
};

const STEP6_SELECTOR_MAP: Record<string, string> = {
  streetAddress: '#fpc-street-address',
  state: '#fpc-state',
  district: '#fpc-district',
  block: '#fpc-block',
  gramPanchayat: '#fpc-gp',
  village: '#fpc-village',
  pinCode: '#fpc-pincode',
  officeMobile: '#fpc-office-mobile',
  officialEmail: '#fpc-official-email',
  latitude: '#fpc-latitude',
  longitude: '#fpc-longitude',
  premisesPhotoName: '#fpc-premises-photo-upload',
};

const STEP7_SELECTOR_MAP: Record<string, string> = {
  sectorIds: '#fpc-sectors',
  primaryActivityIds: '#fpc-primary-activity',
  primaryActivity: '#fpc-primary-activity',
  otherActivityIds: '#fpc-other-activity',
  commencementDate: '#fpc-commencement-date',
  commodityIds: '#fpc-commodities-handled',
  commoditiesHandled: '#fpc-commodities-handled',
  focusedCommodityIds: '#fpc-focused-commodities',
  targetFarmers: '#fpc-target-farmers',
  villagesCovered: '#fpc-villages-covered',
  activityScope: '#fpc-activity-scope',
};

interface Step5RequiredSlot {
  fieldKey: 'incorporationCertName' | 'panCertName';
  documentType: string;
  label: string;
}

const STEP5_REQUIRED_SLOTS: Step5RequiredSlot[] = [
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

const STEP5_EXPIRING_SLOTS: Step5ExpiringSlot[] = [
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

function mapStep2Selector(path: (string | number | symbol)[]): string {
  if (path[0] === 'additionalLicenses' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (sub === 'licenseType') return `#license-type-${idx}`;
    if (sub === 'licenseNumber') return `#license-number-${idx}`;
    if (sub === 'issuingAuthority') return `#license-authority-${idx}`;
    return `#license-type-${idx}`;
  }
  return STEP2_SELECTOR_MAP[String(path[0] ?? '')] || '#fpc-company-pan';
}

function mapStep3Selector(path: (string | number | symbol)[]): string {
  if (path[0] === 'bankAccounts' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (sub === 'bankName') return `#bank-name-${idx}`;
    if (sub === 'accountNumber') return `#bank-account-${idx}`;
    if (sub === 'ifscCode') return `#bank-ifsc-${idx}`;
    if (sub === 'branchName') return `#bank-branch-${idx}`;
    if (sub === 'bankAddress') return `#bank-address-${idx}`;
    if (sub === 'accountType') return `#bank-type-${idx}`;
    return `#bank-name-${idx}`;
  }
  if (path[0] === 'otherIncomeSources' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (sub === 'organization') return `#income-organization-${idx}`;
    if (sub === 'financialYear') return `#income-fin-year-${idx}`;
    if (sub === 'scheme') return `#income-scheme-${idx}`;
    if (sub === 'totalAmount') return `#income-total-amount-${idx}`;
    return `#income-organization-${idx}`;
  }
  if (path[0] === 'turnoverHistory' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (sub === 'financialYear') return `#fpc-turnover-fy-${idx}`;
    if (sub === 'startDate') return `#fpc-turnover-start-${idx}`;
    if (sub === 'endDate') return `#fpc-turnover-end-${idx}`;
    return `#fpc-turnover-${idx}`;
  }
  return STEP3_SELECTOR_MAP[String(path[0] ?? '')] || '#fpc-auth-capital';
}

function mapStep4Selector(
  path: (string | number | symbol)[],
  directors?: RegistrationStepDrafts['step4'] extends infer T
    ? T extends { directors?: infer D }
      ? D
      : never
    : never
): string {
  if (path[0] === 'directors' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    const directorKey = directors?.[idx]?.directorKey || directors?.[idx]?.id || `director-${idx + 1}`;
    switch (sub) {
      case 'fullName':
        return `#director-name-${idx}`;
      case 'din':
        return `#director-din-${idx}`;
      case 'designation':
        return `#director-desig-${idx}`;
      case 'gender':
        return `#director-gender-${idx}`;
      case 'appointmentDate':
        return `#director-date-${idx}`;
      case 'dateOfBirth':
        return `#director-dob-${idx}`;
      case 'mobileNumber':
        return `#director-mobile-${idx}`;
      case 'email':
        return `#director-email-${idx}`;
      case 'pan':
        return `#director-pan-${idx}`;
      case 'socialCategory':
        return `#director-social-${idx}`;
      case 'activeStatus':
        return `#director-status-${idx}`;
      case 'aadhaarDocName':
      case 'panDocName':
      case 'voterIdDocName':
        return `#director-${directorKey}-${sub}`;
      default:
        return `#director-name-${idx}`;
    }
  }
  return '#fpc-add-director';
}

function mapStep5Selector(path: (string | number | symbol)[]): string {
  const first = String(path[0] ?? '');
  if (first === 'fssaiExpiryDate') return '#expiry-fssaiLicenseName';
  if (first === 'seedLicenseExpiryDate') return '#expiry-seedLicenseName';
  if (first === 'fertilizerLicenseExpiryDate') return '#expiry-fertilizerLicenseName';
  if (first === 'remarks' && path[1]) return `#remark-${String(path[1])}`;
  return `#file-${first || 'incorporationCertName'}`;
}

function pushUniqueError(list: StepValidationError[], next: StepValidationError): void {
  const duplicate = list.some(
    (item) => item.step === next.step && item.field === next.field && item.message === next.message
  );
  if (!duplicate) {
    list.push(next);
  }
}

function findMatchingStoredDoc(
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
 * Validates one individual step against both its frontend Zod schema and any backend-authoritative
 * domain rules (director DOB & identity attachments, statutory COI/PAN & expiry rules).
 */
export function validateStep(
  stepNumber: number,
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): StepValidationError[] {
  const errors: StepValidationError[] = [];
  const stepTitle = REGISTRATION_STEP_TITLES[stepNumber] || `Step ${stepNumber}`;
  const pendingFiles = context?.pendingFiles;
  const storedDocuments = context?.storedDocuments;

  switch (stepNumber) {
    case 1: {
      const data = withLegacyHeadcounts(drafts.step1, drafts.step3);
      const parsed = basicDetailsSchema.safeParse(data);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'legalName';
          pushUniqueError(errors, {
            step: 1,
            stepTitle,
            field,
            selector: STEP1_SELECTOR_MAP[String(issue.path[0] ?? '')] || '#fpc-legal-name',
            message: issue.message,
          });
        }
      }
      break;
    }

    case 2: {
      const parsed = legalRegistrationSchema.safeParse(normalizeStep2Draft(drafts.step2));
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'companyPan';
          pushUniqueError(errors, {
            step: 2,
            stepTitle,
            field,
            selector: mapStep2Selector(issue.path),
            message: issue.message,
          });
        }
      }
      break;
    }

    case 3: {
      const parsed = financialInformationSchema.safeParse(drafts.step3 ?? {});
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'authorizedCapital';
          pushUniqueError(errors, {
            step: 3,
            stepTitle,
            field,
            selector: mapStep3Selector(issue.path),
            message: issue.message,
          });
        }
      }
      break;
    }

    case 4: {
      const step4 = drafts.step4 ?? { directors: [] };
      const directors = step4.directors ?? [];
      const parsed = boardOfDirectorsSchema.safeParse(step4);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'directors';
          const idx = typeof issue.path[1] === 'number' ? issue.path[1] : undefined;
          const dirKey = idx !== undefined ? directors[idx]?.directorKey : undefined;
          pushUniqueError(errors, {
            step: 4,
            stepTitle,
            field,
            selector: mapStep4Selector(issue.path, directors),
            message: issue.message,
            directorKey: dirKey,
          });
        }
      }

      // Backend DirectorIdentityRules parity: unique directorKey, mandatory DOB, and 3 identity documents
      const seenKeys = new Set<string>();
      directors.forEach((director, index) => {
        const directorKey = (director.directorKey || director.id || '').trim();
        const label = director.fullName?.trim()
          ? `Director ${index + 1} (${director.fullName.trim()})`
          : `Director ${index + 1}`;

        if (!directorKey) {
          pushUniqueError(errors, {
            step: 4,
            stepTitle,
            field: `directors.${index}.directorKey`,
            selector: `#director-name-${index}`,
            message: `${label} – a stable director identifier is missing.`,
          });
          return;
        }

        if (seenKeys.has(directorKey.toLowerCase())) {
          pushUniqueError(errors, {
            step: 4,
            stepTitle,
            field: `directors.${index}.fullName`,
            selector: `#director-name-${index}`,
            message: `${label} – duplicate director identifier. Re-add this director record.`,
            directorKey,
          });
        }
        seenKeys.add(directorKey.toLowerCase());

        const dobCheck = strictDateOfBirthSchema.safeParse(director.dateOfBirth ?? '');
        if (!dobCheck.success) {
          pushUniqueError(errors, {
            step: 4,
            stepTitle,
            field: `directors.${index}.dateOfBirth`,
            selector: `#director-dob-${index}`,
            message: `${label} – ${dobCheck.error.issues[0]?.message || 'Date of birth is required'}`,
            directorKey,
          });
        }

        for (const docConfig of DIRECTOR_IDENTITY_DOCUMENTS) {
          const fileName = director[docConfig.key]?.trim();
          const savedDocId = director[docConfig.idKey]?.trim();
          const pendingUpload = pendingFiles?.step4?.[directorUploadKey(directorKey, docConfig.key)];
          const storedMatch = findMatchingStoredDoc(storedDocuments, docConfig.documentType, directorKey);
          const hasValidAttachment = Boolean(pendingUpload) || Boolean(savedDocId && fileName) || Boolean(storedMatch?.fileName);

          if (!hasValidAttachment) {
            pushUniqueError(errors, {
              step: 4,
              stepTitle,
              field: `directors.${index}.${docConfig.key}`,
              selector: `#director-${directorKey}-${docConfig.key}`,
              message: `${label} – ${docConfig.label} upload is required.`,
              directorKey,
              slotKey: buildSlotKey(docConfig.documentType, directorKey),
            });
          }
        }
      });
      break;
    }

    case 5: {
      const step5 = drafts.step5 ?? {};
      const parsed = logoDocumentsSchema.safeParse(step5);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'incorporationCertName';
          pushUniqueError(errors, {
            step: 5,
            stepTitle,
            field,
            selector: mapStep5Selector(issue.path),
            message: issue.message,
          });
        }
      }

      // Mandatory COI and Company PAN Certificate (matches backend ValidateDocumentsCompleteness)
      for (const reqSlot of STEP5_REQUIRED_SLOTS) {
        const draftName = step5[reqSlot.fieldKey]?.trim();
        const draftDocId = step5.documentIds?.[reqSlot.fieldKey]?.trim();
        const pendingFile = pendingFiles?.step5?.[reqSlot.fieldKey];
        const storedMatch = findMatchingStoredDoc(storedDocuments, reqSlot.documentType);

        const isAttached = Boolean(pendingFile) || Boolean(draftDocId && draftName) || Boolean(storedMatch?.fileName);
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

      // Expiring statutory licenses & renewal-required check (matches FpcStatutoryExpirySync + ValidateDocumentsCompleteness)
      const today = getStartOfToday();
      for (const expSlot of STEP5_EXPIRING_SLOTS) {
        const pendingFile = pendingFiles?.step5?.[expSlot.fileKey];
        const storedMatch = findMatchingStoredDoc(storedDocuments, expSlot.documentType);
        const draftFileName = step5[expSlot.fileKey]?.trim();
        const hasDocument = Boolean(pendingFile) || Boolean(storedMatch?.fileName) || Boolean(draftFileName);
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
      break;
    }

    case 6: {
      const parsed = addressLocationSchema.safeParse(drafts.step6 ?? {});
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'streetAddress';
          pushUniqueError(errors, {
            step: 6,
            stepTitle,
            field,
            selector: STEP6_SELECTOR_MAP[String(issue.path[0] ?? '')] || '#fpc-street-address',
            message: issue.message,
          });
        }
      }
      break;
    }

    case 7: {
      const parsed = businessActivitiesSchema.safeParse({
        sectorIds: [],
        primaryActivityIds: [],
        otherActivityIds: [],
        commodityIds: [],
        focusedCommodityIds: [],
        commencementDate: '',
        targetFarmers: '',
        villagesCovered: '',
        activityScope: '',
        ...(drafts.step7 ?? {}),
      });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path.join('.') || 'primaryActivity';
          pushUniqueError(errors, {
            step: 7,
            stepTitle,
            field,
            selector: STEP7_SELECTOR_MAP[String(issue.path[0] ?? '')] || '#fpc-primary-activity',
            message: issue.message,
          });
        }
      }
      break;
    }

    default:
      break;
  }

  return errors;
}

/**
 * Validates the entire 7-step registration dossier sequentially without short-circuiting,
 * returning all validation errors in deterministic step and field order.
 */
export function validateCompleteRegistration(
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): StepValidationError[] {
  const allErrors: StepValidationError[] = [];
  for (let step = 1; step <= 7; step += 1) {
    allErrors.push(...validateStep(step, drafts, context));
  }
  return allErrors;
}

/**
 * Computes live completion statuses (`completed` vs `incomplete`) for Steps 1-7
 * strictly from validation results, never from navigation position.
 */
export function evaluateStepStatuses(
  drafts: RegistrationStepDrafts,
  context?: RegistrationValidationContext
): RegistrationStatusSummary {
  const stepStatuses: Record<number, StepCompletionStatus> = {};
  const errorsByStep: Record<number, StepValidationError[]> = {};
  const allErrors: StepValidationError[] = [];
  let completedCount = 0;

  for (let step = 1; step <= 7; step += 1) {
    const stepErrors = validateStep(step, drafts, context);
    errorsByStep[step] = stepErrors;
    allErrors.push(...stepErrors);
    const isStepValid = stepErrors.length === 0;
    stepStatuses[step] = isStepValid ? 'completed' : 'incomplete';
    if (isStepValid) {
      completedCount += 1;
    }
  }

  stepStatuses[8] = completedCount === 7 ? 'completed' : 'incomplete';
  const readinessPercent = Math.round((completedCount / 7) * 100);

  return {
    stepStatuses,
    errorsByStep,
    allErrors,
    completedCount,
    readinessPercent,
  };
}

/**
 * Maps backend RFC 7807 `ProblemDetails.errors` keys (both structured `stepX.field` keys
 * and legacy PascalCase/slot keys) into actionable `StepValidationError` entries.
 */
export function mapServerErrorsToStepErrors(
  error: unknown,
  drafts: RegistrationStepDrafts
): StepValidationError[] {
  const { problem, status } = extractProblemDetails(error);
  const rawErrors = problem?.errors;
  const mapped: StepValidationError[] = [];

  if (!rawErrors || Object.keys(rawErrors).length === 0) {
    const detailText = (problem?.detail ?? '').trim();
    const lowerDetail = detailText.toLowerCase();
    const effectiveStatus = problem?.status ?? status;
    if (effectiveStatus === 409 && lowerDetail.includes('cin') && lowerDetail.includes('already registered')) {
      mapped.push({
        step: 1,
        stepTitle: REGISTRATION_STEP_TITLES[1],
        field: 'cin',
        selector: '#fpc-cin',
        message:
          'The CIN entered is already registered to another FPC. Please verify the CIN or contact the administrator if you believe this is incorrect.',
      });
    } else if (effectiveStatus === 409 && lowerDetail.includes('pan') && lowerDetail.includes('already registered')) {
      mapped.push({
        step: 2,
        stepTitle: REGISTRATION_STEP_TITLES[2],
        field: 'companyPan',
        selector: '#fpc-company-pan',
        message:
          'The Company PAN entered is already registered to another FPC. Please verify the PAN or contact the administrator if you believe this is incorrect.',
      });
    }
    return mapped;
  }

  const directors = drafts.step4?.directors ?? [];

  for (const [rawKey, messages] of Object.entries(rawErrors)) {
    const message = messages[0];
    if (!message) continue;

    const normalized = normalizeFieldName(rawKey);
    const lower = normalized.toLowerCase();

    // 1. Structured `stepX.<path>` emitted by FpcRegistrationSubmissionValidator
    const stepPrefixMatch = /^step([1-7])\.(.+)$/i.exec(normalized);
    if (stepPrefixMatch) {
      const step = Number(stepPrefixMatch[1]);
      const subPath = stepPrefixMatch[2];
      const segments = subPath.split('.').map((seg) => (/^\d+$/.test(seg) ? Number(seg) : seg));
      let selector = '#fpc-legal-name';

      if (step === 1) selector = STEP1_SELECTOR_MAP[String(segments[0])] || '#fpc-legal-name';
      else if (step === 2) selector = mapStep2Selector(segments);
      else if (step === 3) selector = mapStep3Selector(segments);
      else if (step === 4) selector = mapStep4Selector(segments, directors);
      else if (step === 5) selector = mapStep5Selector(segments);
      else if (step === 6) selector = STEP6_SELECTOR_MAP[String(segments[0])] || '#fpc-street-address';
      else if (step === 7) selector = STEP7_SELECTOR_MAP[String(segments[0])] || '#fpc-primary-activity';

      mapped.push({
        step,
        stepTitle: REGISTRATION_STEP_TITLES[step],
        field: subPath,
        selector,
        message,
      });
      continue;
    }

    // 2. Legacy / endpoint-specific keys
    if (lower.includes('registeredofficelocation') || lower.includes('latitude')) {
      mapped.push({
        step: 6,
        stepTitle: REGISTRATION_STEP_TITLES[6],
        field: 'latitude',
        selector: '#fpc-latitude',
        message,
      });
    } else if (lower.includes('longitude')) {
      mapped.push({
        step: 6,
        stepTitle: REGISTRATION_STEP_TITLES[6],
        field: 'longitude',
        selector: '#fpc-longitude',
        message,
      });
    } else if (lower.includes('director')) {
      mapped.push({
        step: 4,
        stepTitle: REGISTRATION_STEP_TITLES[4],
        field: 'directors',
        selector: directors.length > 0 ? '#director-name-0' : '#fpc-add-director',
        message,
      });
    } else if (lower.includes('fssai')) {
      mapped.push({
        step: 5,
        stepTitle: REGISTRATION_STEP_TITLES[5],
        field: 'fssaiExpiryDate',
        selector: '#expiry-fssaiLicenseName',
        message,
      });
    } else if (lower.includes('seed')) {
      mapped.push({
        step: 5,
        stepTitle: REGISTRATION_STEP_TITLES[5],
        field: 'seedLicenseExpiryDate',
        selector: '#expiry-seedLicenseName',
        message,
      });
    } else if (lower.includes('fertilizer')) {
      mapped.push({
        step: 5,
        stepTitle: REGISTRATION_STEP_TITLES[5],
        field: 'fertilizerLicenseExpiryDate',
        selector: '#expiry-fertilizerLicenseName',
        message,
      });
    } else if (lower.includes('document') || lower.includes('incorporation') || lower.includes('pancard')) {
      const targetKey = lower.includes('pan') ? 'panCertName' : 'incorporationCertName';
      mapped.push({
        step: 5,
        stepTitle: REGISTRATION_STEP_TITLES[5],
        field: targetKey,
        selector: `#file-${targetKey}`,
        message,
      });
    } else if (lower.includes('totalequitysharesallotted')) {
      mapped.push({
        step: 3,
        stepTitle: REGISTRATION_STEP_TITLES[3],
        field: 'totalEquitySharesAllotted',
        selector: '#fpc-total-equity-shares-allotted',
        message,
      });
    } else if (lower.includes('bankifsc')) {
      mapped.push({
        step: 3,
        stepTitle: REGISTRATION_STEP_TITLES[3],
        field: 'bankAccounts.0.ifscCode',
        selector: '#bank-ifsc-0',
        message,
      });
    } else if (lower.includes('bankaccount')) {
      mapped.push({
        step: 3,
        stepTitle: REGISTRATION_STEP_TITLES[3],
        field: 'bankAccounts.0.accountNumber',
        selector: '#bank-account-0',
        message,
      });
    } else if (lower === 'cin') {
      mapped.push({
        step: 1,
        stepTitle: REGISTRATION_STEP_TITLES[1],
        field: 'cin',
        selector: '#fpc-cin',
        message,
      });
    } else if (lower === 'legalname' || lower === 'name') {
      mapped.push({
        step: 1,
        stepTitle: REGISTRATION_STEP_TITLES[1],
        field: 'legalName',
        selector: '#fpc-legal-name',
        message,
      });
    } else if (lower === 'companypan' || lower === 'pan') {
      mapped.push({
        step: 2,
        stepTitle: REGISTRATION_STEP_TITLES[2],
        field: 'companyPan',
        selector: '#fpc-company-pan',
        message,
      });
    } else if (lower === 'gstin') {
      mapped.push({
        step: 2,
        stepTitle: REGISTRATION_STEP_TITLES[2],
        field: 'gstin',
        selector: '#fpc-gstin',
        message,
      });
    }
  }

  return mapped.sort((a, b) => a.step - b.step);
}
