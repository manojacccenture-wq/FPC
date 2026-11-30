import React from 'react';
import { Controller, useFieldArray, type UseFormReturn } from 'react-hook-form';
import { Search, Loader2, CheckCircle2, UserCheck, AlertCircle, Plus, Trash2, X } from 'lucide-react';
import { Input, Select, Button, Alert, Card, Badge, DatePicker } from '../../../../shared/components';
import { WizardSectionCard } from '../../../../shared/components/wizard';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';
import { useShareholderFarmerLookup } from '../../hooks/useShareholderFarmerLookup';
import {
  GENDER_OPTIONS,
  SOCIAL_CATEGORY_OPTIONS,
  NOMINEE_RELATIONSHIP_OPTIONS,
} from '../../constants/shareholderOptions';

interface ShareholderPersonalStepFormProps {
  form: UseFormReturn<ShareholderFormValues>;
  readOnly?: boolean;
  onAccountsFetched?: (accounts: Array<{ id: string; bankName: string; maskedAccountNumber: string; ifscCode: string; isPrimary: boolean }>) => void;
}

export const ShareholderPersonalStepForm: React.FC<ShareholderPersonalStepFormProps> = ({
  form,
  readOnly = false,
  onAccountsFetched,
}) => {
  const {
    register,
    control,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const isFarmerLinked = watch('isFarmerLinked');
  const farmerMemberCode = watch('farmerMemberCode') ?? '';
  const maskedAadhaar = watch('maskedAadhaar');
  const nominees = watch('nominees') ?? [];

  const {
    isSearching,
    lookupError,
    inlinePrefetchedMessage,
    toastMessage,
    clearToast,
    lookupFarmer,
    resetLookup,
  } = useShareholderFarmerLookup({
    setValue,
    onAccountsFetched,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'nominees',
  });

  const handleLookupClick = async () => {
    if (!farmerMemberCode.trim()) return;
    await lookupFarmer(farmerMemberCode);
  };

  const handleClearLink = () => {
    resetLookup();
    setValue('farmerMemberCode', '');
  };

  const handlePrimaryChange = (selectedIndex: number) => {
    const updated = nominees.map((nom, idx) => ({
      ...nom,
      isPrimary: idx === selectedIndex,
    }));
    setValue('nominees', updated, { shouldDirty: true });
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span className="text-sm font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearToast}
            className="text-emerald-600 hover:text-emerald-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Lookup Error Alert */}
      {lookupError && (
        <Alert tone="danger">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{lookupError}</span>
          </div>
        </Alert>
      )}

      {/* Section A: Farmer ID Lookup */}
      <WizardSectionCard
        title="Farmer Identity Lookup"
        subtitle="Optional: If this shareholder is already a registered farmer in this FPC, enter their Member Code to prefill demographic and address data."
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            <div className="flex-1 w-full sm:max-w-md">
              <Input
                label="Farmer ID / Member Code"
                placeholder="e.g. FRM-000001"
                disabled={readOnly || isSearching}
                {...register('farmerMemberCode', {
                  onChange: () => {
                    if (isFarmerLinked) {
                      resetLookup();
                    }
                  },
                })}
                helperText="Leave blank if registering a standalone shareholder"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={readOnly || isSearching || !farmerMemberCode.trim()}
                onClick={handleLookupClick}
                className="flex items-center gap-2"
              >
                {isSearching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Lookup</span>
              </Button>
              {isFarmerLinked && !readOnly && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClearLink}
                  className="text-secondary hover:text-red-600"
                >
                  Unlink
                </Button>
              )}
            </div>
          </div>

          {/* Prefetched Badge / Banner */}
          {isFarmerLinked && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-800 text-sm">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span className="font-medium">
                {inlinePrefetchedMessage || 'Farmer details successfully prefetched.'}
              </span>
              <Badge variant="success" className="ml-auto">
                Linked: {farmerMemberCode}
              </Badge>
            </div>
          )}
        </div>
      </WizardSectionCard>

      {/* Section B: Personal Data */}
      <WizardSectionCard
        title="Personal Data"
        subtitle="Primary identity and contact information for the shareholder."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Full Name *"
            placeholder="Enter full name"
            disabled={readOnly}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Controller
            name="socialCategory"
            control={control}
            render={({ field }) => (
              <Select
                label="Social Category *"
                options={SOCIAL_CATEGORY_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                disabled={readOnly}
                error={errors.socialCategory?.message}
                helperText="Required for statutory FPC reporting"
              />
            )}
          />

          <Input
            label="Mobile Number *"
            type="tel"
            maxLength={10}
            placeholder="10-digit mobile number"
            disabled={readOnly}
            error={errors.mobileNumber?.message}
            {...register('mobileNumber')}
          />

          {/* Aadhaar Input or Linked Display */}
          {isFarmerLinked || maskedAadhaar ? (
            <div className="space-y-1">
              <label className="block text-sm font-medium text-primary">Aadhaar</label>
              <div className="flex items-center justify-between p-2.5 bg-neutral-100 border border-neutral-300 rounded-md text-sm">
                <span className="font-mono text-neutral-700">
                  {maskedAadhaar || 'XXXX XXXX ----'}
                </span>
                <Badge variant="neutral">Linked Identity</Badge>
              </div>
              <p className="text-xs text-secondary">Aadhaar encrypted & securely linked</p>
            </div>
          ) : (
            <Input
              label="Aadhaar Number *"
              placeholder="12-digit Aadhaar number"
              maxLength={14}
              disabled={readOnly}
              error={errors.aadhaarNumber?.message}
              {...register('aadhaarNumber')}
              helperText="Encrypted via AES-256-GCM"
            />
          )}

          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Date of Birth *"
                value={field.value ?? ''}
                onDateChange={(_date, dateStr) => field.onChange(dateStr ?? '')}
                disabled={readOnly}
                error={errors.dateOfBirth?.message}
                helperText="DD-MM-YYYY • Minors allowed"
              />
            )}
          />

          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <Select
                label="Gender *"
                options={GENDER_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                disabled={readOnly}
                error={errors.gender?.message}
              />
            )}
          />

          <Input
            label="Occupation"
            placeholder="e.g. Farmer, Agriculture Labour"
            disabled={readOnly}
            error={errors.occupation?.message}
            {...register('occupation')}
          />
        </div>
      </WizardSectionCard>

      {/* Section C: Nominee Details */}
      <WizardSectionCard
        title="Nominee Details"
        subtitle="Nominee designation for equity shares. At least one nominee is required, and exactly one must be designated as Primary."
        headerAction={
          !readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                append({
                  fullName: '',
                  relationship: '',
                  mobileNumber: '',
                  dateOfBirth: '',
                  gender: '',
                  occupation: '',
                  aadhaarNumber: '',
                  isPrimary: false,
                })
              }
              className="flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Nominee</span>
            </Button>
          )
        }
      >
        {errors.nominees?.message && (
          <Alert tone="danger" className="mb-4">
            {errors.nominees.message}
          </Alert>
        )}

        <div className="space-y-4">
          {fields.map((fieldItem, index) => {
            const nomineeError = errors.nominees?.[index];
            const isSingleNominee = fields.length === 1;
            const currentIsPrimary = isSingleNominee ? true : Boolean(nominees[index]?.isPrimary);

            return (
              <Card key={fieldItem.id} className="p-4 bg-neutral-50/50 border border-neutral-200">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-200">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm text-primary">
                      Nominee #{index + 1}
                    </span>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="primaryNomineeRadio"
                        checked={currentIsPrimary}
                        disabled={readOnly || isSingleNominee}
                        onChange={() => handlePrimaryChange(index)}
                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-neutral-300"
                      />
                      <span className="text-xs font-medium text-neutral-700">
                        {currentIsPrimary ? (
                          <Badge variant="success">Primary Nominee</Badge>
                        ) : (
                          'Set as Primary'
                        )}
                      </span>
                    </label>
                  </div>

                  {!readOnly && fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(index)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 p-1.5 h-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Nominee Name *"
                    placeholder="Full name of nominee"
                    disabled={readOnly}
                    error={nomineeError?.fullName?.message}
                    {...register(`nominees.${index}.fullName`)}
                  />

                  <Controller
                    name={`nominees.${index}.relationship`}
                    control={control}
                    render={({ field }) => (
                      <Select
                        label="Relationship *"
                        options={NOMINEE_RELATIONSHIP_OPTIONS}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        disabled={readOnly}
                        error={nomineeError?.relationship?.message}
                      />
                    )}
                  />

                  <Input
                    label="Nominee Mobile"
                    type="tel"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    disabled={readOnly}
                    error={nomineeError?.mobileNumber?.message}
                    {...register(`nominees.${index}.mobileNumber`)}
                  />

                  <Controller
                    name={`nominees.${index}.dateOfBirth`}
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        label="Nominee Date of Birth"
                        value={field.value ?? ''}
                        onDateChange={(_date, dateStr) => field.onChange(dateStr ?? '')}
                        disabled={readOnly}
                        error={nomineeError?.dateOfBirth?.message}
                        helperText="Minors allowed"
                      />
                    )}
                  />

                  <Controller
                    name={`nominees.${index}.gender`}
                    control={control}
                    render={({ field }) => (
                      <Select
                        label="Nominee Gender"
                        options={GENDER_OPTIONS}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        disabled={readOnly}
                      />
                    )}
                  />

                  <Input
                    label="Nominee Aadhaar"
                    placeholder="12-digit Aadhaar (optional)"
                    maxLength={14}
                    disabled={readOnly}
                    error={nomineeError?.aadhaarNumber?.message}
                    {...register(`nominees.${index}.aadhaarNumber`)}
                  />

                  <Input
                    label="Nominee Occupation"
                    placeholder="Occupation (optional)"
                    disabled={readOnly}
                    {...register(`nominees.${index}.occupation`)}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </WizardSectionCard>
    </div>
  );
};
