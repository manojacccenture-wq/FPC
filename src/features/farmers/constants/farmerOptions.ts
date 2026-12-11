import type { SelectOption } from '../../../shared/components/Select';

/**
 * Single source of truth for Farmer identity dropdown values.
 *
 * These exact strings are persisted by the backend on `Person.Gender` and
 * `Person.SocialCategory` (nullable strings, no server-side whitelist), so the
 * Zod schema and the `<Select>` options must both derive from them.
 */
export const GENDER_VALUES = ['Female', 'Male', 'Other'] as const;

export const SOCIAL_CATEGORY_VALUES = ['General', 'OBC', 'SC', 'ST'] as const;

export const GENDER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select gender' },
  ...GENDER_VALUES.map((value) => ({ value, label: value })),
];

export const SOCIAL_CATEGORY_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select category' },
  ...SOCIAL_CATEGORY_VALUES.map((value) => ({ value, label: value })),
];

export const FARMER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: 'All', label: 'All Statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Approved', label: 'Approved' },
];
