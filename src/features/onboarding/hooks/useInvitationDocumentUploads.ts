import { useRef } from 'react';
import { usePageLoading } from '../../../shared/loading';
import { createUploadItemId, useUploadQueue } from '../../../shared/hooks/useUploadQueue';
import { resolveErrorMessage } from '../../../shared/forms';
import { useUploadDocumentMutation } from '../api/fpcInvitationApi';
import type { DirectorDocumentsFileMap } from '../constants/documentTypes';
import type { LogoDocumentsFileMap } from '../components/FpcLogoDocumentsForm';
import type { FpcLogoDocumentsFormData } from '../types';
import type { BoardOfDirectorsFormValues } from '../schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../schemas/logoDocuments.schema';
import type { AddressLocationFormValues } from '../schemas/addressLocation.schema';
import { assignDirectorDocument, getDirectorUploadItemId } from '../utils/directorUploadHelpers';
import {
  resolveStepFiveDocumentUploads,
  resolveStepSixPhotoDraft,
  type AddressLocationFileMap,
  type StepFiveUploadResult,
  type UploadedPhotoRef,
} from '../utils/documentUpload';

export interface UseInvitationDocumentUploadsArgs {
  activeToken: string;
  getStepFiveDocumentIds: () => Record<string, string>;
  onPartialStepFourSave: (step4: BoardOfDirectorsFormValues) => void;
  onPartialStepFiveSave: (step5: Partial<FpcLogoDocumentsFormData>) => void;
}

/**
 * Coordinates staged Step 4, Step 5, and Step 6 document uploads for invitation onboarding
 * with per-File WeakMap deduplication, idempotency keys, and unified upload queue progress.
 */
export function useInvitationDocumentUploads({
  activeToken,
  getStepFiveDocumentIds,
  onPartialStepFourSave,
  onPartialStepFiveSave,
}: UseInvitationDocumentUploadsArgs) {
  const [uploadDocument] = useUploadDocumentMutation();
  const { showPageLoading } = usePageLoading();
  const uploadQueue = useUploadQueue();

  const uploadedStep4CacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());
  const uploadedStep5CacheRef = useRef(new WeakMap<File, StepFiveUploadResult>());
  const step5IdempotencyCacheRef = useRef(new WeakMap<File, string>());
  const uploadedStep6PhotoCacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());

  const prepareStepFourWithUploads = async (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap | undefined
  ): Promise<BoardOfDirectorsFormValues> => {
    const directors = (values.directors ?? []).map((director) => ({ ...director }));
    const uploads = Object.values(files ?? {});
    if (uploads.length === 0) {
      return { ...values, directors };
    }

    const releasePageLoading = showPageLoading({
      message: 'Uploading director identity documents…',
    });

    try {
      const failedUploads: string[] = [];

      uploadQueue.begin(
        uploads
          .filter((upload) => !uploadedStep4CacheRef.current.has(upload.file))
          .map((upload) => ({
            id: getDirectorUploadItemId(upload),
            fileName: upload.file.name,
          }))
      );

      for (const upload of uploads) {
        const itemId = getDirectorUploadItemId(upload);
        const director = directors.find((d) => d.directorKey === upload.directorKey);
        const cached = uploadedStep4CacheRef.current.get(upload.file);

        if (cached && director) {
          assignDirectorDocument(director, upload.field, cached);
          continue;
        }

        uploadQueue.markUploading(itemId);

        try {
          const uploaded = await uploadDocument({
            token: activeToken,
            documentType: upload.documentType,
            file: upload.file,
            directorKey: upload.directorKey,
          }).unwrap();

          uploadedStep4CacheRef.current.set(upload.file, {
            documentId: uploaded.documentId,
            fileName: uploaded.fileName,
          });

          assignDirectorDocument(director, upload.field, uploaded);
          uploadQueue.markUploaded(itemId);
        } catch (err: unknown) {
          const errorMessage = resolveErrorMessage(err, 'Upload failed');
          uploadQueue.markFailed(itemId, errorMessage);
          failedUploads.push(`${upload.field}: ${errorMessage}`);
        }
      }

      const savedStep: BoardOfDirectorsFormValues = { directors };
      if (failedUploads.length > 0) {
        onPartialStepFourSave(savedStep);
        throw new Error(`Some identity documents could not be uploaded:\n${failedUploads.join('\n')}`);
      }

      return savedStep;
    } finally {
      releasePageLoading();
    }
  };

  const prepareStepFiveWithUploads = async (
    values: LogoDocumentsFormValues,
    files: LogoDocumentsFileMap | undefined
  ): Promise<Partial<FpcLogoDocumentsFormData>> => {
    const releasePageLoading = showPageLoading({ message: 'Uploading company documents…' });

    try {
      const pendingList = Object.entries(files ?? {}) as Array<[string, File | undefined]>;
      uploadQueue.begin(
        pendingList
          .filter(([, file]) => !!file && !uploadedStep5CacheRef.current.has(file))
          .map(([fieldKey, file]) => ({
            id: createUploadItemId(fieldKey, file as File),
            fileName: (file as File).name,
          }))
      );

      const result = await resolveStepFiveDocumentUploads(
        values,
        files,
        getStepFiveDocumentIds(),
        uploadedStep5CacheRef.current,
        step5IdempotencyCacheRef.current,
        async ({ fieldKey, documentType, file, expiryDate, amendmentNotes }) => {
          const itemId = createUploadItemId(String(fieldKey), file);
          uploadQueue.markUploading(itemId);
          try {
            const uploaded = await uploadDocument({
              token: activeToken,
              documentType,
              file,
              expiryDate,
              amendmentNotes,
            }).unwrap();
            uploadQueue.markUploaded(itemId);
            return { documentId: uploaded.documentId, fileName: uploaded.fileName };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );

      const savedStep: Partial<FpcLogoDocumentsFormData> = {
        ...values,
        remarks: result.clearedRemarks,
        documentIds: result.documentIds,
      };

      if (result.error) {
        onPartialStepFiveSave(savedStep);
        throw result.error;
      }

      return savedStep;
    } finally {
      releasePageLoading();
    }
  };

  const prepareStepSixWithUpload = async (
    values: AddressLocationFormValues,
    files?: AddressLocationFileMap
  ): Promise<AddressLocationFormValues> => {
    const releasePageLoading = showPageLoading({ message: 'Uploading business location photo…' });

    try {
      const pendingPhoto =
        files?.premisesPhoto && !uploadedStep6PhotoCacheRef.current.has(files.premisesPhoto)
          ? files.premisesPhoto
          : null;
      uploadQueue.begin(
        pendingPhoto
          ? [{ id: createUploadItemId('premisesPhoto', pendingPhoto), fileName: pendingPhoto.name }]
          : []
      );

      return await resolveStepSixPhotoDraft(
        values,
        files,
        uploadedStep6PhotoCacheRef.current,
        async (file, documentType) => {
          const itemId = createUploadItemId('premisesPhoto', file);
          uploadQueue.markUploading(itemId);
          try {
            const uploaded = await uploadDocument({
              token: activeToken,
              documentType,
              file,
            }).unwrap();
            uploadQueue.markUploaded(itemId);
            return { documentId: uploaded.documentId, fileName: uploaded.fileName };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );
    } finally {
      releasePageLoading();
    }
  };

  return {
    uploadQueue,
    prepareStepFourWithUploads,
    prepareStepFiveWithUploads,
    prepareStepSixWithUpload,
  };
}
