import {
  getLatestTurnoverRecord,
  normalizeTurnoverInput,
} from '../../../shared/utils/financialYear';
import {
  DEFAULT_FACE_VALUE_PER_SHARE,
  type FinancialInformationFormValues,
} from '../schemas/financialInformation.schema';
import type { FpcFinancialInformationFormData } from '../types';
import { normalizeSavedTurnoverHistory } from './turnoverHistory';

export const FPC_BANK_NAME_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'State Bank of India', label: 'State Bank of India' },
  { value: 'Punjab National Bank', label: 'Punjab National Bank' },
  { value: 'Bank of Baroda', label: 'Bank of Baroda' },
  { value: 'HDFC Bank', label: 'HDFC Bank' },
  { value: 'ICICI Bank', label: 'ICICI Bank' },
  { value: 'Axis Bank', label: 'Axis Bank' },
  { value: 'Canara Bank', label: 'Canara Bank' },
  { value: 'Union Bank of India', label: 'Union Bank of India' },
  { value: 'Odisha Gramya Bank', label: 'Odisha Gramya Bank' },
  { value: 'Jharkhand Rajya Gramin Bank', label: 'Jharkhand Rajya Gramin Bank' },
];

export const FPC_BANK_ACCOUNT_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Savings', label: 'Savings' },
  { value: 'Current', label: 'Current' },
  { value: 'Cash Credit (CC)', label: 'Cash Credit (CC)' },
  { value: 'Overdraft (OD)', label: 'Overdraft (OD)' },
];

export const normalizeIfsc = (value: string | undefined): string =>
  (value ?? '').trim().toUpperCase();

/** A value may be replaced when it is empty or still holds what the lookup wrote. */
export const isAutoReplaceable = (
  current: string | undefined,
  previouslyAuto: string | undefined
): boolean => {
  const value = (current ?? '').trim();
  return value === '' || (previouslyAuto !== undefined && value === previouslyAuto);
};

/** Provider ADDRESS is a locality/state/PIN string; branch name makes it readable. */
export const composeBranchAddress = (branch: string, address: string): string => {
  const cleanAddress = address.replace(/\s*,\s*/g, ', ').trim();
  if (!cleanAddress) return '';

  const cleanBranch = branch.replace(/\s*,\s*/g, ', ').trim();
  if (!cleanBranch || cleanAddress.toUpperCase().startsWith(cleanBranch.toUpperCase())) {
    return cleanAddress;
  }

  return `${cleanBranch}, ${cleanAddress}`;
};

/**
 * Computes whole equity shares allotted from Paid-up Capital and Face Value strings
 * using floor division (`Math.floor(paidUp / faceValue)`).
 */
export function calculateEquityShares(
  paidUpCapital: string | undefined,
  faceValuePerShare: string | undefined
): number {
  const paidUpNum = parseFloat((paidUpCapital ?? '').replace(/[^0-9.]/g, '')) || 0;
  const faceValueNum = parseFloat((faceValuePerShare ?? '').replace(/[^0-9.]/g, '')) || 0;
  return faceValueNum > 0 && paidUpNum > 0 ? Math.floor(paidUpNum / faceValueNum) : 0;
}

/**
 * Maps saved Step 3 draft or FPC details into `FinancialInformationFormValues`, preserving all
 * historical turnover rows and applying defaults only when no value has been saved.
 */
export function buildFinancialInitialValues(
  initialData: Partial<FpcFinancialInformationFormData> | null | undefined,
  isReadOnly: boolean
): FinancialInformationFormValues {
  const defaultBankAccounts = isReadOnly
    ? []
    : [
        {
          id: 'bank-1',
          bankName: '',
          accountNumber: '',
          ifscCode: '',
          branchName: '',
          bankAddress: '',
          accountType: 'Savings',
        },
      ];

  // Preserve ALL previously saved historical financial years without truncating to a fixed 5-year window.
  const { rows: initialTurnoverHistory, latest: latestInitialTurnover } =
    normalizeSavedTurnoverHistory(initialData);

  return {
    authorizedCapital: initialData?.authorizedCapital || '',
    paidUpCapital: initialData?.paidUpCapital || '',
    faceValuePerShare:
      initialData?.faceValuePerShare && initialData.faceValuePerShare.trim() !== ''
        ? initialData.faceValuePerShare
        : DEFAULT_FACE_VALUE_PER_SHARE,
    annualTurnover: normalizeTurnoverInput(
      initialData?.annualTurnover || latestInitialTurnover?.turnover || ''
    ),
    financialYear: initialData?.financialYear || latestInitialTurnover?.financialYear || '',
    turnoverHistory: initialTurnoverHistory,
    shareholders:
      initialData?.shareholders && initialData.shareholders.trim() !== ''
        ? initialData.shareholders
        : '10',
    totalEquitySharesAllotted: initialData?.totalEquitySharesAllotted || '',
    // Legacy drafts predate `bankAddress`; normalising here keeps it a string for
    // validation without forcing the user to touch the field before saving.
    bankAccounts: (initialData?.bankAccounts && initialData.bankAccounts.length > 0
      ? initialData.bankAccounts
      : defaultBankAccounts
    ).map((account) => ({ ...account, bankAddress: account.bankAddress ?? '' })),
    otherIncomeSources: initialData?.otherIncomeSources ?? [],
  };
}

/**
 * Normalizes `turnoverHistory` amounts and syncs legacy top-level `annualTurnover` and
 * `financialYear` from the latest turnover row before draft capture or submission.
 */
export function enrichFinancialSubmissionValues(
  values: FinancialInformationFormValues
): FinancialInformationFormValues {
  const normalizedHistory = (values.turnoverHistory ?? []).map((row) => ({
    ...row,
    turnover: normalizeTurnoverInput(row.turnover),
  }));
  const latestRecord = getLatestTurnoverRecord(normalizedHistory);
  return {
    ...values,
    turnoverHistory: normalizedHistory,
    annualTurnover: latestRecord?.turnover ?? '',
    financialYear: latestRecord?.financialYear ?? '',
  };
}
