import { forwardRef, useImperativeHandle, type FormEvent } from 'react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
import {
  addressLocationSchema,
  type AddressLocationFormValues,
} from '../schemas/addressLocation.schema';
import type {
  FpcAddressLocationFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import type { StoredFpcDocument } from './FpcLogoDocumentsForm';
import type { AddressLocationFileMap } from '../utils/documentUpload';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';
import { buildAddressLocationFormValues } from './address-location-form/addressLocationConstants';
import { useAddressCoordinates } from './address-location-form/useAddressCoordinates';
import { usePremisesPhoto } from './address-location-form/usePremisesPhoto';
import { AddressLocationFields } from './address-location-form/AddressLocationFields';
import { PremisesPhotoSection } from './address-location-form/PremisesPhotoSection';

export interface FpcAddressLocationFormProps {
  initialData?: Partial<FpcAddressLocationFormData> | null;
  initialPendingFiles?: AddressLocationFileMap;
  onSubmit: (values: AddressLocationFormValues, files?: AddressLocationFileMap) => Promise<void> | void;
  onPreviousStep: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  /** Present when an authenticated FPC is viewing or completing its own registration. */
  fpcId?: string;
  /** Present during token-based onboarding; enables saved-file previews. */
  invitationToken?: string;
  storedDocuments?: StoredFpcDocument[] | null;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

export const FpcAddressLocationForm = forwardRef<
  StepFormHandle<AddressLocationFormValues, AddressLocationFileMap>,
  FpcAddressLocationFormProps
>(({
  initialData,
  initialPendingFiles,
  onSubmit,
  onPreviousStep,
  isReadOnly = false,
  onNextStep,
  fpcId,
  invitationToken,
  storedDocuments,
  stepErrors,
  validationTarget,
  isSaving = false,
}, ref) => {
  const formValues: AddressLocationFormValues = buildAddressLocationFormValues(initialData);

  // ZERO useEffect: initial values populated directly during component mount
  const {
    control,
    register,
    setError,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useFpcForm<AddressLocationFormValues>({
    schema: addressLocationSchema,
    defaultValues: formValues,
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });

  useStepValidationTarget(6, setError, stepErrors, validationTarget);

  const coordinates = useAddressCoordinates({ getValues, setValue, watch, isReadOnly });

  const {
    cameraInputRef,
    uploadInputRef,
    selectedFiles,
    photoError,
    setPhotoError,
    watchedPhotoName,
    serverPhotoUrl,
    displayPhotoUrl,
    handlePhotoSelect,
    handleRemovePhoto,
  } = usePremisesPhoto({
    initialPendingFiles,
    storedDocuments,
    fpcId,
    invitationToken,
    watch,
    setValue,
  });

  useImperativeHandle(
    ref,
    () => ({
      getDraftValues: () => getValues(),
      getDraftFiles: () => selectedFiles,
    }),
    [getValues, selectedFiles]
  );

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      await onSubmit(getValues(), selectedFiles);
    } catch (err: unknown) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormServerError errors={errors} />

      {/* Main Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
      >
        {/* Header with Step 06 Badge */}
        <div>
          <div className="flex items-center gap-3.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
              06
            </div>
            <div>
              <h3 className="text-primary">
                Address & location
              </h3>
              <p className="text-secondary mt-0.5">
                Use the details on your official company documents.
              </p>
            </div>
          </div>

          {/* Location Hierarchy Trail */}
          <small className="text-secondary font-medium mt-3 block">
            State → District → Block → Gram Panchayat → Village
          </small>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          <AddressLocationFields
            control={control}
            register={register}
            watch={watch}
            setValue={setValue}
            errors={errors}
            isReadOnly={isReadOnly}
            coordinates={coordinates}
          />

          {/* Row 8: Optional Business Premises GPS Photo Attachment (full-width) */}
          <PremisesPhotoSection
            isReadOnly={isReadOnly}
            displayPhotoUrl={displayPhotoUrl}
            serverPhotoUrl={serverPhotoUrl}
            watchedPhotoName={watchedPhotoName}
            selectedFiles={selectedFiles}
            photoError={photoError}
            cameraInputRef={cameraInputRef}
            uploadInputRef={uploadInputRef}
            onPhotoSelect={handlePhotoSelect}
            onRemovePhoto={handleRemovePhoto}
            onClearPhotoError={() => setPhotoError(null)}
          />
        </div>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onPreviousStep}
          className="rounded-full bg-brand-soft text-brand hover:bg-forest-100 px-6 py-2.5 text-xs font-semibold"
        >
          ← Previous Step
        </Button>
        {isReadOnly ? (
          onNextStep && (
            <Button
              type="button"
              variant="primary"
              onClick={onNextStep}
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Next: Business Activities →
            </Button>
          )
        ) : (
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting || isSaving}
            loadingText="Saving location..."
            className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            Save and Continue →
          </Button>
        )}
      </div>
    </form>
  );
});

FpcAddressLocationForm.displayName = 'FpcAddressLocationForm';
