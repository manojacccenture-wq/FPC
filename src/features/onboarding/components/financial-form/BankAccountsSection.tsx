import React from 'react';
import {
  Controller,
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { AlertCircle, CheckCircle2, ChevronRight, Loader2, Plus } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Input } from '../../../../shared/components/Input';
import { Select } from '../../../../shared/components/Select';
import { IFSC_LOOKUP_ENABLED } from '../../../../shared/config/env';
import { bankAccountGuidance } from '../../constants/fieldGuidance';
import { useBankIfscLookup, type IfscLookupStatus } from '../../hooks/useBankIfscLookup';
import type { FinancialInformationFormValues } from '../../schemas/financialInformation.schema';
import {
  FPC_BANK_ACCOUNT_TYPE_OPTIONS,
  FPC_BANK_NAME_OPTIONS,
} from '../../utils/financialFormUtils';

export interface BankAccountsSectionProps {
  control: Control<FinancialInformationFormValues>;
  register: UseFormRegister<FinancialInformationFormValues>;
  getValues: UseFormGetValues<FinancialInformationFormValues>;
  setValue: UseFormSetValue<FinancialInformationFormValues>;
  errors: FieldErrors<FinancialInformationFormValues>;
  isReadOnly?: boolean;
}

function getIfscLookupFeedback(status: IfscLookupStatus | undefined): {
  trailingIcon: React.ReactNode;
  helperText: React.ReactNode;
} {
  if (status?.state === 'loading') {
    return {
      trailingIcon: <Loader2 className="w-4 h-4 animate-spin text-brand" />,
      helperText: (
        <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 font-medium">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-brand shrink-0" />
          Fetching bank details…
        </span>
      ),
    };
  }
  if (status?.state === 'success') {
    return {
      trailingIcon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
      helperText: (
        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Details fetched
        </span>
      ),
    };
  }
  if (status?.state === 'error') {
    return {
      trailingIcon: <AlertCircle className="w-4 h-4 text-amber-600" />,
      helperText: (
        <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-medium">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          {status.message || 'Unable to fetch details. Please enter manually.'}
        </span>
      ),
    };
  }
  return {
    trailingIcon: undefined,
    helperText: 'Branch details are filled in automatically when available.',
  };
}

/**
 * Repeatable bank accounts section with IFSC branch auto-fill, validation errors,
 * add/delete controls, and read-only rendering support.
 */
export const BankAccountsSection: React.FC<BankAccountsSectionProps> = ({
  control,
  register,
  getValues,
  setValue,
  errors,
  isReadOnly = false,
}) => {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'bankAccounts',
  });

  const { ifscStatus, requestIfscLookup, handleIfscChange } = useBankIfscLookup({
    isReadOnly,
    getValues,
    setValue,
  });

  const handleAddBankAccount = () => {
    append({
      id: `bank-${Date.now()}`,
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      branchName: '',
      bankAddress: '',
      accountType: 'Current',
    });
  };

  return (
    <div className="space-y-4 pt-2">
      <h4 className="font-semibold text-primary">Primary bank account details</h4>

      {fields.length === 0 && isReadOnly && (
        <p className="text-xs text-secondary italic">No bank accounts recorded.</p>
      )}

      {fields.map((field, index) => {
        const accountErrors = errors.bankAccounts?.[index];

        return (
          <div
            key={field.id}
            className="rounded-2xl border border-neutral-200/80 p-5 sm:p-6 bg-white space-y-4 shadow-2xs"
          >
            {fields.length > 1 && (
              <div className="flex items-center justify-between pb-1 border-b border-neutral-100">
                <span className="text-xs font-semibold text-secondary">
                  Bank Account #{index + 1}
                </span>
                {!isReadOnly && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => remove(index)}
                    className="h-7 px-4 rounded-lg text-xs font-semibold bg-[#8B2323] hover:bg-[#721C1C] text-white shadow-2xs"
                  >
                    Delete
                  </Button>
                )}
              </div>
            )}

            {/* Bank Row 1: Bank Name & Account Number */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <Controller
                control={control}
                name={`bankAccounts.${index}.bankName`}
                render={({ field: bankField }) => (
                  <Select
                    id={`bank-name-${index}`}
                    guidance={bankAccountGuidance.bankName}
                    label="Bank name *"
                    required
                    disabled={isReadOnly}
                    options={FPC_BANK_NAME_OPTIONS}
                    placeholder="Select bank"
                    trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                    error={accountErrors?.bankName?.message}
                    value={bankField.value}
                    onChange={(e) => bankField.onChange(e.target.value)}
                    onBlur={bankField.onBlur}
                  />
                )}
              />
              <Input
                id={`bank-account-${index}`}
                guidance={bankAccountGuidance.accountNumber}
                label="Account number *"
                required
                disabled={isReadOnly}
                placeholder="Enter account number"
                error={accountErrors?.accountNumber?.message}
                {...register(`bankAccounts.${index}.accountNumber`)}
              />
            </div>

            {/* Bank Row 2: IFSC code & Branch name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <Controller
                control={control}
                name={`bankAccounts.${index}.ifscCode`}
                render={({ field: ifscField }) => {
                  const feedback =
                    IFSC_LOOKUP_ENABLED && !isReadOnly
                      ? getIfscLookupFeedback(ifscStatus[field.id])
                      : { trailingIcon: undefined, helperText: undefined };

                  return (
                    <Input
                      id={`bank-ifsc-${index}`}
                      guidance={bankAccountGuidance.ifscCode}
                      label="IFSC code *"
                      required
                      disabled={isReadOnly}
                      placeholder="Enter IFSC code"
                      trailingIcon={feedback.trailingIcon}
                      helperText={feedback.helperText}
                      error={accountErrors?.ifscCode?.message}
                      value={ifscField.value}
                      onChange={(event) => {
                        handleIfscChange(index, field.id, event.target.value);
                        ifscField.onChange(event.target.value);
                      }}
                      onBlur={() => {
                        ifscField.onBlur();
                        void requestIfscLookup(index, field.id);
                      }}
                    />
                  );
                }}
              />
              <Input
                id={`bank-branch-${index}`}
                guidance={bankAccountGuidance.branchName}
                label="Branch name *"
                required
                disabled={isReadOnly}
                placeholder="Enter branch name"
                error={accountErrors?.branchName?.message}
                {...register(`bankAccounts.${index}.branchName`)}
              />
            </div>

            {/* Bank Row 3: Bank address (auto-filled from IFSC, always editable) */}
            <div>
              <Input
                id={`bank-address-${index}`}
                guidance={bankAccountGuidance.bankAddress}
                label="Bank address"
                disabled={isReadOnly}
                placeholder="Enter the bank branch address"
                helperText="Optional. Filled in automatically from the IFSC code when the branch details are available."
                error={accountErrors?.bankAddress?.message}
                {...register(`bankAccounts.${index}.bankAddress`)}
              />
            </div>

            {/* Bank Row 4: Account type (full-width) */}
            <div>
              <Controller
                control={control}
                name={`bankAccounts.${index}.accountType`}
                render={({ field: accountTypeField }) => (
                  <Select
                    id={`bank-type-${index}`}
                    guidance={bankAccountGuidance.accountType}
                    label="Account type *"
                    required
                    disabled={isReadOnly}
                    options={FPC_BANK_ACCOUNT_TYPE_OPTIONS}
                    trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                    error={accountErrors?.accountType?.message}
                    value={accountTypeField.value}
                    onChange={(e) => accountTypeField.onChange(e.target.value)}
                    onBlur={accountTypeField.onBlur}
                  />
                )}
              />
            </div>
          </div>
        );
      })}

      {/* Add Bank Account Dashed Button */}
      {!isReadOnly && (
        <Button
          id="fpc-add-bank-account"
          type="button"
          onClick={handleAddBankAccount}
          className="w-full py-3.5 px-4 rounded-xl border border-dashed border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50/50 text-secondary hover:text-primary text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          <span> Add Bank Account</span>
        </Button>
      )}
    </div>
  );
};
