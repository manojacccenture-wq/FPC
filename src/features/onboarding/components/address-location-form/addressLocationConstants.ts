import type { AddressLocationFormValues } from '../../schemas/addressLocation.schema';
import type { FpcAddressLocationFormData } from '../../types';

export const BLOCK_OPTIONS = [
  { value: 'Jajpur Sadar', label: 'Jajpur Sadar' },
  { value: 'Danagadi', label: 'Danagadi' },
  { value: 'Sukinda', label: 'Sukinda' },
  { value: 'Korei', label: 'Korei' },
  { value: 'Dharamsala', label: 'Dharamsala' },
];

export const GRAM_PANCHAYAT_OPTIONS = [
  { value: 'Kalinganagar', label: 'Kalinganagar' },
  { value: 'Danagadi', label: 'Danagadi' },
  { value: 'Brahmanajhar', label: 'Brahmanajhar' },
  { value: 'Chorda', label: 'Chorda' },
  { value: 'Jakhapura', label: 'Jakhapura' },
];

export const GEOCODE_FAILURE_MESSAGE =
  'Address lookup is unavailable right now. Use your current location or enter the coordinates manually.';

export const buildAddressLocationFormValues = (
  initialData?: Partial<FpcAddressLocationFormData> | null
): AddressLocationFormValues => ({
  streetAddress: initialData?.streetAddress || '',
  state: initialData?.state || '',
  district: initialData?.district || '',
  stateCode: initialData?.stateCode ?? null,
  districtCode: initialData?.districtCode ?? null,
  villageCode: initialData?.villageCode ?? null,
  block: initialData?.block || '',
  gramPanchayat: initialData?.gramPanchayat || '',
  village: initialData?.village || '',
  pinCode: initialData?.pinCode || '',
  officeMobile: initialData?.officeMobile || '',
  officialEmail: initialData?.officialEmail || '',
  latitude: initialData?.latitude || '',
  longitude: initialData?.longitude || '',
  coordinateSource: initialData?.coordinateSource || '',
  coordinatesConfirmed: initialData?.coordinatesConfirmed ?? false,
  premisesPhotoName: initialData?.premisesPhotoName || '',
  premisesPhotoId: initialData?.premisesPhotoId || '',
});
