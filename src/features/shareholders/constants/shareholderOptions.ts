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

export const SHAREHOLDER_ALLOTMENT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'All', label: 'All Allotment Statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Approved', label: 'Approved' },
];

export const SHAREHOLDER_PAYMENT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'All', label: 'All Payment Statuses' },
  { value: 'PendingVerification', label: 'Pending Verification' },
  { value: 'Verified', label: 'Verified' },
  { value: 'Rejected', label: 'Rejected' },
];
