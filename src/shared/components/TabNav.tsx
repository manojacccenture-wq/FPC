import type { ReactNode } from 'react';

export interface TabItem<K extends string = string> {
  key: K;
  label: ReactNode;
  disabled?: boolean;
}

export type TabNavVariant = 'pills' | 'catalogue' | 'inventory' | 'godown-detail';

export interface TabNavProps<K extends string = string> {
  items: ReadonlyArray<TabItem<K>>;
  activeKey: K;
  onChange: (key: K) => void;
  ariaLabel?: string;
  className?: string;
  dataTour?: string;
  dataTourPrefix?: string;
  variant?: TabNavVariant;
}

export function TabNav<K extends string = string>({
  items,
  activeKey,
  onChange,
  ariaLabel = 'Tabs',
  className = '',
  dataTour,
  dataTourPrefix = 'tab',
  variant = 'pills',
}: TabNavProps<K>) {
  const containerClassName =
    variant === 'catalogue'
      ? `sp-catalogue-tabs ${className}`.trim()
      : variant === 'inventory'
        ? `inventory-tabs ${className}`.trim()
        : variant === 'godown-detail'
          ? `inventory-godown-detail-tabs ${className}`.trim()
          : `flex flex-wrap items-center gap-2 ${className}`.trim();

  return (
    <div className={containerClassName} role="tablist" aria-label={ariaLabel} data-tour={dataTour}>
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const tabClassName =
          variant === 'catalogue'
            ? `sp-catalogue-tab${isActive ? ' sp-catalogue-tab--active' : ''}`
            : variant === 'inventory'
              ? `inventory-tab${isActive ? ' is-active' : ''}`
              : variant === 'godown-detail'
                ? `inventory-godown-detail-tab${isActive ? ' is-active' : ''}`
                : `inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#115E3B] text-white shadow-sm'
                    : item.disabled
                      ? 'border border-slate-200 bg-white text-slate-400 cursor-not-allowed'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`;

        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-tour={`${dataTourPrefix}-${item.key}`}
            disabled={item.disabled}
            onClick={() => onChange(item.key)}
            className={tabClassName}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
