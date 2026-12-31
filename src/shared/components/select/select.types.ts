import React from 'react';

export type SelectSize = 'xs' | 'sm' | 'md' | 'lg';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  description?: string;
  badge?: string;
}

export const normalizeSelectError = (
  error: string | boolean | undefined
): string | undefined => (typeof error === 'string' ? error : undefined);

export const selectSizeClasses: Record<SelectSize, {
  select: string;
  icon: string;
}> = {
  xs: {
    select: "h-7 min-h-7 pl-2.5 pr-7 text-xs rounded-lg",
    icon: "w-3 h-3 right-2",
  },
  sm: {
    select: "h-9 min-h-9 pl-3 pr-8 text-xs sm:text-sm",
    icon: "w-3.5 h-3.5 right-2.5",
  },
  md: {
    select: "h-11 min-h-11 pl-3.5 pr-10 text-sm",
    icon: "w-4 h-4 right-3.5",
  },
  lg: {
    select: "h-[52px] min-h-[52px] pl-4 pr-12 text-base",
    icon: "w-5 h-5 right-4",
  },
};

/** Parses `<option>` children into options when no explicit `options` prop is given. */
export const parseSelectOptionsFromChildren = (
  children: React.ReactNode
): SelectOption[] => {
  const parsed: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child) && (child.type === 'option' || (child.props && typeof child.props === 'object' && 'value' in child.props))) {
      const p = child.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
      if (p.value !== undefined) {
        parsed.push({
          value: p.value,
          label: String(p.children ?? p.value),
          disabled: !!p.disabled,
        });
      }
    }
  });
  return parsed;
};
