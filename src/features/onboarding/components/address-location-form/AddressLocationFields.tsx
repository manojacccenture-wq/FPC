import { Controller } from 'react-hook-form';
import type {
  Control,
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from 'react-hook-form';
import { ChevronRight } from 'lucide-react';
import { Input } from '../../../../shared/components/Input';
import { Select } from '../../../../shared/components/Select';
import { LgdStateDistrictFields } from '../../../locations/components/LgdStateDistrictFields';
import { VillageInfiniteSelect } from '../../../locations/components/VillageInfiniteSelect';
import { addressLocationGuidance } from '../../constants/fieldGuidance';
import type { AddressLocationFormValues } from '../../schemas/addressLocation.schema';
import { CoordinateLocationControl } from '../CoordinateLocationControl';
import { BLOCK_OPTIONS, GRAM_PANCHAYAT_OPTIONS } from './addressLocationConstants';
import type { useAddressCoordinates } from './useAddressCoordinates';

export type AddressCoordinatesState = ReturnType<typeof useAddressCoordinates>;

export interface AddressLocationFieldsProps {
  control: Control<AddressLocationFormValues>;
  register: UseFormRegister<AddressLocationFormValues>;
  watch: UseFormWatch<AddressLocationFormValues>;
  setValue: UseFormSetValue<AddressLocationFormValues>;
  errors: FieldErrors<AddressLocationFormValues>;
  isReadOnly: boolean;
  coordinates: AddressCoordinatesState;
}

export const AddressLocationFields = ({
  control,
  register,
  watch,
  setValue,
  errors,
  isReadOnly,
  coordinates,
}: AddressLocationFieldsProps) => {
  const {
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
  } = coordinates;

  // Registration is read once per render so the extra handlers below can run after
  // React Hook Form's own change/blur logic has stored the new value.
  const streetAddressField = register('streetAddress');
  const pinCodeField = register('pinCode');
  const latitudeField = register('latitude');
  const longitudeField = register('longitude');

  return (
    <>
      {/* Row 1: Street Address & State */}
      <Input
        id="fpc-street-address"
        guidance={addressLocationGuidance.streetAddress}
        label="Registered office street address *"
        required
        disabled={isReadOnly}
        placeholder="Enter registered office address"
        error={errors.streetAddress?.message}
        {...streetAddressField}
        onBlur={(event) => {
          streetAddressField.onBlur(event);
          handleAddressBlur();
        }}
      />
      <LgdStateDistrictFields
        control={control}
        setValue={setValue}
        stateId="fpc-state"
        districtId="fpc-district"
        stateCodeName="stateCode"
        stateNameField="state"
        districtCodeName="districtCode"
        districtNameField="district"
        disabled={isReadOnly}
        stateError={errors.state?.message || errors.stateCode?.message}
        districtError={errors.district?.message || errors.districtCode?.message}
        onStateChanged={() => {
          setValue('villageCode', null, { shouldDirty: true });
          setValue('village', '', { shouldDirty: true });
          handleAddressBlur();
        }}
        onDistrictChanged={() => {
          setValue('villageCode', null, { shouldDirty: true });
          setValue('village', '', { shouldDirty: true });
          handleAddressBlur();
        }}
      />
      <Controller
        control={control}
        name="block"
        render={({ field }) => (
          <Select
            id="fpc-block"
            guidance={addressLocationGuidance.block}
            label="Block *"
            required
            disabled={isReadOnly}
            options={BLOCK_OPTIONS}
            trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
            error={errors.block?.message}
            value={field.value}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={() => {
              field.onBlur();
              handleAddressBlur();
            }}
          />
        )}
      />

      {/* Row 3: Gram Panchayat & Village */}
      <Controller
        control={control}
        name="gramPanchayat"
        render={({ field }) => (
          <Select
            id="fpc-gp"
            guidance={addressLocationGuidance.gramPanchayat}
            label="Gram Panchayat *"
            required
            disabled={isReadOnly}
            options={GRAM_PANCHAYAT_OPTIONS}
            placeholder="Select Gram Panchayat"
            trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
            error={errors.gramPanchayat?.message}
            value={field.value}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={() => {
              field.onBlur();
              handleAddressBlur();
            }}
          />
        )}
      />
      <Controller
        control={control}
        name="villageCode"
        render={({ field }) => {
          const currentDistrictCode = watch('districtCode');
          const currentVillageName = watch('village');
          const fallbackOpt =
            field.value && currentVillageName
              ? { value: field.value, label: currentVillageName }
              : null;
          return (
            <VillageInfiniteSelect
              id="fpc-village"
              guidance={addressLocationGuidance.village}
              label="Village *"
              required
              disabled={isReadOnly}
              districtCode={currentDistrictCode}
              selectedOptionFallback={fallbackOpt}
              trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
              error={errors.village?.message || errors.villageCode?.message}
              value={field.value ?? ''}
              onChange={(e) => {
                const nextCode = e.target.value ? Number(e.target.value) : null;
                const selectedLabel =
                  e.target.selectedOptions?.[0]?.text ??
                  e.target.options?.[e.target.selectedIndex]?.text ??
                  '';
                field.onChange(nextCode);
                setValue('village', nextCode ? selectedLabel : '', {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                handleAddressBlur();
              }}
              onBlur={() => {
                field.onBlur();
                handleAddressBlur();
              }}
            />
          );
        }}
      />

      {/* Row 4: PIN code & Office mobile number */}
      <Input
        id="fpc-pincode"
        guidance={addressLocationGuidance.pinCode}
        label="PIN code *"
        required
        disabled={isReadOnly}
        placeholder="Enter PIN code"
        helperText="6 digits"
        error={errors.pinCode?.message}
        {...pinCodeField}
        onBlur={(event) => {
          pinCodeField.onBlur(event);
          handleAddressBlur();
        }}
      />
      <Input
        id="fpc-office-mobile"
        guidance={addressLocationGuidance.officeMobile}
        type="tel"
        label="Office mobile number *"
        required
        disabled={isReadOnly}
        placeholder="+91 9437890123"
        error={errors.officeMobile?.message}
        {...register('officeMobile')}
      />

      {/* Row 5: Official email (full-width) */}
      <Input
        id="fpc-official-email"
        containerClassName="col-span-1 md:col-span-2"
        guidance={addressLocationGuidance.officialEmail}
        type="email"
        label="Official email address *"
        required
        disabled={isReadOnly}
        placeholder="admin@kalinganagarfpc.in"
        error={errors.officialEmail?.message}
        {...register('officialEmail')}
      />

      {/* Row 6: Latitude & Longitude (side by side) */}
      <Input
        id="fpc-latitude"
        guidance={addressLocationGuidance.latitude}
        label="Latitude *"
        required
        disabled={isReadOnly}
        placeholder="Enter latitude"
        helperText={sourceHelperText}
        error={errors.latitude?.message}
        {...latitudeField}
        onChange={(event) => {
          latitudeField.onChange(event);
          handleManualCoordinateChange();
        }}
      />

      <Input
        id="fpc-longitude"
        guidance={addressLocationGuidance.longitude}
        label="Longitude *"
        required
        disabled={isReadOnly}
        placeholder="Enter longitude"
        helperText={sourceHelperText}
        error={errors.longitude?.message}
        {...longitudeField}
        onChange={(event) => {
          longitudeField.onChange(event);
          handleManualCoordinateChange();
        }}
      />

      {/* Row 7: location detection (full-width) */}
      <div className="col-span-1 md:col-span-2">
        <CoordinateLocationControl
          isReadOnly={isReadOnly}
          gpsStatus={gps.status}
          gpsMessage={gps.message}
          gpsCoordinates={gps.coordinates}
          accuracyMeters={gps.accuracyMeters}
          onDetect={() => {
            void handleDetect();
          }}
          geocodingStatus={geocoding.status}
          geocodingMessage={geocoding.message}
          conflict={conflict}
          onResolveConflict={handleResolveConflict}
          source={coordinateSource}
          requiresConfirmation={requiresConfirmation}
          confirmed={coordinatesConfirmed}
          onConfirmationChange={handleConfirmationChange}
        />
      </div>
    </>
  );
};
