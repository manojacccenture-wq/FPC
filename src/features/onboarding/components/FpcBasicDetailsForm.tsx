import { forwardRef, useImperativeHandle, type FormEvent } from 'react';
import { Controller } from 'react-hook-form';
import { ChevronRight } from 'lucide-react';
import { Card } from '../../../shared/components/Card';
import { Input } from '../../../shared/components/Input';
import { Select } from '../../../shared/components/Select';
import { DatePicker } from '../../../shared/components/DatePicker';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
import { basicDetailsSchema, type BasicDetailsFormValues } from '../schemas/basicDetails.schema';
import type {
  FpcInvitation,
  FpcBasicDetailsFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import { basicDetailsGuidance } from '../constants/fieldGuidance';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';

export interface FpcBasicDetailsFormProps {
  invitation: FpcInvitation;
  initialData?: Partial<FpcBasicDetailsFormData> | null;
  onSubmit: (values: BasicDetailsFormValues) => Promise<void> | void;
  onBackToLogin?: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

const COMPANY_CATEGORIES = [
  {
    value: 'Producer Company under Section 378A of CA 2013',
    label: 'Producer Company under Section 378A of CA 2013',
  },
  {
    value: 'Private Limited Producer Company',
    label: 'Private Limited Producer Company',
  },
  {
    value: 'Farmers Producer Organization (FPO)',
    label: 'Farmers Producer Organization (FPO)',
  },
];

export const FpcBasicDetailsForm = forwardRef<StepFormHandle<BasicDetailsFormValues>, FpcBasicDetailsFormProps>(({
  invitation,
  initialData,
  onSubmit,
  onBackToLogin,
  isReadOnly = false,
  onNextStep,
  stepErrors,
  validationTarget,
  isSaving = false,
}, ref) => {
  const defaultRegNumber =
    initialData?.registrationNumber ||
    (invitation as unknown as { registrationNumber?: string })?.registrationNumber ||
    (invitation as unknown as { code?: string })?.code ||
    'FPC-IND-001';

  const formValues: BasicDetailsFormValues = {
    legalName: initialData?.legalName || invitation.companyName || '',
    cin: initialData?.cin || '',
    registrationNumber: defaultRegNumber,
    rocOffice: initialData?.rocOffice || '',
    dateOfIncorporation: initialData?.dateOfIncorporation || '',
    companyCategory: initialData?.companyCategory || 'Producer Company under Section 378A of CA 2013',
    farmers: initialData?.farmers || '',
    employees: initialData?.employees || '',
    contactEmail: initialData?.contactEmail || invitation.email || '',
    contactMobile: initialData?.contactMobile || invitation.phoneNumber || '',
    website: initialData?.website || '',
  };

  // ZERO useEffect: Initial and restored values populated synchronously
  const {
    control,
    register,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useFpcForm<BasicDetailsFormValues>({
    schema: basicDetailsSchema,
    defaultValues: formValues,
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });

  useStepValidationTarget(1, setError, stepErrors, validationTarget);

  useImperativeHandle(ref, () => ({
    getDraftValues: () => getValues(),
  }), [getValues]);

  // Step navigation/draft save does not block on incomplete required fields;
  // full strict validation runs at Step 8 Final Submission.
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      await onSubmit(getValues());
    } catch (err: unknown) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormServerError errors={errors} />

      {/* Form Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs"
      >
        {/* Card Header with Step 01 Badge */}
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
            01
          </div>
          <div>
            <h3 className="text-primary">
              Basic company details
            </h3>
            <p className="text-secondary mt-0.5">
              Use the details on your official company documents.
            </p>
          </div>
        </div>

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          {/* Row 1: Legal Name & CIN */}
          <Input
            id="fpc-legal-name"
            guidance={basicDetailsGuidance.legalName}
            label="FPC legal name *"
            required
            disabled={isReadOnly}
            placeholder="Kalinganagar Farmer Producer Company Ltd."
            error={errors.legalName?.message}
            {...register('legalName')}
          />
          <Input
            id="fpc-cin"
            guidance={basicDetailsGuidance.cin}
            label="CIN *"
            required
            disabled={isReadOnly}
            placeholder="U01100XX2026PTC000000"
            helperText="21 alphanumeric characters"
            error={errors.cin?.message}
            {...register('cin')}
          />

          {/* Row 2: Registration Number & ROC Office */}
          <Input
            id="fpc-reg-number"
            guidance={basicDetailsGuidance.registrationNumber}
            label="FPC registration number *"
            required
            readOnly
            disabled={isReadOnly}
            helperText="Read-only • System-assigned identifier"
            error={errors.registrationNumber?.message}
            {...register('registrationNumber')}
          />
          <Input
            id="fpc-roc-office"
            guidance={basicDetailsGuidance.rocOffice}
            label="ROC office *"
            required
            disabled={isReadOnly}
            placeholder="Enter ROC office"
            error={errors.rocOffice?.message}
            {...register('rocOffice')}
          />

          {/* Row 3: Date of Incorporation & Company Category */}
          <Controller
            control={control}
            name="dateOfIncorporation"
            render={({ field }) => (
              <DatePicker
                id="fpc-date-incorporation"
                guidance={basicDetailsGuidance.dateOfIncorporation}
                label="Date of incorporation *"
                required
                disabled={isReadOnly}
                placeholder="dd-mm-yyyy"
                error={errors.dateOfIncorporation?.message}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <Controller
            control={control}
            name="companyCategory"
            render={({ field }) => (
              <Select
                id="fpc-company-category"
                guidance={basicDetailsGuidance.companyCategory}
                label="Company category *"
                required
                disabled={isReadOnly}
                options={COMPANY_CATEGORIES}
                helperText="Producer Company under Section 378A of CA 2013"
                trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                error={errors.companyCategory?.message}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
              />
            )}
          />

          {/* Row 4: Farmers & Employees */}
          <Input
            id="fpc-farmers-count"
            guidance={basicDetailsGuidance.farmers}
            label="Farmers *"
            required
            disabled={isReadOnly}
            placeholder="120"
            error={errors.farmers?.message}
            {...register('farmers')}
          />
          <Input
            id="fpc-employees-count"
            guidance={basicDetailsGuidance.employees}
            label="Employees *"
            required
            disabled={isReadOnly}
            placeholder="6"
            error={errors.employees?.message}
            {...register('employees')}
          />

          {/* Row 5: Official Email & Mobile (Read-only from invitation) */}
          <Input
            id="fpc-contact-email"
            type="email"
            guidance={basicDetailsGuidance.contactEmail}
            label="Official contact email *"
            required
            readOnly
            disabled={isReadOnly}
            helperText="Read-only • Provided in your invitation"
            error={errors.contactEmail?.message}
            {...register('contactEmail')}
          />
          <Input
            id="fpc-contact-mobile"
            type="tel"
            guidance={basicDetailsGuidance.contactMobile}
            label="Official contact mobile *"
            required
            readOnly
            disabled={isReadOnly}
            helperText="Read-only • Provided in your invitation"
            error={errors.contactMobile?.message}
            {...register('contactMobile')}
          />

          {/* Row 6: Official Website (Optional, full-width) */}
          <div className="col-span-1 md:col-span-2">
            <Input
              id="fpc-website"
              type="url"
              guidance={basicDetailsGuidance.website}
              label="Official website"
              disabled={isReadOnly}
              placeholder="https://kalinganagarfpc.in"
              helperText="Optional"
              error={errors.website?.message}
              {...register('website')}
            />
          </div>
        </div>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        {isReadOnly ? (
          onNextStep && (
            <Button
              type="button"
              variant="primary"
              onClick={onNextStep}
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Next: Legal & Registration →
            </Button>
          )
        ) : (
          <>
            {onBackToLogin && (
              <Button
                type="button"
                variant="secondary"
                onClick={onBackToLogin}
                className="rounded-full bg-brand-soft text-brand hover:bg-forest-100 px-6 py-2.5 text-xs font-semibold"
              >
                Back to Login
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting || isSaving}
              loadingText="Saving details..."
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Save and Continue →
            </Button>
          </>
        )}
      </div>
    </form>
  );
});

FpcBasicDetailsForm.displayName = 'FpcBasicDetailsForm';


