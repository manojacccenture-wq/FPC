import { useMemo } from 'react';
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Input, Select, type SelectOption } from '../../../shared/components';
import {
  RECOMMENDED_COMPLETED_TURNOVER_YEARS,
  formatFinancialYear,
  formatIsoDateDisplay,
  getFinancialYearDateRange,
  getFinancialYearOptions,
  getLastCompletedFinancialYears,
  parseFinancialYearKey,
} from '../../../shared/utils/financialYear';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';

export interface AnnualTurnoverSectionProps {
  control: Control<FinancialInformationFormValues>;
  register: UseFormRegister<FinancialInformationFormValues>;
  setValue: UseFormSetValue<FinancialInformationFormValues>;
  errors: FieldErrors<FinancialInformationFormValues>;
  isReadOnly?: boolean;
}

/**
 * Dynamic Indian Financial Year (April 1 – March 31) annual turnover table for Step 3.
 * Supports empty start, manual add/remove, optional 5-year pre-fill, duplicate prevention,
 * auto-calculated read-only start/end dates, and blank/zero/numeric INR amounts.
 */
export function AnnualTurnoverSection({
  control,
  register,
  setValue,
  errors,
  isReadOnly = false,
}: AnnualTurnoverSectionProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'turnoverHistory',
  });

  const rawWatchedRows = useWatch({ control, name: 'turnoverHistory' });
  const watchedRows = useMemo(() => rawWatchedRows ?? [], [rawWatchedRows]);

  const baseYearOptions = useMemo(
    () => getFinancialYearOptions({ pastYears: 15, includeCurrent: true, order: 'desc' }),
    []
  );
  const recommendedYears = useMemo(
    () => getLastCompletedFinancialYears(RECOMMENDED_COMPLETED_TURNOVER_YEARS),
    []
  );

  const selectedYearKeys = useMemo(() => {
    const set = new Set<string>();
    for (const row of watchedRows) {
      if (row?.financialYear) set.add(row.financialYear);
    }
    return set;
  }, [watchedRows]);

  const completedAddedCount = useMemo(
    () => recommendedYears.filter((fy) => selectedYearKeys.has(fy.key)).length,
    [recommendedYears, selectedYearKeys]
  );

  const missingRecommendedYears = useMemo(
    () => recommendedYears.filter((fy) => !selectedYearKeys.has(fy.key)),
    [recommendedYears, selectedYearKeys]
  );

  const handleAddYear = () => {
    if (isReadOnly) return;
    const nextAvailable = baseYearOptions.find((opt) => !selectedYearKeys.has(opt.key));
    const fy = nextAvailable;
    append({
      id: `fy-${fy?.key ?? 'new'}-${Date.now()}`,
      financialYear: fy?.key ?? '',
      startDate: fy?.startDate ?? '',
      endDate: fy?.endDate ?? '',
      turnover: '',
    });
  };

  const handlePrefillLastFive = () => {
    if (isReadOnly || missingRecommendedYears.length === 0) return;
    for (const fy of [...missingRecommendedYears].reverse()) {
      append({
        id: `fy-${fy.key}-${Date.now()}`,
        financialYear: fy.key,
        startDate: fy.startDate,
        endDate: fy.endDate,
        turnover: '',
      });
    }
  };

  const buildRowOptions = (currentKey: string): SelectOption[] => {
    const list: SelectOption[] = baseYearOptions.map((item) => ({
      value: item.key,
      label: item.isCurrent ? `${item.label} (Current)` : item.label,
      disabled: item.key !== currentKey && selectedYearKeys.has(item.key),
    }));

    // Preserve older saved historical financial years outside the 15-year window.
    if (currentKey && !baseYearOptions.some((item) => item.key === currentKey)) {
      const parsed = parseFinancialYearKey(currentKey);
      list.unshift({
        value: currentKey,
        label: parsed ? formatFinancialYear(parsed.startYear, true) : `FY ${currentKey}`,
      });
    }
    return list;
  };

  const oldestRecLabel = recommendedYears[0]?.label ?? '';
  const newestRecLabel = recommendedYears[recommendedYears.length - 1]?.label ?? '';

  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-primary">Annual turnover</h4>
            <Badge
              variant={completedAddedCount >= RECOMMENDED_COMPLETED_TURNOVER_YEARS ? 'success' : 'neutral'}
              size="sm"
            >
              {completedAddedCount} of {RECOMMENDED_COMPLETED_TURNOVER_YEARS} recommended completed years added
            </Badge>
          </div>
          <p className="text-xs text-secondary mt-0.5">
            Add financial years and record annual turnover ({oldestRecLabel} to {newestRecLabel} recommended). Start and end dates follow the Indian financial year (1 April – 31 March) and are auto-filled. You may enter ₹0 or leave turnover blank.
          </p>
        </div>

        {!isReadOnly && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {missingRecommendedYears.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrefillLastFive}
                className="h-8 px-3 text-xs"
              >
                Pre-fill last 5 completed FYs
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddYear}
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              className="h-8 px-3 text-xs"
            >
              Add Financial Year
            </Button>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white shadow-2xs">
        {fields.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-1">
            <p className="text-sm font-medium text-neutral-700">
              No financial-year turnover records added yet.
            </p>
            <p className="text-xs text-secondary">
              {isReadOnly
                ? 'No annual turnover records were submitted for this registration.'
                : 'Click "Add Financial Year" to record a specific year, or use "Pre-fill last 5 completed FYs".'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50/70 border-b border-neutral-200/80">
                  <th className="py-3 px-4 text-xs font-semibold text-neutral-600 uppercase tracking-wider w-48">
                    Financial Year
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-neutral-600 uppercase tracking-wider w-36">
                    Start Date
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-neutral-600 uppercase tracking-wider w-36">
                    End Date
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                    Annual Turnover (₹)
                  </th>
                  {!isReadOnly && (
                    <th className="py-3 px-4 text-xs font-semibold text-neutral-600 uppercase tracking-wider text-right w-20">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60">
                {fields.map((field, index) => {
                  const rowErrors = errors.turnoverHistory?.[index];
                  const rowValues = watchedRows[index];
                  const currentFy = rowValues?.financialYear ?? field.financialYear ?? '';
                  const derivedRange = getFinancialYearDateRange(currentFy);
                  const displayStart = rowValues?.startDate || derivedRange?.startDate || '';
                  const displayEnd = rowValues?.endDate || derivedRange?.endDate || '';

                  return (
                    <tr key={field.id} className="hover:bg-neutral-50/40 transition-colors">
                      <td className="py-2.5 px-4 align-top">
                        <Controller
                          control={control}
                          name={`turnoverHistory.${index}.financialYear` as const}
                          render={({ field: fyField }) => (
                            <Select
                              id={`fpc-turnover-fy-${index}`}
                              size="sm"
                              disabled={isReadOnly}
                              options={buildRowOptions(fyField.value ?? '')}
                              placeholder="Select FY"
                              error={rowErrors?.financialYear?.message}
                              value={fyField.value ?? ''}
                              onChange={(event) => {
                                const nextKey = String(event.target.value);
                                fyField.onChange(nextKey);
                                const nextBounds = getFinancialYearDateRange(nextKey);
                                setValue(
                                  `turnoverHistory.${index}.startDate` as const,
                                  nextBounds?.startDate ?? '',
                                  { shouldValidate: true, shouldDirty: true }
                                );
                                setValue(
                                  `turnoverHistory.${index}.endDate` as const,
                                  nextBounds?.endDate ?? '',
                                  { shouldValidate: true, shouldDirty: true }
                                );
                              }}
                              onBlur={fyField.onBlur}
                            />
                          )}
                        />
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <input
                          type="hidden"
                          {...register(`turnoverHistory.${index}.startDate` as const)}
                        />
                        <Input
                          id={`fpc-turnover-start-${index}`}
                          value={formatIsoDateDisplay(displayStart)}
                          readOnly
                          disabled={isReadOnly}
                          aria-label={`Financial year ${currentFy || index + 1} start date`}
                          error={rowErrors?.startDate?.message}
                          className="h-9 text-xs bg-neutral-50 text-neutral-700 cursor-default"
                        />
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <input
                          type="hidden"
                          {...register(`turnoverHistory.${index}.endDate` as const)}
                        />
                        <Input
                          id={`fpc-turnover-end-${index}`}
                          value={formatIsoDateDisplay(displayEnd)}
                          readOnly
                          disabled={isReadOnly}
                          aria-label={`Financial year ${currentFy || index + 1} end date`}
                          error={rowErrors?.endDate?.message}
                          className="h-9 text-xs bg-neutral-50 text-neutral-700 cursor-default"
                        />
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <Input
                          id={`fpc-turnover-${index}`}
                          type="text"
                          inputMode="decimal"
                          disabled={isReadOnly}
                          placeholder="₹0"
                          error={rowErrors?.turnover?.message}
                          className="max-w-xs h-9 text-sm"
                          {...register(`turnoverHistory.${index}.turnover` as const)}
                        />
                      </td>
                      {!isReadOnly && (
                        <td className="py-2.5 px-4 align-top text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove ${currentFy ? `FY ${currentFy}` : `row ${index + 1}`}`}
                            onClick={() => remove(index)}
                            className="h-9 px-2.5 text-danger hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
