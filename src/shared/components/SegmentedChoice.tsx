export interface SegmentedOption<V extends string = string> {
  value: V;
  label: string;
  disabled?: boolean;
}

export interface SegmentedChoiceProps<V extends string = string> {
  options: ReadonlyArray<SegmentedOption<V>>;
  value: V;
  onChange: (value: V) => void;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedChoice<V extends string = string>({
  options,
  value,
  onChange,
  ariaLabel = 'Options',
  className = '',
}: SegmentedChoiceProps<V>) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              selected
                ? 'bg-[#115E3B] text-white shadow-sm'
                : opt.disabled
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#E9F5EF] text-[#115E3B] hover:bg-[#D7ECE1]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
