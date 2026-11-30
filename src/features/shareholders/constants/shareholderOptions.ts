import type { SelectOption } from '../../../shared/components/Select';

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

export const NOMINEE_RELATIONSHIP_VALUES = [
  'Spouse',
  'Son',
  'Daughter',
  'Father',
  'Mother',
  'Brother',
  'Sister',
  'Guardian',
  'Other',
] as const;

export const NOMINEE_RELATIONSHIP_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select relationship' },
  ...NOMINEE_RELATIONSHIP_VALUES.map((value) => ({ value, label: value })),
];

export const PAYMENT_MODE_OPTIONS: SelectOption[] = [
  { value: 'UPI', label: 'UPI / Digital Payment' },
  { value: 'CASH', label: 'Physical Cash' },
];
