import { useState } from 'react';
import { useFilePreviews } from '../../../../shared/hooks/useFilePreviews';
import type { LogoDocumentsFileMap } from './logoDocumentsConfig';
import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';

export function useLogoDocumentsFiles(initialPendingFiles?: LogoDocumentsFileMap) {
  // Preview URLs are UI-only state; the file names themselves live in React Hook Form.
  // The hook owns every object URL and revokes them on unmount, so no step keeps its own.
  const { previews, setFile: setPreviewFile } = useFilePreviews(
    initialPendingFiles?.logoFileName ? { logo: initialPendingFiles.logoFileName } : undefined
  );

  // The actual File objects stay in memory and are uploaded on explicit save/final submit.
  // They are never written to Redux persistence, localStorage or IndexedDB.
  const [selectedFiles, setSelectedFiles] = useState<LogoDocumentsFileMap>(() => initialPendingFiles ?? {});
  const [cardFileErrors, setCardFileErrors] = useState<Record<string, string>>({});

  const rememberFile = (field: keyof LogoDocumentsFormValues, file: File | null) => {
    setSelectedFiles((previous) => {
      const next = { ...previous };
      if (file) {
        next[field] = file;
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const setFileError = (field: string, message: string) => {
    setCardFileErrors((prev) => ({ ...prev, [field]: message }));
  };

  const clearFileError = (field: string) => {
    setCardFileErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  return {
    previews,
    setPreviewFile,
    selectedFiles,
    cardFileErrors,
    rememberFile,
    setFileError,
    clearFileError,
  };
}

export type LogoDocumentsFileState = ReturnType<typeof useLogoDocumentsFiles>;
