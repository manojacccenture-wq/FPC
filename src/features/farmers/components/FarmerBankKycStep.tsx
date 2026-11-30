import React from 'react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import { Landmark, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Card, Checkbox, Input } from '../../../shared/components';
import { MemberBankAccountsSection } from '../../identity/components/MemberBankAccountsSection';
import { useLazyLookupIfscQuery } from '../../onboarding/api/ifscApi';
import {
  FARMER_BANK_ACCOUNT_TYPE,
  FARMER_CONSENT_HELPER_TEXT,
  FARMER_CONSENT_LABEL,
  FARMER_CONSENT_REQUIRED_MESSAGE,
  createEmptyBankAccountRow,
} from '../schemas/farmerBankKyc.schema';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';

export interface FarmerBankKycStepProps {
  /** Page-owned Profile & Contact form instance so rows survive step navigation. */
  form: UseFormReturn<FarmerStepOneFormValues>;
  personId: string | null;
  primaryBankAccountId: string | null;
  onSelectBankAccount: (bankAccountId: string | null) => void;
  defaultHolderName?: string;
  canRevealPii: boolean;
  readOnly?: boolean;
}

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/**
 * Bank & KYC step: person-owned saved accounts (masked, audited reveal) plus
 * one or more new account rows owned by a React Hook Form field array.
 *
 * New rows are persisted when the user leaves the step, so a reload never loses
 * an already-created account and the Review step can show real masked rows.
 */
export const FarmerBankKycStep: React.FC<FarmerBankKycStepProps> = ({
  form,
  personId,
  primaryBankAccountId,
  onSelectBankAccount,
  defaultHolderName = '',
  canRevealPii,
  readOnly = false,
}) => {
  const {
    control,
    register,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = form;

  const { fields, append, remove } = useFieldArray({ control, name: 'accounts' });
  const [lookupIfsc, { isFetching: isLookingUpIfsc }] = useLazyLookupIfscQuery();
  const consentAccepted = watch('consentAccepted');
  const accountsError = (errors.accounts as { message?: string } | undefined)?.message;
  const consentError = errors.consentAccepted?.message;

  const handleIfscBlur = async (index: number) => {
    const code = getValues(`accounts.${index}.ifscCode`).trim().toUpperCase();
    if (!IFSC_PATTERN.test(code)) return;
    try {
      const details = await lookupIfsc(code).unwrap();
      if (details.bank) {
        setValue(`accounts.${index}.bankName`, details.bank, { shouldDirty: true, shouldValidate: true });
      }
      if (details.branch) {
        setValue(`accounts.${index}.branchName`, details.branch, { shouldDirty: true });
      }
    } catch {
      // Branch details are optional; manual entry stays available.
    }
  };

  return (
    <div className="space-y-6">
      <MemberBankAccountsSection
        personId={personId}
        selectedBankAccountId={primaryBankAccountId}
        onSelectBankAccount={onSelectBankAccount}
        defaultHolderName={defaultHolderName}
        canRevealPii={canRevealPii}
        readOnly={readOnly}
        title="Saved Bank Accounts"
        hideAddForm
      />

      <div className="pt-4 border-t border-neutral-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#0F4C36]" />
            <div>
              <h3 className="text-sm font-semibold text-primary">New Bank Accounts</h3>
              <p className="text-xs text-secondary">
                Account numbers are encrypted before storage and always shown masked.
              </p>
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => append(createEmptyBankAccountRow(defaultHolderName))}
            >
              Add Another Bank Account
            </Button>
          )}
        </div>

        {accountsError && (
          <Alert tone="danger" variant="soft" size="sm">
            {accountsError}
          </Alert>
        )}

        {fields.length === 0 ? (
          <Alert tone="info" variant="soft" size="sm">
            {primaryBankAccountId
              ? 'A saved account is already selected as the primary account. Add another account above if required.'
              : 'Add at least one bank account, then select the account payments should use.'}
          </Alert>
        ) : (
          <div className="space-y-4">
            {fields.map((field, index) => {
              const rowErrors = errors.accounts?.[index];
              const accountNumberField = register(`accounts.${index}.accountNumber`);
              const ifscField = register(`accounts.${index}.ifscCode`);

              return (
                <Card key={field.id} className="p-4 border border-neutral-200 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-secondary">
                      Bank Account {index + 1}
                    </h4>
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="text-danger hover:text-danger"
                        aria-label={`Remove bank account ${index + 1}`}
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                      label="Bank Name"
                      required
                      disabled={readOnly}
                      placeholder="Bank name"
                      error={rowErrors?.bankName?.message}
                      {...register(`accounts.${index}.bankName`)}
                    />
                    <Input
                      label="Account Number"
                      required
                      disabled={readOnly}
                      placeholder="9–18 digit account number"
                      inputMode="numeric"
                      autoComplete="off"
                      error={rowErrors?.accountNumber?.message}
                      {...accountNumberField}
                      onChange={(event) => {
                        event.target.value = event.target.value.replace(/\D/g, '');
                        void accountNumberField.onChange(event);
                      }}
                    />
                    <Input
                      label="IFSC Code"
                      required
                      disabled={readOnly}
                      placeholder="SBIN0002054"
                      autoComplete="off"
                      className="uppercase"
                      helperText={isLookingUpIfsc ? 'Looking up IFSC details...' : 'Auto-fills bank and branch'}
                      error={rowErrors?.ifscCode?.message}
                      {...ifscField}
                      onChange={(event) => {
                        event.target.value = event.target.value.toUpperCase();
                        void ifscField.onChange(event);
                      }}
                      onBlur={(event) => {
                        void ifscField.onBlur(event);
                        void handleIfscBlur(index);
                      }}
                    />
                    <Input
                      label="Branch Name"
                      disabled={readOnly}
                      placeholder="Branch name"
                      error={rowErrors?.branchName?.message}
                      {...register(`accounts.${index}.branchName`)}
                    />
                    <Input
                      label="Account Type"
                      disabled
                      value={FARMER_BANK_ACCOUNT_TYPE}
                      helperText="Current accounts are used for farmer payouts."
                    />
                    <Input
                      label="Account Holder Name"
                      required
                      disabled={readOnly}
                      placeholder="As printed in the passbook"
                      error={rowErrors?.accountHolderName?.message}
                      {...register(`accounts.${index}.accountHolderName`)}
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Card className="p-4 border border-neutral-200 space-y-2">
        <Checkbox
          id="farmer-consent"
          label={FARMER_CONSENT_LABEL}
          disabled={readOnly}
          checked={consentAccepted}
          onChange={(event) =>
            setValue('consentAccepted', event.target.checked, { shouldDirty: true, shouldValidate: true })
          }
        />
        <p className="text-xs text-secondary">{FARMER_CONSENT_HELPER_TEXT}</p>
        {consentError && (
          <p className="text-xs text-danger" role="alert">
            {consentError || FARMER_CONSENT_REQUIRED_MESSAGE}
          </p>
        )}
      </Card>
    </div>
  );
};

export default FarmerBankKycStep;
