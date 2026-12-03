import React from 'react';
import { Controller, type Control, type FieldPath } from 'react-hook-form';
import { Checkbox, DatePicker, InfoTooltip, Input, Select } from '../../../shared/components';
import type { SelectOption } from '../../../shared/components';
import type { FieldGuidance } from '../../../shared/types/fieldGuidance.types';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';

/**
 * Thin React Hook Form bindings for the shared field components.
 *
 * Every survey field is a `<Controller>` so the form stays uncontrolled at the DOM level
 * while React Hook Form remains the single owner of values and errors — no per-field
 * `useState`, no `useEffect`, and server errors land on the same `error` prop as Zod errors.
 */
export interface SurveyControlProps {
  control: Control<SurveyFormValues>;
  readOnly?: boolean;
}

interface SurveyTextFieldProps extends SurveyControlProps {
  name: FieldPath<SurveyFormValues>;
  label: string;
  required?: boolean;
  type?: string;
  step?: string;
  min?: string;
  max?: string;
  placeholder?: string;
  helperText?: string;
  guidance?: FieldGuidance;
}

export const SurveyTextField: React.FC<SurveyTextFieldProps> = ({
  control,
  readOnly = false,
  name,
  ...inputProps
}) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <Input
        {...inputProps}
        name={field.name}
        disabled={readOnly}
        value={field.value === undefined || field.value === null ? '' : String(field.value)}
        onChange={(event) => field.onChange(event.target.value)}
        onBlur={field.onBlur}
        error={fieldState.error?.message}
      />
    )}
  />
);

interface SurveySelectFieldProps extends SurveyControlProps {
  name: FieldPath<SurveyFormValues>;
  label: string;
  options: readonly SelectOption[];
  placeholder?: string;
  helperText?: string;
  guidance?: FieldGuidance;
}

export const SurveySelectField: React.FC<SurveySelectFieldProps> = ({
  control,
  readOnly = false,
  name,
  options,
  ...selectProps
}) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <Select
        {...selectProps}
        name={field.name}
        disabled={readOnly}
        options={[...options]}
        value={field.value === undefined || field.value === null ? '' : String(field.value)}
        onChange={(event) => field.onChange(event.target.value)}
        onBlur={field.onBlur}
        error={fieldState.error?.message}
      />
    )}
  />
);

interface SurveyYesNoFieldProps extends SurveySelectProps {
  name: FieldPath<SurveyFormValues>;
}

const YES_NO: readonly SelectOption[] = [
  { value: 'YES', label: 'Yes' },
  { value: 'NO', label: 'No' },
];

export const SurveyYesNoField: React.FC<SurveyYesNoFieldProps> = ({
  control,
  readOnly = false,
  name,
  label,
  helperText,
  guidance,
}) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <Select
        label={label}
        helperText={helperText}
        guidance={guidance}
        disabled={readOnly}
        options={[...YES_NO]}
        value={field.value ? 'YES' : 'NO'}
        onChange={(event) => field.onChange(event.target.value === 'YES')}
        onBlur={field.onBlur}
        error={fieldState.error?.message}
      />
    )}
  />
);

interface SurveySelectProps extends SurveyControlProps {
  name: FieldPath<SurveyFormValues>;
  label: string;
  helperText?: string;
  guidance?: FieldGuidance;
}

interface SurveyCheckboxFieldProps extends SurveyControlProps {
  name: FieldPath<SurveyFormValues>;
  label: React.ReactNode;
  id?: string;
  guidance?: FieldGuidance;
}

export const SurveyCheckboxField: React.FC<SurveyCheckboxFieldProps> = ({
  control,
  readOnly = false,
  name,
  label,
  id,
  guidance,
}) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5">
          <Checkbox
            id={id}
            label={label}
            disabled={readOnly}
            checked={Boolean(field.value)}
            onChange={(event) => field.onChange(event.target.checked)}
            onBlur={field.onBlur}
          />
          {guidance && <InfoTooltip guidance={guidance} />}
        </div>
        {fieldState.error?.message && (
          <p className="text-xs text-danger" role="alert">
            {fieldState.error.message}
          </p>
        )}
      </div>
    )}
  />
);

interface SurveyDateFieldProps extends SurveyControlProps {
  name: FieldPath<SurveyFormValues>;
  label: string;
  helperText?: string;
  maxDate?: Date;
  guidance?: FieldGuidance;
}

/** Emits and stores `DD-MM-YYYY`, exactly like every other date field in the app. */
export const SurveyDateField: React.FC<SurveyDateFieldProps> = ({
  control,
  readOnly = false,
  name,
  label,
  helperText,
  maxDate,
  guidance,
}) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <DatePicker
        label={label}
        helperText={helperText}
        guidance={guidance}
        maxDate={maxDate}
        disabled={readOnly}
        value={typeof field.value === 'string' ? field.value : ''}
        onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
        onBlur={field.onBlur}
        error={fieldState.error?.message}
      />
    )}
  />
);
