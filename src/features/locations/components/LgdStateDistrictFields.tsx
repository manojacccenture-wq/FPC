import { Controller, useWatch } from 'react-hook-form';
import type {
  Control,
  FieldValues,
  Path,
  PathValue,
  UseFormSetValue,
} from 'react-hook-form';
import { FormField, Select } from '../../../shared/components';
import { useLgdStateDistrictOptions } from '../hooks/useLgdStateDistrictOptions';

export interface LgdStateDistrictFieldsProps<TFieldValues extends FieldValues> {
  control: Control<TFieldValues>;
  setValue: UseFormSetValue<TFieldValues>;
  stateCodeName: Path<TFieldValues>;
  stateNameField: Path<TFieldValues>;
  districtCodeName: Path<TFieldValues>;
  districtNameField: Path<TFieldValues>;
  stateLabel?: string;
  districtLabel?: string;
  required?: boolean;
  disabled?: boolean;
  stateError?: string;
  districtError?: string;
  stateId?: string;
  districtId?: string;
  onStateChanged?: () => void;
  onDistrictChanged?: () => void;
}

export function LgdStateDistrictFields<TFieldValues extends FieldValues>({
  control,
  setValue,
  stateCodeName,
  stateNameField,
  districtCodeName,
  districtNameField,
  stateLabel = 'State',
  districtLabel = 'District',
  required = true,
  disabled = false,
  stateError,
  districtError,
  stateId,
  districtId,
  onStateChanged,
  onDistrictChanged,
}: LgdStateDistrictFieldsProps<TFieldValues>) {
  const watchedStateCode = useWatch({ control, name: stateCodeName }) as number | null | undefined;
  const watchedDistrictCode = useWatch({ control, name: districtCodeName }) as number | null | undefined;
  const watchedStateName = useWatch({ control, name: stateNameField }) as string | null | undefined;
  const watchedDistrictName = useWatch({ control, name: districtNameField }) as string | null | undefined;

  const {
    stateOptions,
    districtOptions,
    effectiveStateCode,
    effectiveDistrictCode,
    hasValidStateCode,
    isStatesLoading,
    isDistrictsLoading,
  } = useLgdStateDistrictOptions({
    stateCode: watchedStateCode,
    districtCode: watchedDistrictCode,
    stateNameFallback: watchedStateName,
    districtNameFallback: watchedDistrictName,
  });

  return (
    <>
      <FormField id={stateId} label={stateLabel} required={required} error={stateError}>
        <Controller
          control={control}
          name={stateCodeName}
          render={({ field }) => (
            <Select
              id={stateId}
              value={effectiveStateCode || ''}
              disabled={disabled}
              isLoading={isStatesLoading}
              options={stateOptions}
              placeholder={isStatesLoading ? 'Loading states...' : 'Select state'}
              error={Boolean(stateError)}
              onChange={(e) => {
                const nextCode = e.target.value ? Number(e.target.value) : 0;
                const matched = stateOptions.find((o) => Number(o.value) === nextCode);
                field.onChange((nextCode || null) as PathValue<TFieldValues, Path<TFieldValues>>);
                setValue(
                  stateNameField,
                  (matched ? matched.label : '') as PathValue<TFieldValues, Path<TFieldValues>>,
                  { shouldDirty: true, shouldValidate: true }
                );
                setValue(
                  districtCodeName,
                  null as PathValue<TFieldValues, Path<TFieldValues>>,
                  { shouldDirty: true }
                );
                setValue(
                  districtNameField,
                  '' as PathValue<TFieldValues, Path<TFieldValues>>,
                  { shouldDirty: true }
                );
                onStateChanged?.();
              }}
            />
          )}
        />
      </FormField>

      <FormField id={districtId} label={districtLabel} required={required} error={districtError}>
        <Controller
          control={control}
          name={districtCodeName}
          render={({ field }) => (
            <Select
              id={districtId}
              value={effectiveDistrictCode || ''}
              disabled={disabled || !hasValidStateCode || isDistrictsLoading}
              isLoading={isDistrictsLoading}
              options={districtOptions}
              placeholder={
                !hasValidStateCode
                  ? 'Select state first'
                  : isDistrictsLoading
                    ? 'Loading districts...'
                    : 'Select district'
              }
              error={Boolean(districtError)}
              onChange={(e) => {
                const nextCode = e.target.value ? Number(e.target.value) : 0;
                const matched = districtOptions.find((o) => Number(o.value) === nextCode);
                field.onChange((nextCode || null) as PathValue<TFieldValues, Path<TFieldValues>>);
                setValue(
                  districtNameField,
                  (matched ? matched.label : '') as PathValue<TFieldValues, Path<TFieldValues>>,
                  { shouldDirty: true, shouldValidate: true }
                );
                onDistrictChanged?.();
              }}
            />
          )}
        />
      </FormField>
    </>
  );
}
