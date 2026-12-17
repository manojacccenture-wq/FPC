import { Select } from './Select';

export interface EntitySelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface EntitySelectProps {
  id?: string;
  label?: string;
  value: string;
  options: ReadonlyArray<EntitySelectOption>;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | boolean;
  helperText?: string;
  containerClassName?: string;
}

export function EntitySelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled,
  required,
  error,
  helperText,
  containerClassName,
}: EntitySelectProps) {
  return (
    <Select
      id={id}
      label={label}
      value={value}
      options={[...options]}
      onChange={(event) => onChange(String(event.target.value))}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      error={error}
      helperText={helperText}
      containerClassName={containerClassName}
      searchable={false}
    />
  );
}
