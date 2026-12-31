import React, { useMemo } from 'react';
import {
  Controller,
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Input } from '../../../../shared/components/Input';
import { Select } from '../../../../shared/components/Select';
import { getFinancialYearOptions } from '../../../../shared/utils/financialYear';
import { otherIncomeGuidance } from '../../constants/fieldGuidance';
import type { FinancialInformationFormValues } from '../../schemas/financialInformation.schema';

export interface OtherIncomeSourcesSectionProps {
  control: Control<FinancialInformationFormValues>;
  register: UseFormRegister<FinancialInformationFormValues>;
  errors: FieldErrors<FinancialInformationFormValues>;
  isReadOnly?: boolean;
}

/**
 * Optional repeatable section for grants, subsidies, and other non-operating income sources.
 */
export const OtherIncomeSourcesSection: React.FC<OtherIncomeSourcesSectionProps> = ({
  control,
  register,
  errors,
  isReadOnly = false,
}) => {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'otherIncomeSources',
  });

  const dynamicYearOptions = useMemo(
    () =>
      getFinancialYearOptions({ pastYears: 15, includeCurrent: true, order: 'desc' }).map(
        (fy) => ({ value: fy.key, label: fy.isCurrent ? `${fy.label} (Current)` : fy.label })
      ),
    []
  );

  // Other income rows are optional, so no blank row is seeded; every added row must be complete.
  const handleAddIncomeSource = () => {
    append({
      id: crypto.randomUUID(),
      organization: '',
      financialYear: '',
      scheme: '',
      totalAmount: '',
    });
  };

  return (
    <div className="space-y-4 pt-2">
      <h4 className="font-semibold text-primary">Financial: Other Source of Income</h4>

      {fields.length === 0 && (
        <p className="text-xs text-secondary italic">
          {isReadOnly
            ? 'No other sources of income recorded.'
            : 'No other sources of income added yet.'}
        </p>
      )}

      {fields.map((field, index) => {
        const incomeErrors = errors.otherIncomeSources?.[index];

        return (
          <div
            key={field.id}
            className="rounded-2xl border border-neutral-200/80 p-5 sm:p-6 bg-white space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between pb-1 border-b border-neutral-100">
              <span className="text-xs font-semibold text-secondary">
                Income Source #{index + 1}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <Input
                id={`income-organization-${index}`}
                guidance={otherIncomeGuidance.organization}
                label="Organization *"
                required
                disabled={isReadOnly}
                placeholder="Enter organization name"
                error={incomeErrors?.organization?.message}
                {...register(`otherIncomeSources.${index}.organization`)}
              />
              <Controller
                control={control}
                name={`otherIncomeSources.${index}.financialYear`}
                render={({ field: fyField }) => (
                  <Select
                    id={`income-fin-year-${index}`}
                    guidance={otherIncomeGuidance.financialYear}
                    label="Financial year *"
                    required
                    disabled={isReadOnly}
                    options={
                      fyField.value &&
                      !dynamicYearOptions.some((opt) => opt.value === fyField.value)
                        ? [{ value: fyField.value, label: `FY ${fyField.value}` }, ...dynamicYearOptions]
                        : dynamicYearOptions
                    }
                    placeholder="Select financial year"
                    trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                    error={incomeErrors?.financialYear?.message}
                    value={fyField.value}
                    onChange={(e) => fyField.onChange(e.target.value)}
                    onBlur={fyField.onBlur}
                  />
                )}
              />
              <Input
                id={`income-scheme-${index}`}
                guidance={otherIncomeGuidance.scheme}
                label="Scheme *"
                required
                disabled={isReadOnly}
                placeholder="Enter scheme name"
                error={incomeErrors?.scheme?.message}
                {...register(`otherIncomeSources.${index}.scheme`)}
              />
              <Input
                id={`income-total-amount-${index}`}
                guidance={otherIncomeGuidance.totalAmount}
                label="Total Amt *"
                required
                disabled={isReadOnly}
                placeholder="₹2,50,000"
                error={incomeErrors?.totalAmount?.message}
                {...register(`otherIncomeSources.${index}.totalAmount`)}
              />
            </div>
          </div>
        );
      })}

      {!isReadOnly && (
        <Button
          type="button"
          onClick={handleAddIncomeSource}
          className="w-full py-3.5 px-4 rounded-xl border border-dashed border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50/50 text-secondary hover:text-primary text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          <span> Add Income Source</span>
        </Button>
      )}
    </div>
  );
};
