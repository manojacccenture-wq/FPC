import { Controller } from 'react-hook-form';
import type {
  Control,
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form';
import { Input } from '../../../../shared/components/Input';
import { Select } from '../../../../shared/components/Select';
import { DatePicker } from '../../../../shared/components/DatePicker';
import { Button } from '../../../../shared/components/Button';
import { FormField } from '../../../../shared/components/FormField';
import { FileUpload } from '../../../../shared/components/FileUpload';
import { DirectorIdentityDocuments } from '../DirectorIdentityDocuments';
import { directorGuidance } from '../../constants/fieldGuidance';
import type { BoardOfDirectorsFormValues } from '../../schemas/boardOfDirectors.schema';
import type { ValidationTarget } from '../../types';
import {
  ACTIVE_STATUS_OPTIONS,
  DESIGNATION_OPTIONS,
  GENDER_OPTIONS,
  SOCIAL_CATEGORY_OPTIONS,
  TODAY,
  getDirectorInitials,
} from './directorFormUtils';
import type { DirectorDocumentsState } from './useDirectorDocuments';

type DirectorsErrors = NonNullable<FieldErrors<BoardOfDirectorsFormValues>['directors']>;
export type DirectorFieldErrors = DirectorsErrors[number];

export interface DirectorCardProps {
  index: number;
  directorRow: { id: string };
  liveDirector: BoardOfDirectorsFormValues['directors'][number];
  directorErrors?: DirectorFieldErrors;
  totalDirectors: number;
  isReadOnly: boolean;
  control: Control<BoardOfDirectorsFormValues>;
  register: UseFormRegister<BoardOfDirectorsFormValues>;
  setValue: UseFormSetValue<BoardOfDirectorsFormValues>;
  validationTarget?: ValidationTarget | null;
  documents: DirectorDocumentsState;
  onDelete: () => void;
}

export const DirectorCard = ({
  index,
  directorRow,
  liveDirector,
  directorErrors,
  totalDirectors,
  isReadOnly,
  control,
  register,
  setValue,
  validationTarget,
  documents,
  onDelete,
}: DirectorCardProps) => {
  const {
    filePreviews,
    previewKey,
    setFilePreview,
    handleDirectorFileSelected,
    handleDirectorFileCleared,
    storedDocumentUrl,
  } = documents;

  const initials = getDirectorInitials(liveDirector.fullName);

  return (
    <div className="rounded-2xl border border-neutral-200/80 p-5 sm:p-6 bg-white space-y-5 shadow-2xs">
      {/* Director Card Header */}
      <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-brand-soft text-brand font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-primary">
              Director #{index + 1} • {liveDirector.fullName || 'New Director'}
            </h3>
            <p className="text-xs text-secondary mt-0.5">
              {liveDirector.designation || 'Director'} • DIN{' '}
              {liveDirector.din || 'not entered'} •{' '}
              {liveDirector.activeStatus || 'Not enacted'}
            </p>
          </div>
        </div>

        {totalDirectors > 1 && !isReadOnly && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onDelete}
            className="h-8 px-5 rounded-lg text-xs font-semibold shadow-2xs"
          >
            Delete
          </Button>
        )}
      </div>

      {/* Director Inputs Grid: 6 Rows */}
      <div className="space-y-4">
        {/* Row 1: Full name & DIN */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <Input
            id={`director-name-${index}`}
            guidance={directorGuidance.fullName}
            label="Director full name *"
            required
            disabled={isReadOnly}
            placeholder="Enter full name"
            error={directorErrors?.fullName?.message}
            {...register(`directors.${index}.fullName`)}
          />
          <Input
            id={`director-din-${index}`}
            guidance={directorGuidance.din}
            label="DIN *"
            required
            disabled={isReadOnly}
            placeholder="Enter DIN"
            helperText="8 digits"
            error={directorErrors?.din?.message}
            {...register(`directors.${index}.din`)}
          />
        </div>

        {/* Row 2: Designation & Gender */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <Controller
            control={control}
            name={`directors.${index}.designation`}
            render={({ field }) => (
              <Select
                id={`director-desig-${index}`}
                guidance={directorGuidance.designation}
                label="Designation *"
                required
                disabled={isReadOnly}
                options={DESIGNATION_OPTIONS}
                placeholder="Select designation"
                error={directorErrors?.designation?.message}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
              />
            )}
          />
          <Controller
            control={control}
            name={`directors.${index}.gender`}
            render={({ field }) => (
              <Select
                id={`director-gender-${index}`}
                guidance={directorGuidance.gender}
                label="Gender *"
                required
                disabled={isReadOnly}
                options={GENDER_OPTIONS}
                placeholder="Select gender"
                error={directorErrors?.gender?.message}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        {/* Row 3: Appointment date, Date of birth & Mobile number */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4">
          <Controller
            control={control}
            name={`directors.${index}.appointmentDate`}
            render={({ field }) => (
              <DatePicker
                id={`director-date-${index}`}
                guidance={directorGuidance.appointmentDate}
                label="Appointment date *"
                required
                disabled={isReadOnly}
                placeholder="dd-mm-yyyy"
                error={directorErrors?.appointmentDate?.message}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <Controller
            control={control}
            name={`directors.${index}.dateOfBirth`}
            render={({ field }) => (
              <DatePicker
                id={`director-dob-${index}`}
                guidance={directorGuidance.dateOfBirth}
                label="Date of birth *"
                required
                disabled={isReadOnly}
                placeholder="dd-mm-yyyy"
                maxDate={TODAY}
                error={directorErrors?.dateOfBirth?.message}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <Input
            id={`director-mobile-${index}`}
            guidance={directorGuidance.mobileNumber}
            label="Mobile number *"
            required
            disabled={isReadOnly}
            placeholder="Enter mobile number"
            error={directorErrors?.mobileNumber?.message}
            {...register(`directors.${index}.mobileNumber`)}
          />
        </div>

        {/* Row 4: Email address & Director PAN */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <Input
            id={`director-email-${index}`}
            type="email"
            guidance={directorGuidance.email}
            label="Email address"
            disabled={isReadOnly}
            placeholder="Enter email address"
            error={directorErrors?.email?.message}
            {...register(`directors.${index}.email`)}
          />
          <Input
            id={`director-pan-${index}`}
            guidance={directorGuidance.pan}
            label="Director PAN *"
            required
            disabled={isReadOnly}
            placeholder="Enter PAN"
            helperText="10 characters"
            error={directorErrors?.pan?.message}
            {...register(`directors.${index}.pan`)}
          />
        </div>

        {/* Row 5: Social category & Active status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <Controller
            control={control}
            name={`directors.${index}.socialCategory`}
            render={({ field }) => (
              <Select
                id={`director-social-${index}`}
                guidance={directorGuidance.socialCategory}
                label="Social category"
                disabled={isReadOnly}
                options={SOCIAL_CATEGORY_OPTIONS}
                placeholder="Select social category"
                error={directorErrors?.socialCategory?.message}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
              />
            )}
          />
          <Controller
            control={control}
            name={`directors.${index}.activeStatus`}
            render={({ field }) => (
              <Select
                id={`director-status-${index}`}
                guidance={directorGuidance.activeStatus}
                label="Active status *"
                required
                disabled={isReadOnly}
                options={ACTIVE_STATUS_OPTIONS}
                placeholder="Select status"
                error={directorErrors?.activeStatus?.message}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        {/* Row 6: Photograph (legacy identity document shown only when already saved) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 pt-1">
          <Controller
            control={control}
            name={`directors.${index}.photographName`}
            render={({ field }) => (
              <FormField label="Photograph" guidance={directorGuidance.photographName}>
                {isReadOnly ? (
                  <div className="w-full rounded-2xl border border-neutral-200 p-4 bg-neutral-50/50 flex items-center gap-2">
                    <span className="font-semibold text-primary text-xs truncate">
                      {field.value || 'No photograph uploaded'}
                    </span>
                  </div>
                ) : (
                  <FileUpload
                    variant="dashed"
                    accept="image/*,application/pdf"
                    maxSizeMB={5}
                    fileName={field.value}
                    promptText="Upload photograph"
                    helperText="PDF, PNG or JPG • Maximum 5 MB (or password-protected)"
                    previewUrl={filePreviews[previewKey(directorRow.id, 'photographName')]}
                    previewAlt="Director photograph"
                    onFileSelect={(file) => {
                      field.onChange(file.name);
                      setFilePreview(previewKey(directorRow.id, 'photographName'), file);
                    }}
                  />
                )}
              </FormField>
            )}
          />

          {liveDirector.identityDocName?.trim() && (
          <Controller
            control={control}
            name={`directors.${index}.identityDocName`}
            render={({ field }) => (
              <FormField
                label="Identity document (legacy attachment)"
                guidance={directorGuidance.identityDocName}
              >
                {isReadOnly ? (
                  <div className="w-full rounded-2xl border border-neutral-200 p-4 bg-neutral-50/50 flex items-center gap-2">
                    <span className="font-semibold text-primary text-xs truncate">
                      {field.value || 'No identity document uploaded'}
                    </span>
                  </div>
                ) : (
                  <FileUpload
                    variant="dashed"
                    accept="image/*,application/pdf"
                    maxSizeMB={5}
                    fileName={field.value}
                    promptText="Attach identity document"
                    helperText="PDF, PNG or JPG • Maximum 5 MB (or password-protected)"
                    previewUrl={filePreviews[previewKey(directorRow.id, 'identityDocName')]}
                    previewAlt="Director identity document"
                    onFileSelect={(file) => {
                      field.onChange(file.name);
                      setFilePreview(previewKey(directorRow.id, 'identityDocName'), file);
                    }}
                  />
                )}
              </FormField>
            )}
          />
          )}
        </div>

        {/* Mandatory identity documents: one set per director, associated by directorKey */}
        <DirectorIdentityDocuments
          index={index}
          directorKey={liveDirector.directorKey}
          director={liveDirector}
          control={control}
          setValue={setValue}
          forceOpen={
            (validationTarget?.error.step === 4 &&
              validationTarget.error.directorKey === liveDirector.directorKey) ||
            Boolean(
              directorErrors?.aadhaarDocName ||
                directorErrors?.panDocName ||
                directorErrors?.voterIdDocName
            )
          }
          errors={{
            aadhaarDocName: directorErrors?.aadhaarDocName,
            panDocName: directorErrors?.panDocName,
            voterIdDocName: directorErrors?.voterIdDocName,
          }}
          isReadOnly={isReadOnly}
          previews={filePreviews}
          onFileSelected={(field, file) =>
            handleDirectorFileSelected(index, liveDirector.directorKey, field, file)
          }
          onFileCleared={(field) => handleDirectorFileCleared(liveDirector.directorKey, field)}
          storedDocumentUrl={storedDocumentUrl}
        />
      </div>
    </div>
  );
};
