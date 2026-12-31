import type { FpcDirector } from '../../types';
import type { BoardOfDirectorsFormValues } from '../../schemas/boardOfDirectors.schema';

export const DESIGNATION_OPTIONS = [
  { value: 'Managing Director', label: 'Managing Director' },
  { value: 'Chairperson', label: 'Chairperson' },
  { value: 'Director', label: 'Director' },
  { value: 'Whole-time Director', label: 'Whole-time Director' },
  { value: 'Nominee Director', label: 'Nominee Director' },
  { value: 'Additional Director', label: 'Additional Director' },
];

export const GENDER_OPTIONS = [
  { value: 'Female', label: 'Female' },
  { value: 'Male', label: 'Male' },
  { value: 'Other', label: 'Other' },
];

export const SOCIAL_CATEGORY_OPTIONS = [
  { value: 'General', label: 'General' },
  { value: 'OBC', label: 'OBC' },
  { value: 'SC', label: 'SC' },
  { value: 'ST', label: 'ST' },
  { value: 'Minority', label: 'Minority' },
];

export const ACTIVE_STATUS_OPTIONS = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

/** Upper bound for the date-of-birth calendar; future dates are never selectable. */
export const TODAY = new Date();

export const createDirectorKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `director-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const emptyDirector = (
  overrides: Partial<FpcDirector> = {}
): BoardOfDirectorsFormValues['directors'][number] => {
  const key = overrides.directorKey || overrides.id || createDirectorKey();
  return {
    id: key,
    directorKey: key,
    fullName: '',
    din: '',
    designation: 'Director',
    gender: '',
    appointmentDate: '',
    dateOfBirth: '',
    mobileNumber: '',
    email: '',
    pan: '',
    socialCategory: '',
    activeStatus: 'Active',
    photographName: '',
    aadhaarDocName: '',
    panDocName: '',
    voterIdDocName: '',
    ...overrides,
  };
};

/** Backfills keys and new fields for drafts saved before this change. */
export const normalizeDirector = (
  director: Partial<FpcDirector>
): BoardOfDirectorsFormValues['directors'][number] => {
  const key = director.directorKey || director.id || createDirectorKey();
  return {
    id: director.id || key,
    directorKey: key,
    fullName: director.fullName || '',
    din: director.din || '',
    designation: director.designation || 'Director',
    gender: director.gender || '',
    appointmentDate: director.appointmentDate || '',
    dateOfBirth: director.dateOfBirth || '',
    mobileNumber: director.mobileNumber || '',
    email: director.email || '',
    pan: director.pan || '',
    socialCategory: director.socialCategory || '',
    activeStatus: director.activeStatus || 'Active',
    photographName: director.photographName || '',
    identityDocName: director.identityDocName || '',
    aadhaarDocName: director.aadhaarDocName || '',
    aadhaarDocumentId: director.aadhaarDocumentId || '',
    panDocName: director.panDocName || '',
    panDocumentId: director.panDocumentId || '',
    voterIdDocName: director.voterIdDocName || '',
    voterIdDocumentId: director.voterIdDocumentId || '',
  };
};

export const validateDirectorFile = (file: File): string | null => {
  const hasAllowedExtension = /\.(pdf|png|jpe?g)$/i.test(file.name);
  const hasAllowedType =
    !file.type || ['application/pdf', 'image/png', 'image/jpeg'].includes(file.type.toLowerCase());

  if (!hasAllowedExtension || !hasAllowedType) {
    return 'Only PDF, JPG, JPEG or PNG files are allowed';
  }
  if (file.size === 0) {
    return 'The selected file is empty';
  }
  if (file.size > 5 * 1024 * 1024) {
    return 'File must be 5 MB or smaller';
  }
  return null;
};

export const buildDirectorPreviewKey = (
  directorId: string,
  field: 'photographName' | 'identityDocName'
) => `${directorId}:${field}`;

export const getDirectorInitials = (name?: string) => {
  if (!name) return 'D';
  return name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
};
