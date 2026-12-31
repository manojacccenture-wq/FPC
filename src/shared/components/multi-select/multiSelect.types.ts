export type MultiSelectSize = 'sm' | 'md' | 'lg';

export interface MultiSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
  badge?: string;
  searchKeywords?: string[];
}

export const multiSelectSizeClasses: Record<
  MultiSelectSize,
  {
    container: string;
    icon: string;
  }
> = {
  sm: {
    container: "min-h-9 py-1 px-2.5 text-xs sm:text-sm",
    icon: "w-3.5 h-3.5 right-2.5",
  },
  md: {
    container: "min-h-11 py-1.5 px-3 text-sm",
    icon: "w-4 h-4 right-3.5",
  },
  lg: {
    container: "min-h-[52px] py-2 px-3.5 text-base",
    icon: "w-5 h-5 right-4",
  },
};
