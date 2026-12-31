import { useRef } from 'react';
import { useUploadFpcDocumentMutation } from '../../../../../features/fpc/api/fpcApi';
import type { LogoDocumentsFileMap } from '../../../../../features/onboarding/components/FpcLogoDocumentsForm';
import type { DirectorDocumentsFileMap } from '../../../../../features/onboarding/constants/documentTypes';
import type { RegistrationPendingFiles } from '../../../../../features/onboarding/services/registrationValidationService';
import type { AddressLocationFormValues } from '../../../../../features/onboarding/schemas/addressLocation.schema';
import type { BoardOfDirectorsFormValues } from '../../../../../features/onboarding/schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../../../../../features/onboarding/schemas/logoDocuments.schema';
import {
  assignDirectorDocument,
  buildFpcDocumentFormData,
  getDirectorUploadItemId,
  hasDirectorDocument,
} from '../../../../../features/onboarding/utils/directorUploadHelpers';
import {
  resolveStepFiveDocumentUploads,
  resolveStepSixPhotoDraft,
  type AddressLocationFileMap,
  type StepFiveUploadResult,
  type UploadedPhotoRef,
} from '../../../../../features/onboarding/utils/documentUpload';
import type { RegistrationStepDrafts } from '../../../../../features/onboarding/utils/fpcFormMapper';
import {
  formatRegistrationError,
  type FormattedRegistrationError,
} from '../../../../../features/onboarding/utils/registrationErrors';
import { createUploadItemId, useUploadQueue } from '../../../../../shared/hooks/useUploadQueue';
import { usePageLoading } from '../../../../../shared/loading';

export interface UseSelfRegistrationUploadsArgs {
  activeFpcId: string | null;
  getStepFiveDocumentIds: () => Record<string, string>;
  onClearApiError: () => void;
  onShowRegistrationError: (error: FormattedRegistrationError) => void;
  onShowLocalError: (message: string) => void;
  onPartialStepFourSave: (step4: BoardOfDirectorsFormValues) => void;
  onPartialStepFiveSave: (step5: NonNullable<RegistrationStepDrafts['step5']>) => void;
  onStepFilesSynced: (
    stepKey: 'step4' | 'step5' | 'step6',
    draftValue: NonNullable<RegistrationStepDrafts['step4' | 'step5' | 'step6']>
  ) => void;
}

/**
 * Coordinates Steps 4–6 file uploads for authenticated FPC self-registration,
 * maintaining WeakMap file deduplication caches, Step 5 idempotency keys, and upload queue UI state.
 */
export function useSelfRegistrationUploads({
  activeFpcId,
  getStepFiveDocumentIds,
  onClearApiError,
  onShowRegistrationError,
  onShowLocalError,
  onPartialStepFourSave,
  onPartialStepFiveSave,
  onStepFilesSynced,
}: UseSelfRegistrationUploadsArgs) {
  const [uploadFpcDocument] = useUploadFpcDocumentMutation();
  const { showPageLoading } = usePageLoading();
  const uploadQueue = useUploadQueue();

  const uploadedStep4CacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());
  const uploadedStep5CacheRef = useRef(new WeakMap<File, StepFiveUploadResult>());
  const step5IdempotencyCacheRef = useRef(new WeakMap<File, string>());
  const uploadedStep6PhotoCacheRef = useRef(new WeakMap<File, UploadedPhotoRef>());

  const prepareStepFourDraftWithUploads = async (
    values: RegistrationStepDrafts['step4'],
    files: DirectorDocumentsFileMap | undefined
  ): Promise<BoardOfDirectorsFormValues | null> => {
    const directors = (values?.directors ?? []).map((director) => ({ ...director }));
    const uploads = Object.values(files ?? {});
    if (uploads.length === 0) {
      return { ...(values ?? {}), directors };
    }

    if (!activeFpcId) {
      onShowLocalError('Cannot upload director documents: No active FPC identifier resolved.');
      return null;
    }

    onClearApiError();
    const releasePageLoading = showPageLoading({
      message: 'Uploading director identity documents…',
    });

    try {
      const pendingUploads = uploads.filter((upload) => {
        const director = directors.find((d) => d.directorKey === upload.directorKey);
        const alreadyInDto = hasDirectorDocument(director, upload.field);
        return !alreadyInDto && !uploadedStep4CacheRef.current.has(upload.file);
      });

      uploadQueue.begin(
        pendingUploads.map((upload) => ({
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

        if (hasDirectorDocument(director, upload.field)) {
          continue;
        }

        uploadQueue.markUploading(itemId);

        const formData = buildFpcDocumentFormData({
          documentType: upload.documentType,
          file: upload.file,
          directorKey: upload.directorKey,
        });

        try {
          const uploadResult = await uploadFpcDocument({ fpcId: activeFpcId, formData }).unwrap();
          const uploadedDocId = uploadResult?.data?.documentId;

          if (uploadedDocId) {
            const uploadedRef = {
              documentId: uploadedDocId,
              fileName: uploadResult.data.fileName,
            };
            uploadedStep4CacheRef.current.set(upload.file, uploadedRef);
            assignDirectorDocument(director, upload.field, uploadedRef);
          }
          uploadQueue.markUploaded(itemId);
        } catch (uploadErr: unknown) {
          const formatted = formatRegistrationError(uploadErr, `Failed to upload ${upload.field}.`);

          uploadQueue.markFailed(itemId, formatted.message);
          onShowRegistrationError({
            ...formatted,
            message: `Upload failed for ${upload.file.name}: ${formatted.message}`,
          });
          onPartialStepFourSave({ ...(values ?? {}), directors });
          return null;
        }
      }

      return { ...(values ?? {}), directors };
    } finally {
      releasePageLoading();
    }
  };

  const prepareStepFiveDraftWithUploads = async (
    values: RegistrationStepDrafts['step5'],
    files: LogoDocumentsFileMap | undefined
  ) => {
    if (!activeFpcId) {
      onShowLocalError('Cannot save documents: No active FPC identifier resolved.');
      return null;
    }

    onClearApiError();
    const releasePageLoading = showPageLoading({ message: 'Uploading company documents…' });

    try {
      const existingDocumentIds: Record<string, string> = { ...getStepFiveDocumentIds() };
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
        values as LogoDocumentsFormValues | undefined,
        files,
        existingDocumentIds,
        uploadedStep5CacheRef.current,
        step5IdempotencyCacheRef.current,
        async ({ fieldKey, documentType, file, expiryDate, amendmentNotes, idempotencyKey }) => {
          const itemId = createUploadItemId(String(fieldKey), file);
          uploadQueue.markUploading(itemId);

          const formData = buildFpcDocumentFormData({
            documentType,
            file,
            expiryDate,
            amendmentNotes,
          });

          try {
            const uploadResult = await uploadFpcDocument({
              fpcId: activeFpcId,
              formData,
              idempotencyKey,
            }).unwrap();
            uploadQueue.markUploaded(itemId);

            return {
              documentId: uploadResult.data.documentId,
              fileName: uploadResult.data.fileName,
            };
          } catch (err) {
            uploadQueue.markFailed(itemId, err);
            throw err;
          }
        }
      );

      const updatedStep5 = {
        ...(values || {}),
        remarks: result.clearedRemarks,
        documentIds: result.documentIds,
      };

      if (result.error) {
        const formatted = formatRegistrationError(result.error, 'Failed to upload document.');

        onPartialStepFiveSave(updatedStep5);
        onShowRegistrationError({
          ...formatted,
          message: `Upload failed for ${result.failedFileName || 'document'}: ${formatted.message}`,
        });
        return null;
      }

      return updatedStep5;
    } finally {
      releasePageLoading();
    }
  };

  const prepareStepSixDraftWithUpload = async (
    values: AddressLocationFormValues,
    files?: AddressLocationFileMap
  ): Promise<AddressLocationFormValues | null> => {
    if (!files?.premisesPhoto) {
      return values;
    }

    if (!activeFpcId) {
      onShowLocalError('Cannot upload business location photograph: No active FPC identifier resolved.');
      return null;
    }

    try {
      return await resolveStepSixPhotoDraft(
        values,
        files,
        uploadedStep6PhotoCacheRef.current,
        async (file, documentType) => {
          const formData = buildFpcDocumentFormData({ documentType, file });
          const uploadResult = await uploadFpcDocument({ fpcId: activeFpcId, formData }).unwrap();
          return {
            documentId: uploadResult.data.documentId,
            fileName: uploadResult.data.fileName,
          };
        }
      );
    } catch (uploadErr: unknown) {
      const formatted = formatRegistrationError(
        uploadErr,
        'Failed to upload business location photograph.'
      );

      onShowRegistrationError({
        ...formatted,
        message: `Upload failed for ${files.premisesPhoto.name}: ${formatted.message}`,
      });
      return null;
    }
  };

  /**
   * Uploads any pending in-memory files across Steps 4, 5, and 6 before explicit Save & Exit
   * or Final Submission. Already-uploaded files are skipped via WeakMap caches.
   */
  const uploadPendingFilesIntoDrafts = async (
    baseDrafts: RegistrationStepDrafts,
    filesToUpload: RegistrationPendingFiles
  ): Promise<RegistrationStepDrafts | null> => {
    let resolvedDrafts: RegistrationStepDrafts = { ...baseDrafts };

    if (filesToUpload.step4 && Object.keys(filesToUpload.step4).length > 0) {
      const step4Result = await prepareStepFourDraftWithUploads(
        resolvedDrafts.step4,
        filesToUpload.step4
      );
      if (!step4Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step4: step4Result };
      onStepFilesSynced('step4', step4Result);
    }

    if (filesToUpload.step5 && Object.keys(filesToUpload.step5).length > 0) {
      const step5Result = await prepareStepFiveDraftWithUploads(
        resolvedDrafts.step5,
        filesToUpload.step5
      );
      if (!step5Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step5: step5Result };
      onStepFilesSynced('step5', step5Result);
    }

    if (filesToUpload.step6?.premisesPhoto) {
      const step6Result = await prepareStepSixDraftWithUpload(
        (resolvedDrafts.step6 ?? {}) as AddressLocationFormValues,
        filesToUpload.step6
      );
      if (!step6Result) return null;
      resolvedDrafts = { ...resolvedDrafts, step6: step6Result };
      onStepFilesSynced('step6', step6Result);
    }

    return resolvedDrafts;
  };

  return {
    uploadQueue,
    prepareStepFourDraftWithUploads,
    prepareStepFiveDraftWithUploads,
    prepareStepSixDraftWithUpload,
    uploadPendingFilesIntoDrafts,
  };
}
