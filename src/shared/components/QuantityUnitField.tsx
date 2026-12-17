import { Input } from './Input';
import { Select } from './Select';

export interface QuantityUnitFieldProps {
  quantity: number;
  unit: string;
  unitOptions: ReadonlyArray<string>;
  onQuantityChange: (quantity: number) => void;
  onUnitChange: (unit: string) => void;
  quantityLabel?: string;
  unitLabel?: string;
  disabled?: boolean;
  error?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
}

export function QuantityUnitField({
  quantity,
  unit,
  unitOptions,
  onQuantityChange,
  onUnitChange,
  quantityLabel = 'Quantity',
  unitLabel = 'Unit',
  disabled = false,
  error,
  min = 0,
  max,
  step = 'any',
}: QuantityUnitFieldProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
      <Input
        type="number"
        label={quantityLabel}
        value={Number.isFinite(quantity) ? quantity : ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        error={error}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          onQuantityChange(Number.isFinite(parsed) ? parsed : 0);
        }}
      />
      <Select
        label={unitLabel}
        value={unit}
        disabled={disabled}
        options={unitOptions.map((option) => ({ value: option, label: option }))}
        onChange={(event) => onUnitChange(String(event.target.value))}
      />
    </div>
  );
}
