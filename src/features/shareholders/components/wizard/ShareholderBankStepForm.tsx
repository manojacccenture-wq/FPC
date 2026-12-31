import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Building2, Check, CreditCard } from 'lucide-react';
import { Input, Card, Badge, Button } from '../../../../shared/components';
import { WizardSectionCard } from '../../../../shared/components/wizard';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';

export interface PersonBankAccountOption {
  id: string;
  bankName: string;
  maskedAccountNumber: string;
  ifscCode: string;
  isPrimary: boolean;
}

interface ShareholderBankStepFormProps {
  form: UseFormReturn<ShareholderFormValues>;
  existingAccounts?: PersonBankAccountOption[];
  readOnly?: boolean;
}

export const ShareholderBankStepForm: React.FC<ShareholderBankStepFormProps> = ({
  form,
  existingAccounts = [],
  readOnly = false,
}) => {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const selectedBankAccountId = watch('selectedBankAccountId');
  const maskedAccountNumber = watch('maskedAccountNumber');

  const handleSelectAccount = (acc: PersonBankAccountOption) => {
    if (readOnly) return;
    setValue('selectedBankAccountId', acc.id, { shouldDirty: true });
    setValue('bankName', acc.bankName, { shouldDirty: true });
    setValue('maskedAccountNumber', acc.maskedAccountNumber, { shouldDirty: true });
    setValue('ifscCode', acc.ifscCode, { shouldDirty: true });
  };

  const handleClearSelectedAccount = () => {
    if (readOnly) return;
    setValue('selectedBankAccountId', null, { shouldDirty: true });
    setValue('bankName', '', { shouldDirty: true });
    setValue('accountNumber', '', { shouldDirty: true });
    setValue('maskedAccountNumber', '', { shouldDirty: true });
    setValue('ifscCode', '', { shouldDirty: true });
  };

  return (
    <div className="space-y-6">
      {/* Existing Person Accounts (1-Click Picker) */}
      {existingAccounts.length > 0 && (
        <WizardSectionCard
          title="Existing Linked Bank Accounts"
          subtitle="The member identity has bank accounts on file. Select one to use for this shareholder record or enter a new one below."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {existingAccounts.map((acc) => {
              const isSelected = selectedBankAccountId === acc.id;
              return (
                <Card
                  key={acc.id}
                  onClick={() => handleSelectAccount(acc)}
                  className={`p-4 cursor-pointer transition-all border-2 ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/40 shadow-sm'
                      : 'border-neutral-200 hover:border-neutral-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${isSelected ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm text-primary">{acc.bankName}</h4>
                        <p className="text-xs text-secondary font-mono mt-0.5">
                          A/C: {acc.maskedAccountNumber}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {acc.isPrimary && <Badge variant="neutral">Primary</Badge>}
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-neutral-100 flex items-center justify-between text-xs text-secondary">
                    <span>IFSC: <span className="font-mono font-medium text-neutral-700">{acc.ifscCode}</span></span>
                    {isSelected && <span className="text-emerald-700 font-medium">Selected for shareholding</span>}
                  </div>
                </Card>
              );
            })}
          </div>

          {selectedBankAccountId && !readOnly && (
            <div className="mt-3 flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleClearSelectedAccount}
                className="h-auto p-0 min-w-0 text-xs text-secondary hover:text-primary hover:bg-transparent underline"
              >
                Clear selection and enter a different bank account
              </Button>
            </div>
          )}
        </WizardSectionCard>
      )}

      {/* Manual Bank Account Inputs */}
      <WizardSectionCard
        title={selectedBankAccountId ? 'Selected Bank Account Details' : 'Bank Account Details'}
        subtitle="Commercial or cooperative bank account for dividend distributions and member identity."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="Bank Name *"
            placeholder="e.g. State Bank of India"
            disabled={readOnly || Boolean(selectedBankAccountId)}
            error={errors.bankName?.message}
            {...register('bankName')}
          />

          {selectedBankAccountId ? (
            <div className="space-y-1">
              <label className="block text-sm font-medium text-primary">Account Number *</label>
              <div className="flex items-center gap-2 p-2.5 bg-neutral-100 border border-neutral-300 rounded-md text-sm font-mono">
                <CreditCard className="w-4 h-4 text-neutral-500" />
                <span>{maskedAccountNumber || '**** **** ****'}</span>
              </div>
              <p className="text-xs text-secondary">Pre-verified bank account</p>
            </div>
          ) : (
            <Input
              label="Account Number *"
              placeholder="9 to 18-digit account number"
              maxLength={18}
              disabled={readOnly}
              error={errors.accountNumber?.message}
              {...register('accountNumber')}
              helperText="Encrypted via AES-256-GCM"
            />
          )}

          <Input
            label="IFSC Code *"
            placeholder="e.g. SBIN0001234"
            maxLength={11}
            disabled={readOnly || Boolean(selectedBankAccountId)}
            error={errors.ifscCode?.message}
            {...register('ifscCode', {
              onChange: (e) => {
                setValue('ifscCode', e.target.value.toUpperCase());
              },
            })}
            helperText="11 characters (e.g. SBIN0001234)"
          />
        </div>
      </WizardSectionCard>
    </div>
  );
};
