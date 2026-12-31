import { useRef, useState } from 'react';
import type { UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { useFilePreviews } from '../../../../shared/hooks/useFilePreviews';
import { API_BASE_URL } from '../../../../shared/config/env';
import { FPC_ENDPOINTS } from '../../../../shared/api/endpoints/fpc.endpoints';
import { INVITATION_ENDPOINTS } from '../../../../shared/api/endpoints/invitations.endpoints';
import type { AddressLocationFormValues } from '../../schemas/addressLocation.schema';
import type { StoredFpcDocument } from '../FpcLogoDocumentsForm';
import {
  validatePremisesPhotoFile,
  type AddressLocationFileMap,
} from '../../utils/documentUpload';

export interface UsePremisesPhotoOptions {
  initialPendingFiles?: AddressLocationFileMap;
  storedDocuments?: StoredFpcDocument[] | null;
  fpcId?: string;
  invitationToken?: string;
  watch: UseFormWatch<AddressLocationFormValues>;
  setValue: UseFormSetValue<AddressLocationFormValues>;
}

export function usePremisesPhoto({
  initialPendingFiles,
  storedDocuments,
  fpcId,
  invitationToken,
  watch,
  setValue,
}: UsePremisesPhotoOptions) {
  const { previews, setFile: setPreviewFile, clearFile: clearPreviewFile } = useFilePreviews(
    initialPendingFiles?.premisesPhoto ? { premisesPhoto: initialPendingFiles.premisesPhoto } : undefined
  );
  const [selectedFiles, setSelectedFiles] = useState<AddressLocationFileMap>(() => initialPendingFiles ?? {});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const watchedPhotoName = watch('premisesPhotoName') ?? '';
  const watchedPhotoId = watch('premisesPhotoId') ?? '';

  const matchingStoredPhoto = storedDocuments?.find(
    (d) =>
      d.documentType.toLowerCase() === 'businesslocationphoto' ||
      d.documentType.toLowerCase() === 'premisesphoto'
  );
  const resolvedPhotoId =
    watchedPhotoId ||
    (watchedPhotoName && matchingStoredPhoto?.fileName === watchedPhotoName
      ? matchingStoredPhoto.id
      : '');
  const serverPhotoUrl = resolvedPhotoId
    ? fpcId
      ? `${API_BASE_URL}${FPC_ENDPOINTS.DOCUMENT_CONTENT(fpcId, resolvedPhotoId)}`
      : invitationToken
        ? `${API_BASE_URL}${INVITATION_ENDPOINTS.DOCUMENT_CONTENT(invitationToken, resolvedPhotoId)}`
        : null
    : null;
  const displayPhotoUrl = previews.premisesPhoto || (watchedPhotoName ? serverPhotoUrl : null);

  const handlePhotoSelect = (file: File) => {
    const validationError = validatePremisesPhotoFile(file);
    if (validationError) {
      setPhotoError(validationError);
      return;
    }

    setPhotoError(null);
    setValue('premisesPhotoName', file.name, { shouldDirty: true });
    // Clear previous document ID so replacement triggers upload instead of reusing stale ID.
    setValue('premisesPhotoId', '', { shouldDirty: true });
    setSelectedFiles({ premisesPhoto: file });
    setPreviewFile('premisesPhoto', file);
  };

  const handleRemovePhoto = () => {
    setPhotoError(null);
    setValue('premisesPhotoName', '', { shouldDirty: true });
    setValue('premisesPhotoId', '', { shouldDirty: true });
    setSelectedFiles({});
    clearPreviewFile('premisesPhoto');
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  return {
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
  };
}
