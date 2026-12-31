import type { RefObject } from 'react';
import { Camera, Eye, X } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { FileUpload } from '../../../../shared/components/FileUpload';
import { ImagePreview } from '../../../../shared/components/ImagePreview';
import { InfoTooltip } from '../../../../shared/components/InfoTooltip';
import { addressLocationGuidance } from '../../constants/fieldGuidance';
import {
  ACCEPTED_PREMISES_PHOTO_ACCEPT,
  MAX_PREMISES_PHOTO_MB,
  type AddressLocationFileMap,
} from '../../utils/documentUpload';

export interface PremisesPhotoSectionProps {
  isReadOnly: boolean;
  displayPhotoUrl: string | null;
  serverPhotoUrl: string | null;
  watchedPhotoName: string;
  selectedFiles: AddressLocationFileMap;
  photoError: string | null;
  cameraInputRef: RefObject<HTMLInputElement | null>;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  onPhotoSelect: (file: File) => void;
  onRemovePhoto: () => void;
  onClearPhotoError: () => void;
}

export const PremisesPhotoSection = ({
  isReadOnly,
  displayPhotoUrl,
  serverPhotoUrl,
  watchedPhotoName,
  selectedFiles,
  photoError,
  cameraInputRef,
  uploadInputRef,
  onPhotoSelect,
  onRemovePhoto,
  onClearPhotoError,
}: PremisesPhotoSectionProps) => {
  return (
    <div className="col-span-1 md:col-span-2 pt-2 border-t border-neutral-200/70 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-0.5">
            <label className="text-primary font-semibold block">
              GPS Photo Attachment <span className="font-normal text-secondary">(Optional)</span>
            </label>
            <InfoTooltip
              guidance={addressLocationGuidance.premisesPhotoName}
              fieldLabel="GPS Photo Attachment"
            />
          </div>
          <p className="text-xs text-secondary mt-0.5">
            Take or upload a photograph of the physical FPC business premises (not a map screenshot).
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <ImagePreview
          src={displayPhotoUrl}
          alt="Business premises photograph"
          size="lg"
          fallbackText="No photo"
        />

        {isReadOnly ? (
          <div className="flex-1 w-full border border-neutral-200 rounded-2xl p-4 bg-neutral-50/50 space-y-2">
            <div className="font-semibold text-primary text-sm truncate">
              {watchedPhotoName || 'No business premises photograph attached'}
            </div>
            <small className="text-secondary block">
              PNG, JPG, JPEG, WebP
            </small>
            {serverPhotoUrl && watchedPhotoName && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                leadingIcon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => window.open(serverPhotoUrl, '_blank', 'noopener,noreferrer')}
                className="rounded-lg text-xs font-semibold bg-brand-soft text-brand hover:bg-forest-100"
              >
                View saved photo
              </Button>
            )}
          </div>
        ) : (
          <div className="flex-1 w-full space-y-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept={ACCEPTED_PREMISES_PHOTO_ACCEPT}
              capture="environment"
              className="hidden"
              aria-label="Take business premises photo with camera"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onPhotoSelect(file);
                e.target.value = '';
              }}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leadingIcon={<Camera className="w-4 h-4" />}
                onClick={() => cameraInputRef.current?.click()}
                className="rounded-xl bg-brand-soft text-brand hover:bg-forest-100 font-semibold text-xs"
              >
                Take Photo
              </Button>
              <span className="text-xs text-secondary">
                or choose/drag an existing photo below
              </span>
            </div>

            <FileUpload
              ref={uploadInputRef}
              id="fpc-premises-photo-upload"
              variant="dashed"
              accept={ACCEPTED_PREMISES_PHOTO_ACCEPT}
              maxSizeMB={MAX_PREMISES_PHOTO_MB}
              state={photoError ? 'failed' : selectedFiles.premisesPhoto ? 'ready' : 'idle'}
              fileName={watchedPhotoName || undefined}
              promptText={watchedPhotoName ? 'Replace photo' : 'Choose photo from device'}
              helperText={`PNG, JPG, JPEG or WebP • Maximum ${MAX_PREMISES_PHOTO_MB} MB`}
              errorMessage={photoError ?? undefined}
              onFileSelect={onPhotoSelect}
              onRetry={onClearPhotoError}
            />

            {(watchedPhotoName || selectedFiles.premisesPhoto) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-medium text-primary truncate max-w-[260px]">
                    {watchedPhotoName}
                  </span>
                  {serverPhotoUrl && !selectedFiles.premisesPhoto && (
                    <button
                      type="button"
                      onClick={() => window.open(serverPhotoUrl, '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" /> View saved photo
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRemovePhoto}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" /> Remove photo
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
