import { useRef, useState } from 'react';
import type { UseFormGetValues, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { useDeviceLocation } from '../../../../shared/hooks/useDeviceLocation';
import { useLazyGeocodeAddressQuery } from '../../api/geocodingApi';
import {
  parseFieldCoordinates,
  resolveCoordinateAssignment,
} from '../../utils/coordinateAssignment';
import { addressKey, isCompleteAddress, toGeocodeAddress } from '../../utils/geocodeAddress';
import { formatCoordinate } from '../../../../shared/utils/coordinates';
import type { CoordinateSource, GeoCoordinates } from '../../../../shared/types/geolocation.types';
import { ADDRESS_GEOCODING_ENABLED } from '../../../../shared/config/env';
import type { AddressLocationFormValues } from '../../schemas/addressLocation.schema';
import type { CoordinateConflict } from '../CoordinateLocationControl';
import { GEOCODE_FAILURE_MESSAGE } from './addressLocationConstants';

export interface UseAddressCoordinatesOptions {
  getValues: UseFormGetValues<AddressLocationFormValues>;
  setValue: UseFormSetValue<AddressLocationFormValues>;
  watch: UseFormWatch<AddressLocationFormValues>;
  isReadOnly: boolean;
}

export function useAddressCoordinates({
  getValues,
  setValue,
  watch,
  isReadOnly,
}: UseAddressCoordinatesOptions) {
  const gps = useDeviceLocation();
  const [triggerGeocode] = useLazyGeocodeAddressQuery();
  const [geocoding, setGeocoding] = useState<{ status: 'idle' | 'loading' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [conflict, setConflict] = useState<CoordinateConflict | null>(null);

  /** Values this form wrote itself, so it may replace them later. */
  const lastAutoFilledRef = useRef<GeoCoordinates | null>(null);
  /** Guards against an older lookup resolving after a newer one. */
  const geocodeRequestRef = useRef(0);

  const latitudeValue = watch('latitude') ?? '';
  const longitudeValue = watch('longitude') ?? '';
  const coordinateSource = (watch('coordinateSource') ?? '') as CoordinateSource;
  const coordinatesConfirmed = watch('coordinatesConfirmed') === true;

  const writeCoordinates = (incoming: GeoCoordinates, source: 'gps' | 'geocoding') => {
    const decision = resolveCoordinateAssignment({
      latitude: getValues('latitude') ?? '',
      longitude: getValues('longitude') ?? '',
      lastAutoFilled: lastAutoFilledRef.current,
      currentSource: (getValues('coordinateSource') ?? '') as CoordinateSource,
      incomingSource: source,
      incoming,
    });

    if (decision.action === 'noop') {
      setConflict(null);
      return;
    }

    if (decision.action === 'conflict') {
      setConflict({
        incoming,
        incomingSource: source,
        current:
          parseFieldCoordinates(getValues('latitude') ?? '', getValues('longitude') ?? '') ?? incoming,
        currentSource: (getValues('coordinateSource') ?? '') as CoordinateSource,
      });
      return;
    }

    lastAutoFilledRef.current = incoming;
    setValue('latitude', formatCoordinate(incoming.latitude), { shouldDirty: true });
    setValue('longitude', formatCoordinate(incoming.longitude), { shouldDirty: true });
    setValue('coordinateSource', source, { shouldDirty: true });
    // Device coordinates are the administrator's position, not the office: they
    // need an explicit confirmation. Address coordinates describe the address itself.
    setValue('coordinatesConfirmed', source === 'geocoding', { shouldDirty: true });
    setConflict(null);
  };

  const handleDetect = async () => {
    setConflict(null);
    const outcome = await gps.detect();
    if (!outcome.ok) return;
    writeCoordinates(outcome.coordinates, 'gps');
  };

  const handleResolveConflict = (choice: 'incoming' | 'keep') => {
    if (!conflict) return;

    if (choice === 'keep') {
      setConflict(null);
      return;
    }

    lastAutoFilledRef.current = conflict.incoming;
    setValue('latitude', formatCoordinate(conflict.incoming.latitude), { shouldDirty: true });
    setValue('longitude', formatCoordinate(conflict.incoming.longitude), { shouldDirty: true });
    setValue('coordinateSource', conflict.incomingSource, { shouldDirty: true });
    setValue('coordinatesConfirmed', conflict.incomingSource === 'geocoding', { shouldDirty: true });
    setConflict(null);
  };

  const handleManualCoordinateChange = () => {
    lastAutoFilledRef.current = null;
    setConflict(null);
    if (getValues('coordinateSource') !== 'manual') {
      setValue('coordinateSource', 'manual', { shouldDirty: true });
      setValue('coordinatesConfirmed', true, { shouldDirty: true });
    }
  };

  const handleConfirmationChange = (checked: boolean) => {
    setValue('coordinatesConfirmed', checked, { shouldDirty: true, shouldValidate: true });
  };

  /** Looks up the entered address; triggered from field blur, never on mount. */
  const requestAddressGeocoding = async () => {
    if (!ADDRESS_GEOCODING_ENABLED || isReadOnly) return;

    const address = toGeocodeAddress(getValues());
    if (!isCompleteAddress(address)) return;

    const requestId = geocodeRequestRef.current + 1;
    geocodeRequestRef.current = requestId;
    setGeocoding({ status: 'loading', message: 'Looking up coordinates for this address…' });

    try {
      const result = await triggerGeocode(address).unwrap();

      // Drop stale responses: a newer lookup started, or the address changed.
      if (geocodeRequestRef.current !== requestId) return;
      if (addressKey(toGeocodeAddress(getValues())) !== addressKey(address)) return;

      setGeocoding({ status: 'idle', message: '' });
      writeCoordinates({ latitude: result.latitude, longitude: result.longitude }, 'geocoding');
    } catch {
      if (geocodeRequestRef.current !== requestId) return;
      setGeocoding({ status: 'error', message: GEOCODE_FAILURE_MESSAGE });
    }
  };

  const handleAddressBlur = () => {
    void requestAddressGeocoding();
  };

  const requiresConfirmation =
    coordinateSource === 'gps' &&
    latitudeValue.trim().length > 0 &&
    longitudeValue.trim().length > 0 &&
    !coordinatesConfirmed;

  const sourceHelperText =
    coordinateSource === 'gps'
      ? 'From your device location'
      : coordinateSource === 'geocoding'
        ? 'From the registered address'
        : coordinateSource === 'manual'
          ? 'Entered manually'
          : undefined;

  return {
    gps,
    geocoding,
    conflict,
    coordinateSource,
    coordinatesConfirmed,
    requiresConfirmation,
    sourceHelperText,
    handleDetect,
    handleResolveConflict,
    handleManualCoordinateChange,
    handleConfirmationChange,
    handleAddressBlur,
  };
}
