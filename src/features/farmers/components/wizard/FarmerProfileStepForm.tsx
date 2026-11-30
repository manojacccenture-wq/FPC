import type { FC } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Button, DatePicker, Input, Select } from '../../../../shared/components';
import { IdentityLookupBanner, type IdentityLookupMatch } from '../../../../shared/components/identity';
import { RevealablePiiField } from '../../../../shared/components/security';
import { useStepValidationTarget } from '../../../../shared/forms/wizard/useStepValidationTarget';
import type { WizardValidationError, WizardValidationTarget } from '../../../../shared/forms/wizard/types';
import type { FarmerStepOneFormValues } from '../../schemas/farmerProfile.schema';
import { GENDER_OPTIONS, SOCIAL_CATEGORY_OPTIONS } from '../../constants/farmerOptions';
import { farmerFieldGuidance } from '../../constants/farmerFieldGuidance';
import { getStartOfToday } from '../../../../shared/utils/date';
import { FarmerBankKycStep } from '../FarmerBankKycStep';

export type FarmerProfileSectionFocus = 'identity' | 'bank' | null;

export interface FarmerProfileStepFormProps {
  /** Page-owned Profile & Contact form (identity + bank accounts + consent). */
  form: UseFormReturn<FarmerStepOneFormValues>;
  isEditMode: boolean;
  farmerId?: string | null;
  personId?: string | null;
  maskedAadhaarDisplay?: string;
  canRevealPii: boolean;
  onRevealAadhaar?: () => Promise<string>;
  lookupStatus: 'idle' | 'searching' | 'no_match' | 'matched' | 'linked' | 'error';
  lookupMatches: IdentityLookupMatch[];
  linkedPerson: IdentityLookupMatch | null;
  onSelectCandidate: (candidate: IdentityLookupMatch) => void;
  onUnlinkCandidate: () => void;
  onConfirmDistinct: () => void;
  onLookupIdentity: (name: string, mobile: string, aadhaar: string) => void;
  primaryBankAccountId: string | null;
  onSelectBankAccount: (bankAccountId: string | null) => void;
  stepErrors?: WizardValidationError[];
  validationTarget?: WizardValidationTarget | null;
  isApproved?: boolean;
  /** Section the user asked to edit from the review step. */
  sectionFocus?: FarmerProfileSectionFocus;
  onSectionFocusHandled?: () => void;
}

const MAX_DATE_OF_BIRTH = getStartOfToday();

export const FarmerProfileStepForm: FC<FarmerProfileStepFormProps> = ({
  form,
  isEditMode,
  farmerId,
  personId,
  maskedAadhaarDisplay = 'XXXX XXXX ----',
  canRevealPii,
  onRevealAadhaar,
  lookupStatus,
  lookupMatches,
  linkedPerson,
  onSelectCandidate,
  onUnlinkCandidate,
  onConfirmDistinct,
  onLookupIdentity,
  primaryBankAccountId,
  onSelectBankAccount,
  stepErrors,
  validationTarget,
  isApproved = false,
  sectionFocus = null,
  onSectionFocusHandled,
}) => {
  const {
    register,
    control,
    getValues,
    setError,
    formState: { errors },
  } = form;

  useStepValidationTarget(1, setError, stepErrors, validationTarget);

  const fullName = useWatch({ control, name: 'fullName' }) ?? '';

  const attachBankSection = (element: HTMLDivElement | null) => {
    if (!element || sectionFocus !== 'bank') return;
    window.requestAnimationFrame(() => {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    onSectionFocusHandled?.();
  };

  const triggerLookup = () => {
    if (!isEditMode) return;
    const vals = getValues();
    onLookupIdentity(vals.fullName, vals.mobileNumber, vals.aadhaarNumber);
  };

  return (
    <div className="space-y-6">
      {isEditMode && (
        <IdentityLookupBanner
          status={lookupStatus}
          matches={lookupMatches}
          linkedPerson={linkedPerson}
          onSelectMatch={onSelectCandidate}
          onUnlink={onUnlinkCandidate}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        <Input
          id="farmer-full-name"
          guidance={farmerFieldGuidance.fullName}
          label="Farmer name *"
          required
          placeholder="Ramesh Chandra Patel"
          helperText="Full legal name as per government ID"
          error={errors.fullName?.message}
          {...register('fullName')}
          onBlur={isEditMode ? triggerLookup : undefined}
        />

        <Controller
          name="gender"
          control={control}
          render={({ field }) => (
            <Select
              id="farmer-gender"
              guidance={farmerFieldGuidance.gender}
              label="Gender"
              options={GENDER_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.gender?.message}
            />
          )}
        />

        <Controller
          name="socialCategory"
          control={control}
          render={({ field }) => (
            <Select
              id="farmer-social-category"
              guidance={farmerFieldGuidance.socialCategory}
              label="Social Category"
              options={SOCIAL_CATEGORY_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.socialCategory?.message}
            />
          )}
        />

        <Input
          id="farmer-mobile-number"
          guidance={farmerFieldGuidance.mobileNumber}
          label="Mobile number *"
          required
          placeholder="10-digit mobile"
          helperText="10 digits"
          error={errors.mobileNumber?.message}
          {...register('mobileNumber')}
          onBlur={isEditMode ? triggerLookup : undefined}
        />

        {isEditMode && personId && onRevealAadhaar ? (
          <RevealablePiiField
            recordKey={`farmer:${farmerId}:aadhaar`}
            label="Aadhaar"
            maskedValue={maskedAadhaarDisplay}
            canReveal={canRevealPii}
            helperText="12 digits · masked for privacy"
            onReveal={onRevealAadhaar}
          />
        ) : (
          <Input
            id="farmer-aadhaar-number"
            guidance={farmerFieldGuidance.aadhaarNumber}
            label="Aadhaar *"
            required={!personId}
            placeholder="XXXX XXXX XXXX"
            helperText="12 digits · masked after saving"
            error={errors.aadhaarNumber?.message}
            {...register('aadhaarNumber')}
            onBlur={isEditMode ? triggerLookup : undefined}
          />
        )}

        <Controller
          name="dateOfBirth"
          control={control}
          render={({ field }) => (
            <DatePicker
              id="farmer-date-of-birth"
              guidance={farmerFieldGuidance.dateOfBirth}
              label="Date of Birth"
              value={field.value}
              onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
              maxDate={MAX_DATE_OF_BIRTH}
              helperText="dd-mm-yyyy"
              error={errors.dateOfBirth?.message}
            />
          )}
        />

        <Input
          id="farmer-father-spouse"
          guidance={farmerFieldGuidance.fatherOrSpouseName}
          label="Father / Spouse Name"
          placeholder="Father or spouse name"
          error={errors.fatherOrSpouseName?.message}
          {...register('fatherOrSpouseName')}
        />

        <div className="col-span-1 md:col-span-2">
          <Input
            id="farmer-occupation"
            guidance={farmerFieldGuidance.occupation}
            label="Primary Occupation"
            placeholder="e.g. Agriculture, Dairy"
            error={errors.occupation?.message}
            {...register('occupation')}
          />
        </div>
      </div>

      {lookupStatus === 'matched' && lookupMatches.length > 0 && !personId && (
        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onConfirmDistinct}
          >
            Confirm Distinct Person (Do Not Merge)
          </Button>
        </div>
      )}

      <div ref={attachBankSection} id="farmer-bank-kyc-section" className="pt-6 border-t border-neutral-200">
        <FarmerBankKycStep
          form={form}
          personId={personId ?? null}
          primaryBankAccountId={primaryBankAccountId}
          onSelectBankAccount={onSelectBankAccount}
          defaultHolderName={fullName}
          canRevealPii={canRevealPii}
          readOnly={isApproved}
        />
      </div>
    </div>
  );
};

FarmerProfileStepForm.displayName = 'FarmerProfileStepForm';
