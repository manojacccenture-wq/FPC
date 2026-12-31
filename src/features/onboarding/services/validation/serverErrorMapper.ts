import { extractProblemDetails, normalizeFieldName } from '../../../../shared/forms';
import type { StepValidationError } from '../../types';
import type { RegistrationStepDrafts } from '../../utils/fpcFormMapper';
import {
  CIN_CONFLICT_MESSAGE,
  PAN_CONFLICT_MESSAGE,
} from '../../utils/registrationErrors';
import { resolveStepFieldSelector } from './stepSelectorMapper';
import { REGISTRATION_STEP_TITLES } from './validation.types';

interface LegacyServerErrorRule {
  matches: (lowerKey: string) => boolean;
  resolve: (lowerKey: string, hasDirectors: boolean) => {
    step: number;
    field: string;
    selector: string;
  };
}

const LEGACY_SERVER_ERROR_RULES: readonly LegacyServerErrorRule[] = [
  {
    matches: (k) => k.includes('registeredofficelocation') || k.includes('latitude'),
    resolve: () => ({ step: 6, field: 'latitude', selector: '#fpc-latitude' }),
  },
  {
    matches: (k) => k.includes('longitude'),
    resolve: () => ({ step: 6, field: 'longitude', selector: '#fpc-longitude' }),
  },
  {
    matches: (k) => k.includes('director'),
    resolve: (_k, hasDirectors) => ({
      step: 4,
      field: 'directors',
      selector: hasDirectors ? '#director-name-0' : '#fpc-add-director',
    }),
  },
  {
    matches: (k) => k.includes('fssai'),
    resolve: () => ({ step: 5, field: 'fssaiExpiryDate', selector: '#expiry-fssaiLicenseName' }),
  },
  {
    matches: (k) => k.includes('seed'),
    resolve: () => ({ step: 5, field: 'seedLicenseExpiryDate', selector: '#expiry-seedLicenseName' }),
  },
  {
    matches: (k) => k.includes('fertilizer'),
    resolve: () => ({
      step: 5,
      field: 'fertilizerLicenseExpiryDate',
      selector: '#expiry-fertilizerLicenseName',
    }),
  },
  {
    matches: (k) => k.includes('document') || k.includes('incorporation') || k.includes('pancard'),
    resolve: (k) => {
      const targetKey = k.includes('pan') ? 'panCertName' : 'incorporationCertName';
      return { step: 5, field: targetKey, selector: `#file-${targetKey}` };
    },
  },
  {
    matches: (k) => k.includes('totalequitysharesallotted'),
    resolve: () => ({
      step: 3,
      field: 'totalEquitySharesAllotted',
      selector: '#fpc-total-equity-shares-allotted',
    }),
  },
  {
    matches: (k) => k.includes('bankifsc'),
    resolve: () => ({ step: 3, field: 'bankAccounts.0.ifscCode', selector: '#bank-ifsc-0' }),
  },
  {
    matches: (k) => k.includes('bankaccount'),
    resolve: () => ({ step: 3, field: 'bankAccounts.0.accountNumber', selector: '#bank-account-0' }),
  },
  {
    matches: (k) => k === 'cin',
    resolve: () => ({ step: 1, field: 'cin', selector: '#fpc-cin' }),
  },
  {
    matches: (k) => k === 'legalname' || k === 'name',
    resolve: () => ({ step: 1, field: 'legalName', selector: '#fpc-legal-name' }),
  },
  {
    matches: (k) => k === 'companypan' || k === 'pan',
    resolve: () => ({ step: 2, field: 'companyPan', selector: '#fpc-company-pan' }),
  },
  {
    matches: (k) => k === 'gstin',
    resolve: () => ({ step: 2, field: 'gstin', selector: '#fpc-gstin' }),
  },
];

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
        message: CIN_CONFLICT_MESSAGE,
      });
    } else if (effectiveStatus === 409 && lowerDetail.includes('pan') && lowerDetail.includes('already registered')) {
      mapped.push({
        step: 2,
        stepTitle: REGISTRATION_STEP_TITLES[2],
        field: 'companyPan',
        selector: '#fpc-company-pan',
        message: PAN_CONFLICT_MESSAGE,
      });
    }
    return mapped;
  }

  const directors = drafts.step4?.directors ?? [];
  const hasDirectors = directors.length > 0;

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

      mapped.push({
        step,
        stepTitle: REGISTRATION_STEP_TITLES[step],
        field: subPath,
        selector: resolveStepFieldSelector(step, segments, directors),
        message,
      });
      continue;
    }

    // 2. Legacy / endpoint-specific keys
    const rule = LEGACY_SERVER_ERROR_RULES.find((entry) => entry.matches(lower));
    if (rule) {
      const target = rule.resolve(lower, hasDirectors);
      mapped.push({
        step: target.step,
        stepTitle: REGISTRATION_STEP_TITLES[target.step],
        field: target.field,
        selector: target.selector,
        message,
      });
    }
  }

  return mapped.sort((a, b) => a.step - b.step);
}
