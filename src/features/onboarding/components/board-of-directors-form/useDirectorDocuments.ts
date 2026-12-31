import { useMemo, useState } from 'react';
import type { UseFormSetError } from 'react-hook-form';
import { useFilePreviews } from '../../../../shared/hooks/useFilePreviews';
import { API_BASE_URL } from '../../../../shared/config/env';
import { FPC_ENDPOINTS } from '../../../../shared/api/endpoints/fpc.endpoints';
import { INVITATION_ENDPOINTS } from '../../../../shared/api/endpoints/invitations.endpoints';
import {
  DIRECTOR_IDENTITY_DOCUMENTS,
  directorUploadKey,
  type DirectorDocumentNameField,
  type DirectorDocumentsFileMap,
} from '../../constants/documentTypes';
import type { BoardOfDirectorsFormValues } from '../../schemas/boardOfDirectors.schema';
import {
  buildDirectorPreviewKey,
  validateDirectorFile,
} from './directorFormUtils';

export interface UseDirectorDocumentsOptions {
  initialPendingFiles?: DirectorDocumentsFileMap;
  fpcId?: string;
  invitationToken?: string;
  setError: UseFormSetError<BoardOfDirectorsFormValues>;
}

export function useDirectorDocuments({
  initialPendingFiles,
  fpcId,
  invitationToken,
  setError,
}: UseDirectorDocumentsOptions) {
  const initialPreviewMap = useMemo(() => {
    const map: Record<string, File> = {};
    if (initialPendingFiles) {
      for (const [key, upload] of Object.entries(initialPendingFiles)) {
        if (upload?.file) map[key] = upload.file;
      }
    }
    return map;
  }, [initialPendingFiles]);

  // Thumbnails for image uploads, keyed per director row and per document slot.
  const { previews: filePreviews, setFile: setFilePreview, clearFile } = useFilePreviews(initialPreviewMap);

  // Selected identity-document files stay in memory until Step 4 is submitted or Final Submit runs.
  const [directorFiles, setDirectorFiles] = useState<DirectorDocumentsFileMap>(() => initialPendingFiles ?? {});

  const previewKey = (directorId: string, field: 'photographName' | 'identityDocName') =>
    buildDirectorPreviewKey(directorId, field);

  const directorNamePath = (index: number, field: DirectorDocumentNameField) =>
    `directors.${index}.${field}` as `directors.${number}.${DirectorDocumentNameField}`;

  const handleDirectorFileSelected = (
    index: number,
    directorKey: string,
    field: DirectorDocumentNameField,
    file: File
  ) => {
    const validationError = validateDirectorFile(file);
    if (validationError) {
      setError(directorNamePath(index, field), { type: 'manual', message: validationError });
      return;
    }

    const config = DIRECTOR_IDENTITY_DOCUMENTS.find((doc) => doc.key === field);
    if (!config) return;

    const key = directorUploadKey(directorKey, field);
    setDirectorFiles((previous) => ({
      ...previous,
      [key]: { directorKey, field, documentType: config.documentType, file },
    }));
    setFilePreview(key, file);
  };

  const handleDirectorFileCleared = (directorKey: string, field: DirectorDocumentNameField) => {
    const key = directorUploadKey(directorKey, field);
    clearFile(key);
    setDirectorFiles((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const clearDirectorUploads = (directorKey: string) => {
    DIRECTOR_IDENTITY_DOCUMENTS.forEach((doc) => clearFile(directorUploadKey(directorKey, doc.key)));
    setDirectorFiles((previous) => {
      const next: DirectorDocumentsFileMap = {};
      for (const [key, upload] of Object.entries(previous)) {
        if (upload.directorKey !== directorKey) next[key] = upload;
      }
      return next;
    });
  };

  const storedDocumentUrl = (documentId?: string) => {
    if (!documentId) return null;
    if (fpcId) return `${API_BASE_URL}${FPC_ENDPOINTS.DOCUMENT_CONTENT(fpcId, documentId)}`;
    if (invitationToken) {
      return `${API_BASE_URL}${INVITATION_ENDPOINTS.DOCUMENT_CONTENT(invitationToken, documentId)}`;
    }
    return null;
  };

  return {
    filePreviews,
    setFilePreview,
    clearFile,
    directorFiles,
    previewKey,
    handleDirectorFileSelected,
    handleDirectorFileCleared,
    clearDirectorUploads,
    storedDocumentUrl,
  };
}

export type DirectorDocumentsState = ReturnType<typeof useDirectorDocuments>;
