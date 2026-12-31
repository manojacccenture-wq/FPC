import { forwardRef, useCallback, useImperativeHandle, type FormEvent } from 'react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
import {
  financialInformationSchema,
  type FinancialInformationFormValues,
} from '../schemas/financialInformation.schema';
import type {
  FpcFinancialInformationFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import {
  buildFinancialInitialValues,
  enrichFinancialSubmissionValues,
} from '../utils/financialFormUtils';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';
import { AnnualTurnoverSection } from './AnnualTurnoverSection';
import { CapitalEquitySection } from './financial-form/CapitalEquitySection';
import { BankAccountsSection } from './financial-form/BankAccountsSection';
import { OtherIncomeSourcesSection } from './financial-form/OtherIncomeSourcesSection';

export interface FpcFinancialInformationFormProps {
  initialData?: Partial<FpcFinancialInformationFormData> | null;
  onSubmit: (values: FinancialInformationFormValues) => Promise<void> | void;
  onPreviousStep: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

/**
 * Step 03 onboarding form coordinating capital/equity, dynamic annual turnover history,
 * bank accounts with IFSC auto-fill, and optional non-operating income sources.
 */
export const FpcFinancialInformationForm = forwardRef<
  StepFormHandle<FinancialInformationFormValues>,
  FpcFinancialInformationFormProps
>(
  (
    {
      initialData,
      onSubmit,
      onPreviousStep,
      isReadOnly = false,
      onNextStep,
      stepErrors,
      validationTarget,
      isSaving = false,
    },
    ref
  ) => {
    // ZERO useEffect: initial values populated directly during render/mount
    const formValues = buildFinancialInitialValues(initialData, isReadOnly);

    const {
      register,
      control,
      setError,
      getValues,
      setValue,
      formState: { errors, isSubmitting },
    } = useFpcForm<FinancialInformationFormValues>({
      schema: financialInformationSchema,
      defaultValues: formValues,
      values: formValues,
      resetOptions: { keepDirtyValues: true },
    });

    useStepValidationTarget(3, setError, stepErrors, validationTarget);

    const buildEnrichedValues = useCallback(
      () => enrichFinancialSubmissionValues(getValues()),
      [getValues]
    );

    useImperativeHandle(
      ref,
      () => ({
        getDraftValues: () => buildEnrichedValues(),
      }),
      [buildEnrichedValues]
    );

    const submit = async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (isSaving) return;
      try {
        await onSubmit(buildEnrichedValues());
      } catch (err: unknown) {
        applyServerErrors(err, setError);
      }
    };

    return (
      <form onSubmit={submit} className="space-y-6" noValidate>
        <FormServerError errors={errors} />

        {/* Main Card */}
        <Card
          variant="default"
          padding="none"
          className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
        >
          {/* Header with Step 03 Badge */}
          <div className="flex items-center gap-3.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
              03
            </div>
            <div>
              <h3 className="text-primary">Financial information</h3>
              <p className="text-secondary mt-0.5">
                Use the details on your official company documents.
              </p>
            </div>
          </div>

          <CapitalEquitySection
            control={control}
            register={register}
            errors={errors}
            isReadOnly={isReadOnly}
          />

          <AnnualTurnoverSection
            control={control}
            register={register}
            setValue={setValue}
            errors={errors}
            isReadOnly={isReadOnly}
          />

          <BankAccountsSection
            control={control}
            register={register}
            getValues={getValues}
            setValue={setValue}
            errors={errors}
            isReadOnly={isReadOnly}
          />

          <OtherIncomeSourcesSection
            control={control}
            register={register}
            errors={errors}
            isReadOnly={isReadOnly}
          />
        </Card>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onPreviousStep}
            className="rounded-full bg-brand-soft text-brand hover:bg-forest-100 px-6 py-2.5 text-xs font-semibold"
          >
            ← Previous Step
          </Button>
          {isReadOnly ? (
            onNextStep && (
              <Button
                type="button"
                variant="primary"
                onClick={onNextStep}
                className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
              >
                Next: Board of Directors →
              </Button>
            )
          ) : (
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting || isSaving}
              loadingText="Saving records..."
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Save and Continue →
            </Button>
          )}
        </div>
      </form>
    );
  }
);

FpcFinancialInformationForm.displayName = 'FpcFinancialInformationForm';
