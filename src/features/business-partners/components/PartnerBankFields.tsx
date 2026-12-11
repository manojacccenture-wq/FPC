import React, { useRef, useState } from 'react';
import {
  type FieldErrors,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { FormField, Input, Select } from '../../../shared/components';
import { useLazyLookupIfscQuery, type IfscLookupResult } from '../../../shared/api/external/ifscApi';
import { IFSC_LOOKUP_ENABLED } from '../../../shared/config/env';
import { ifscSchema } from '../../../shared/validation/schemas';
import { BANK_ACCOUNT_TYPE_OPTIONS } from '../constants/partnerOptions';

interface PartnerBankFieldsProps<T extends FieldValues> {
  register: UseFormRegister<T>;
  setValue: UseFormSetValue<T>;
  getValues: UseFormGetValues<T>;
  errors: FieldErrors<T>;
  disabled?: boolean;
}

type IfscLookupStatus =
  | { state: 'idle' }
  | { state: 'loading'; matchedIfsc: string }
  | { state: 'success'; matchedIfsc: string }
  | { state: 'error'; matchedIfsc: string; message: string };

interface AutoFilledBankFields {
  ifsc: string;
  bankName: string;
  branchName: string;
}

const normalizeIfsc = (value: unknown): string =>
  typeof value === 'string' ? value.trim().toUpperCase() : '';

const isAutoReplaceable = (currentValue: unknown, previousAutoFilled?: string): boolean => {
  const current = typeof currentValue === 'string' ? currentValue.trim() : '';
  return current.length === 0 || (Boolean(previousAutoFilled) && current === previousAutoFilled);
};

export function PartnerBankFields<T extends FieldValues>({
  register,
  setValue,
  getValues,
  errors,
  disabled = false,
}: PartnerBankFieldsProps<T>) {
  const err = errors as Record<string, { message?: string } | undefined>;
  const [lookupIfsc] = useLazyLookupIfscQuery();
  const requestIdRef = useRef(0);
  const autoFilledRef = useRef<AutoFilledBankFields | null>(null);
  const [ifscStatus, setIfscStatus] = useState<IfscLookupStatus>({ state: 'idle' });

  const ifscField = register('ifscCode' as Path<T>);

  const handleIfscChange = (nextValue: string) => {
    const cleanNext = normalizeIfsc(nextValue);

    if (ifscStatus.state !== 'idle' && ifscStatus.matchedIfsc !== cleanNext) {
      setIfscStatus({ state: 'idle' });
    }

    const previous = autoFilledRef.current;
    if (!previous || cleanNext === previous.ifsc) return;

    if (
      previous.bankName &&
      String(getValues('bankName' as Path<T>) ?? '').trim() === previous.bankName
    ) {
      setValue('bankName' as Path<T>, '' as PathValue<T, Path<T>>, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    if (
      previous.branchName &&
      String(getValues('branchName' as Path<T>) ?? '').trim() === previous.branchName
    ) {
      setValue('branchName' as Path<T>, '' as PathValue<T, Path<T>>, {
        shouldDirty: true,
      });
    }

    autoFilledRef.current = null;
  };

  const requestIfscLookup = async () => {
    if (!IFSC_LOOKUP_ENABLED || disabled) return;

    const currentVal = getValues('ifscCode' as Path<T>);
    const parsed = ifscSchema.safeParse(currentVal);
    if (!parsed.success) {
      if (ifscStatus.state !== 'idle') {
        setIfscStatus({ state: 'idle' });
      }
      return;
    }

    const ifsc = parsed.data.toUpperCase();
    if (
      (ifscStatus.state === 'loading' || ifscStatus.state === 'success') &&
      ifscStatus.matchedIfsc === ifsc
    ) {
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIfscStatus({ state: 'loading', matchedIfsc: ifsc });

    try {
      const details: IfscLookupResult = await lookupIfsc(ifsc).unwrap();

      if (requestIdRef.current !== requestId) return;
      if (normalizeIfsc(getValues('ifscCode' as Path<T>)) !== ifsc) return;

      const previous = autoFilledRef.current;

      if (
        details.bank &&
        isAutoReplaceable(getValues('bankName' as Path<T>), previous?.bankName)
      ) {
        setValue('bankName' as Path<T>, details.bank as PathValue<T, Path<T>>, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      if (
        details.branch &&
        isAutoReplaceable(getValues('branchName' as Path<T>), previous?.branchName)
      ) {
        setValue('branchName' as Path<T>, details.branch as PathValue<T, Path<T>>, {
          shouldDirty: true,
        });
      }

      autoFilledRef.current = {
        ifsc,
        bankName: details.bank,
        branchName: details.branch,
      };
      setIfscStatus({ state: 'success', matchedIfsc: ifsc });
    } catch {
      if (requestIdRef.current !== requestId) return;
      setIfscStatus({
        state: 'error',
        matchedIfsc: ifsc,
        message: 'Unable to fetch details. Please enter manually.',
      });
    }
  };

  let ifscHelperText: React.ReactNode = undefined;
  let ifscTrailingIcon: React.ReactNode = undefined;

  if (IFSC_LOOKUP_ENABLED && !disabled) {
    if (ifscStatus.state === 'loading') {
      ifscTrailingIcon = <Loader2 className="w-4 h-4 animate-spin text-brand" />;
      ifscHelperText = (
        <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 font-medium">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-brand shrink-0" />
          Fetching bank details…
        </span>
      );
    } else if (ifscStatus.state === 'success') {
      ifscTrailingIcon = <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      ifscHelperText = (
        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Details fetched
        </span>
      );
    } else if (ifscStatus.state === 'error') {
      ifscTrailingIcon = <AlertCircle className="w-4 h-4 text-amber-600" />;
      ifscHelperText = (
        <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-medium">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          {ifscStatus.message}
        </span>
      );
    } else {
      ifscHelperText = 'Bank and branch details are filled in automatically when available.';
    }
  }

  return (
    <div className="pt-4 border-t border-slate-100 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Primary Bank Account</h3>
        <p className="text-xs text-slate-500">
          Required for settlements. Account numbers are encrypted at rest and masked in listings.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField label="Account holder name" required error={err.accountHolderName?.message}>
          <Input
            {...register('accountHolderName' as Path<T>)}
            placeholder="Registered business account holder"
            disabled={disabled}
            error={Boolean(err.accountHolderName)}
          />
        </FormField>

        <FormField label="Bank account number" required error={err.accountNumber?.message}>
          <Input
            {...register('accountNumber' as Path<T>)}
            placeholder="Enter bank account number (9–18 digits)"
            inputMode="numeric"
            maxLength={18}
            disabled={disabled}
            error={Boolean(err.accountNumber)}
          />
        </FormField>

        <FormField label="Bank name" required error={err.bankName?.message}>
          <Input
            {...register('bankName' as Path<T>)}
            placeholder="e.g. State Bank of India"
            disabled={disabled}
            error={Boolean(err.bankName)}
          />
        </FormField>

        <FormField
          label="IFSC code"
          required
          error={err.ifscCode?.message}
          helperText={ifscHelperText}
        >
          <Input
            {...ifscField}
            placeholder="e.g. SBIN0000094"
            maxLength={11}
            className="uppercase"
            disabled={disabled}
            trailingIcon={ifscTrailingIcon}
            error={Boolean(err.ifscCode)}
            onChange={(event) => {
              event.target.value = event.target.value.toUpperCase();
              handleIfscChange(event.target.value);
              void ifscField.onChange(event);
            }}
            onBlur={(event) => {
              void ifscField.onBlur(event);
              void requestIfscLookup();
            }}
          />
        </FormField>

        <FormField label="Branch name" error={err.branchName?.message}>
          <Input
            {...register('branchName' as Path<T>)}
            placeholder="Optional branch"
            disabled={disabled}
          />
        </FormField>

        <FormField label="Account type" error={err.accountType?.message}>
          <Select {...register('accountType' as Path<T>)} disabled={disabled}>
            {BANK_ACCOUNT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
    </div>
  );
}
