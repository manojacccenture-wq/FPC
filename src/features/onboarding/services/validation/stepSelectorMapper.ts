import type { z } from 'zod';
import type { StepValidationError } from '../../types';
import type { RegistrationStepDrafts } from '../../utils/fpcFormMapper';
import { REGISTRATION_STEP_TITLES } from './validation.types';

export type ValidationPathSegment = string | number | symbol;

type DirectorsDraftList = RegistrationStepDrafts['step4'] extends infer T
  ? T extends { directors?: infer D }
    ? D
    : never
  : never;

export const STEP1_SELECTOR_MAP: Record<string, string> = {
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

export const STEP2_SELECTOR_MAP: Record<string, string> = {
  companyPan: '#fpc-company-pan',
  companyTan: '#fpc-company-tan',
  gstin: '#fpc-gstin',
  fssaiLicense: '#fpc-fssai',
  seedLicense: '#fpc-seed-license',
  fertilizerLicense: '#fpc-fertilizer-license',
};

export const STEP3_SELECTOR_MAP: Record<string, string> = {
  authorizedCapital: '#fpc-auth-capital',
  paidUpCapital: '#fpc-paid-capital',
  faceValuePerShare: '#fpc-face-value',
  shareholders: '#fpc-shareholders-count',
  totalEquitySharesAllotted: '#fpc-total-equity-shares-allotted',
  bankAccounts: '#fpc-add-bank-account',
};

export const STEP6_SELECTOR_MAP: Record<string, string> = {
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

export const STEP7_SELECTOR_MAP: Record<string, string> = {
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

const ADDITIONAL_LICENSE_SELECTORS: Record<string, (idx: number) => string> = {
  licenseType: (idx) => `#license-type-${idx}`,
  licenseNumber: (idx) => `#license-number-${idx}`,
  issuingAuthority: (idx) => `#license-authority-${idx}`,
};

const BANK_ACCOUNT_SELECTORS: Record<string, (idx: number) => string> = {
  bankName: (idx) => `#bank-name-${idx}`,
  accountNumber: (idx) => `#bank-account-${idx}`,
  ifscCode: (idx) => `#bank-ifsc-${idx}`,
  branchName: (idx) => `#bank-branch-${idx}`,
  bankAddress: (idx) => `#bank-address-${idx}`,
  accountType: (idx) => `#bank-type-${idx}`,
};

const INCOME_SOURCE_SELECTORS: Record<string, (idx: number) => string> = {
  organization: (idx) => `#income-organization-${idx}`,
  financialYear: (idx) => `#income-fin-year-${idx}`,
  scheme: (idx) => `#income-scheme-${idx}`,
  totalAmount: (idx) => `#income-total-amount-${idx}`,
};

const TURNOVER_SELECTORS: Record<string, (idx: number) => string> = {
  financialYear: (idx) => `#fpc-turnover-fy-${idx}`,
  startDate: (idx) => `#fpc-turnover-start-${idx}`,
  endDate: (idx) => `#fpc-turnover-end-${idx}`,
};

const DIRECTOR_FIELD_SELECTORS: Record<string, (idx: number) => string> = {
  fullName: (idx) => `#director-name-${idx}`,
  din: (idx) => `#director-din-${idx}`,
  designation: (idx) => `#director-desig-${idx}`,
  gender: (idx) => `#director-gender-${idx}`,
  appointmentDate: (idx) => `#director-date-${idx}`,
  dateOfBirth: (idx) => `#director-dob-${idx}`,
  mobileNumber: (idx) => `#director-mobile-${idx}`,
  email: (idx) => `#director-email-${idx}`,
  pan: (idx) => `#director-pan-${idx}`,
  socialCategory: (idx) => `#director-social-${idx}`,
  activeStatus: (idx) => `#director-status-${idx}`,
};

export function mapStep2Selector(path: readonly ValidationPathSegment[]): string {
  if (path[0] === 'additionalLicenses' && typeof path[1] === 'number') {
    const idx = path[1];
    const builder = ADDITIONAL_LICENSE_SELECTORS[String(path[2] ?? '')];
    return builder ? builder(idx) : `#license-type-${idx}`;
  }
  return STEP2_SELECTOR_MAP[String(path[0] ?? '')] || '#fpc-company-pan';
}

export function mapStep3Selector(path: readonly ValidationPathSegment[]): string {
  if (typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (path[0] === 'bankAccounts') {
      return BANK_ACCOUNT_SELECTORS[sub]?.(idx) ?? `#bank-name-${idx}`;
    }
    if (path[0] === 'otherIncomeSources') {
      return INCOME_SOURCE_SELECTORS[sub]?.(idx) ?? `#income-organization-${idx}`;
    }
    if (path[0] === 'turnoverHistory') {
      return TURNOVER_SELECTORS[sub]?.(idx) ?? `#fpc-turnover-${idx}`;
    }
  }
  return STEP3_SELECTOR_MAP[String(path[0] ?? '')] || '#fpc-auth-capital';
}

export function mapStep4Selector(
  path: readonly ValidationPathSegment[],
  directors?: DirectorsDraftList
): string {
  if (path[0] === 'directors' && typeof path[1] === 'number') {
    const idx = path[1];
    const sub = String(path[2] ?? '');
    if (sub === 'aadhaarDocName' || sub === 'panDocName' || sub === 'voterIdDocName') {
      const directorKey =
        directors?.[idx]?.directorKey || directors?.[idx]?.id || `director-${idx + 1}`;
      return `#director-${directorKey}-${sub}`;
    }
    return DIRECTOR_FIELD_SELECTORS[sub]?.(idx) ?? `#director-name-${idx}`;
  }
  return '#fpc-add-director';
}

export function mapStep5Selector(path: readonly ValidationPathSegment[]): string {
  const first = String(path[0] ?? '');
  if (first === 'fssaiExpiryDate') return '#expiry-fssaiLicenseName';
  if (first === 'seedLicenseExpiryDate') return '#expiry-seedLicenseName';
  if (first === 'fertilizerLicenseExpiryDate') return '#expiry-fertilizerLicenseName';
  if (first === 'remarks' && path[1]) return `#remark-${String(path[1])}`;
  return `#file-${first || 'incorporationCertName'}`;
}

/** Resolves a field DOM selector for any onboarding step `1..7` and field path segments. */
export function resolveStepFieldSelector(
  step: number,
  segments: readonly ValidationPathSegment[],
  directors?: DirectorsDraftList
): string {
  switch (step) {
    case 1:
      return STEP1_SELECTOR_MAP[String(segments[0] ?? '')] || '#fpc-legal-name';
    case 2:
      return mapStep2Selector(segments);
    case 3:
      return mapStep3Selector(segments);
    case 4:
      return mapStep4Selector(segments, directors);
    case 5:
      return mapStep5Selector(segments);
    case 6:
      return STEP6_SELECTOR_MAP[String(segments[0] ?? '')] || '#fpc-street-address';
    case 7:
      return STEP7_SELECTOR_MAP[String(segments[0] ?? '')] || '#fpc-primary-activity';
    default:
      return '#fpc-legal-name';
  }
}

export function pushUniqueError(
  list: StepValidationError[],
  next: StepValidationError
): void {
  const duplicate = list.some(
    (item) =>
      item.step === next.step && item.field === next.field && item.message === next.message
  );
  if (!duplicate) {
    list.push(next);
  }
}

/** Runs a step's Zod schema and appends deduplicated `StepValidationError` items. */
export function collectZodStepIssues<T>(args: {
  stepNumber: number;
  schema: z.ZodType<T>;
  data: unknown;
  fallbackField: string;
  errors: StepValidationError[];
  resolveSelector?: (path: readonly ValidationPathSegment[]) => string;
}): void {
  const { stepNumber, schema, data, fallbackField, errors, resolveSelector } = args;
  const parsed = schema.safeParse(data);
  if (parsed.success) return;

  const stepTitle = REGISTRATION_STEP_TITLES[stepNumber] || `Step ${stepNumber}`;
  for (const issue of parsed.error.issues) {
    const field = issue.path.join('.') || fallbackField;
    pushUniqueError(errors, {
      step: stepNumber,
      stepTitle,
      field,
      selector: resolveSelector
        ? resolveSelector(issue.path)
        : resolveStepFieldSelector(stepNumber, issue.path),
      message: issue.message,
    });
  }
}
