import { useRef, useState } from 'react';
import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { IFSC_LOOKUP_ENABLED } from '../../../shared/config/env';
import { ifscSchema } from '../../../shared/validation/schemas';
import { useLazyLookupIfscQuery, type IfscLookupResult } from '../api/ifscApi';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import {
  composeBranchAddress,
  FPC_BANK_NAME_OPTIONS,
  isAutoReplaceable,
  normalizeIfsc,
} from '../utils/financialFormUtils';

/** Values a lookup wrote itself, so a later IFSC change may clear them. */
interface AutoFilledBankFields {
  ifsc: string;
  branchName: string;
  bankAddress: string;
  bankName: string;
}

export interface IfscLookupStatus {
  state: 'idle' | 'loading' | 'success' | 'error';
  message: string;
  matchedIfsc?: string;
}

export interface UseBankIfscLookupArgs {
  isReadOnly: boolean;
  getValues: UseFormGetValues<FinancialInformationFormValues>;
  setValue: UseFormSetValue<FinancialInformationFormValues>;
}

/**
 * Manages asynchronous IFSC branch lookup and non-destructive auto-fill for bank account rows.
 * Lookup state is keyed by stable field array row ID so row deletions never misattribute responses.
 */
export function useBankIfscLookup({
  isReadOnly,
  getValues,
  setValue,
}: UseBankIfscLookupArgs) {
  const [lookupIfsc] = useLazyLookupIfscQuery();
  const ifscRequestRef = useRef<Record<string, number>>({});
  const autoFilledRef = useRef<Record<string, AutoFilledBankFields>>({});
  const [ifscStatus, setIfscStatus] = useState<Record<string, IfscLookupStatus>>({});

  /** Looks up branch details from the IFSC on blur; never blocks manual entry. */
  const requestIfscLookup = async (index: number, fieldId: string) => {
    if (!IFSC_LOOKUP_ENABLED || isReadOnly) return;

    const currentVal = getValues(`bankAccounts.${index}.ifscCode` as const);
    const parsed = ifscSchema.safeParse(currentVal);
    if (!parsed.success) {
      setIfscStatus((prev) => {
        if (!prev[fieldId] || prev[fieldId].state === 'idle') return prev;
        const copy = { ...prev };
        delete copy[fieldId];
        return copy;
      });
      return;
    }

    const ifsc = parsed.data.toUpperCase();

    // Prevent duplicate lookup requests for the same active or completed lookup
    const currentStatus = ifscStatus[fieldId];
    if (currentStatus?.state === 'loading' && currentStatus?.matchedIfsc === ifsc) {
      return;
    }
    if (currentStatus?.state === 'success' && currentStatus?.matchedIfsc === ifsc) {
      return;
    }

    const requestId = (ifscRequestRef.current[fieldId] ?? 0) + 1;
    ifscRequestRef.current[fieldId] = requestId;
    setIfscStatus((prev) => ({
      ...prev,
      [fieldId]: { state: 'loading', message: 'Fetching bank details…', matchedIfsc: ifsc },
    }));

    try {
      const details: IfscLookupResult = await lookupIfsc(ifsc).unwrap();

      // Drop stale responses: a newer lookup started, or the code changed meanwhile.
      if (ifscRequestRef.current[fieldId] !== requestId) return;
      if (normalizeIfsc(getValues(`bankAccounts.${index}.ifscCode` as const)) !== ifsc) return;

      const previous = autoFilledRef.current[fieldId];
      const bankAddress = composeBranchAddress(details.branch, details.address);
      const matchedBank =
        FPC_BANK_NAME_OPTIONS.find(
          (option) => option.value.toLowerCase() === details.bank.toLowerCase()
        )?.value ?? '';

      if (
        isAutoReplaceable(
          getValues(`bankAccounts.${index}.branchName` as const),
          previous?.branchName
        )
      ) {
        setValue(`bankAccounts.${index}.branchName` as const, details.branch, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      if (
        bankAddress &&
        isAutoReplaceable(
          getValues(`bankAccounts.${index}.bankAddress` as const),
          previous?.bankAddress
        )
      ) {
        setValue(`bankAccounts.${index}.bankAddress` as const, bankAddress, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      if (
        matchedBank &&
        isAutoReplaceable(
          getValues(`bankAccounts.${index}.bankName` as const),
          previous?.bankName
        )
      ) {
        setValue(`bankAccounts.${index}.bankName` as const, matchedBank, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      autoFilledRef.current[fieldId] = {
        ifsc,
        branchName: details.branch,
        bankAddress,
        bankName: matchedBank,
      };
      setIfscStatus((prev) => ({
        ...prev,
        [fieldId]: { state: 'success', message: 'Details fetched', matchedIfsc: ifsc },
      }));
    } catch {
      if (ifscRequestRef.current[fieldId] !== requestId) return;
      setIfscStatus((prev) => ({
        ...prev,
        [fieldId]: {
          state: 'error',
          message: 'Unable to fetch details. Please enter manually.',
          matchedIfsc: ifsc,
        },
      }));
    }
  };

  /** A different IFSC means a different branch: drop only auto-filled metadata. */
  const handleIfscChange = (index: number, fieldId: string, nextValue: string) => {
    const cleanNext = normalizeIfsc(nextValue);
    const currentStatus = ifscStatus[fieldId];

    // Immediately clear lookup status if the user changes the IFSC
    if (currentStatus && currentStatus.matchedIfsc !== cleanNext) {
      setIfscStatus((prev) => {
        if (!prev[fieldId] || prev[fieldId].state === 'idle') return prev;
        const copy = { ...prev };
        delete copy[fieldId];
        return copy;
      });
    }

    const previous = autoFilledRef.current[fieldId];
    if (!previous) return;
    if (cleanNext === previous.ifsc) return;

    if ((getValues(`bankAccounts.${index}.branchName` as const) ?? '').trim() === previous.branchName) {
      setValue(`bankAccounts.${index}.branchName` as const, '', {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    if (
      previous.bankAddress &&
      (getValues(`bankAccounts.${index}.bankAddress` as const) ?? '').trim() === previous.bankAddress
    ) {
      setValue(`bankAccounts.${index}.bankAddress` as const, '', {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    if (previous.bankName && (getValues(`bankAccounts.${index}.bankName` as const) ?? '') === previous.bankName) {
      setValue(`bankAccounts.${index}.bankName` as const, '', {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    delete autoFilledRef.current[fieldId];
  };

  return {
    ifscStatus,
    requestIfscLookup,
    handleIfscChange,
  };
}
