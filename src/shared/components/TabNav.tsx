import type { ReactNode } from 'react';

export interface TabItem<K extends string = string> {
  key: K;
  label: ReactNode;
  disabled?: boolean;
}

export interface TabNavProps<K extends string = string> {
  items: ReadonlyArray<TabItem<K>>;
  activeKey: K;
  onChange: (key: K) => void;
  ariaLabel?: string;
  className?: string;
  dataTourPrefix?: string;
}

export function TabNav<K extends string = string>({
  items,
  activeKey,
  onChange,
  ariaLabel = 'Tabs',
  className = '',
  dataTourPrefix = 'tab',
}: TabNavProps<K>) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-tour={`${dataTourPrefix}-${item.key}`}
            disabled={item.disabled}
            onClick={() => onChange(item.key)}
            className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[#115E3B] text-white shadow-sm'
                : item.disabled
                ? 'border border-slate-200 bg-white text-slate-400 cursor-not-allowed'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
