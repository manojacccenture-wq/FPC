import { useCallback, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { Alert, Card, FileUpload } from '../../../shared/components';
import type { FileUploadState } from '../../../shared/components';
import { ImagePreview } from '../../../shared/components/ImagePreview';
import { useAppSelector } from '../../../app/store/hooks';
import { useUploadMemberDocumentMutation } from '../../identity/api/identityApi';
import { useFilePreviews } from '../../../shared/hooks/useFilePreviews';
import { usePageLoading } from '../../../shared/loading';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import {
  FARMER_DOCUMENT_OWNER_SCOPE,
  FARMER_PHOTO_DOCUMENT_TYPE,
  useFarmerPhoto,
} from '../hooks/useFarmerPhoto';

export interface FarmerPhotoUploadProps {
  /** The farmer draft id; this is what the photograph is stored against. */
  farmerId?: string | null;
  readOnly?: boolean;
}

const PHOTO_PREVIEW_KEY = 'farmerPhoto';
const MAX_PHOTO_SIZE_MB = 2;

const newIdempotencyKey = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `farmer-photo-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * Optional farmer portrait for Step 1.
 *
 * Reuses the existing member-document upload: the binary goes to Cloudinary and
 * only metadata is written to `fpc_documents` with `owner_scope = FARMER`,
 * `document_type = FarmerPhoto` and `farmer_id`. Nothing here is required, so the
 * card never blocks a draft save or the final submission.
 */
export const FarmerPhotoUpload: React.FC<FarmerPhotoUploadProps> = ({
  farmerId,
  readOnly = false,
}) => {
  const isOnline = useAppSelector((state) => state.sync.isOnline);
  const { withPageLoading } = usePageLoading();
  const { photoDocument, photoUrl, isLoading } = useFarmerPhoto(farmerId);
  const [uploadPhoto, { isLoading: isUploading }] = useUploadMemberDocumentMutation();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const lastFileRef = useRef<File | null>(null);
  const { previews, setFile, clearFile } = useFilePreviews();

  const upload = useCallback(
    async (file: File) => {
      if (!farmerId || !isOnline) return;
      lastFileRef.current = file;
      setUploadError(null);

      const formData = new FormData();
      formData.append('OwnerScope', FARMER_DOCUMENT_OWNER_SCOPE);
      formData.append('OwnerId', farmerId);
      formData.append('DocumentType', FARMER_PHOTO_DOCUMENT_TYPE);
      formData.append('File', file, file.name);

      try {
        await withPageLoading(
          () =>
            uploadPhoto({
              ownerScope: FARMER_DOCUMENT_OWNER_SCOPE,
              ownerId: farmerId,
              formData,
              idempotencyKey: newIdempotencyKey(),
            }).unwrap(),
          { message: 'Uploading farmer photograph…' }
        );
      } catch (err: unknown) {
        // Keep nothing misleading on screen: the stored photo (or placeholder) stays.
        clearFile(PHOTO_PREVIEW_KEY);
        setUploadError(
          resolveErrorMessage(err, 'The photograph could not be uploaded. Please retry.')
        );
      }
    },
    [farmerId, isOnline, uploadPhoto, clearFile, withPageLoading]
  );

  const handleFileSelect = (file: File) => {
    setFile(PHOTO_PREVIEW_KEY, file);
    void upload(file);
  };

  const handleRetry = () => {
    const file = lastFileRef.current;
    if (!file) return;
    setFile(PHOTO_PREVIEW_KEY, file);
    void upload(file);
  };

  const missingFarmerId = !farmerId;
  const offlineBlocked = !missingFarmerId && !isOnline;
  const isDisabled = readOnly || missingFarmerId || offlineBlocked;

  const displayUrl = previews[PHOTO_PREVIEW_KEY] ?? photoUrl;

  let uploadState: FileUploadState = 'idle';
  if (isDisabled) uploadState = 'disabled';
  else if (isUploading) uploadState = 'uploading';
  else if (uploadError) uploadState = 'failed';
  else if (photoDocument) uploadState = 'ready';

  const helperText = missingFarmerId
    ? 'Save the draft first'
    : offlineBlocked
      ? 'Unavailable offline'
      : `PNG, JPG or WebP • Maximum ${MAX_PHOTO_SIZE_MB} MB`;

  return (
    <Card className="p-4 sm:p-5 border border-neutral-200 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <ImagePreview
            src={displayUrl}
            alt="Farmer photograph"
            size="lg"
            fallbackText="No photo"
          />
          <span className="text-[11px] text-secondary">
            {isUploading
              ? 'Uploading...'
              : uploadError
                ? 'Upload failed'
                : isLoading && !displayUrl
                  ? 'Loading...'
                  : photoDocument
                    ? 'Saved'
                    : 'Optional'}
          </span>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#0F4C36]" />
            <h3 className="text-sm font-semibold text-primary">Farmer photograph</h3>
          </div>
          <p className="text-xs text-secondary">
            Optional. When present it is printed in the photograph area of the registration form.
          </p>

          <FileUpload
            id="farmer-photo-upload"
            variant="dashed"
            state={uploadState}
            accept="image/png,image/jpeg,image/webp"
            maxSizeMB={MAX_PHOTO_SIZE_MB}
            fileName={photoDocument?.fileName}
            promptText={photoDocument ? 'Replace photograph' : 'Upload photograph'}
            helperText={helperText}
            onFileSelect={handleFileSelect}
            onRetry={handleRetry}
          />

          {missingFarmerId && (
            <p className="text-xs text-secondary" role="status">
              Save the draft (Save as Draft) to generate the farmer ID, then upload the photograph —
              no need to restart the registration.
            </p>
          )}

          {offlineBlocked && (
            <p className="text-xs text-secondary" role="status">
              Photograph upload needs an internet connection. Everything else keeps working offline
              and the photograph is never stored on this device.
            </p>
          )}

          {uploadError && (
            <Alert tone="danger" variant="soft" size="sm">
              {uploadError}
            </Alert>
          )}
        </div>
      </div>
    </Card>
  );
};

export default FarmerPhotoUpload;
