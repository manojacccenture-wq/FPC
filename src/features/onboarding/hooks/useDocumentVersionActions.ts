import { useState, type FormEvent } from 'react';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import {
  resolveUploadErrorMessage,
  useUploadQueue,
} from '../../../shared/hooks/useUploadQueue';
import {
  useDeleteFpcDocumentVersionMutation,
  useLazyGetFpcDocumentContentQuery,
  useUploadFpcDocumentVersionMutation,
  type UploadedFpcDocumentDto,
} from '../../fpc/api/fpcApi';
import { validateStatutoryPdfFile } from '../utils/documentUpload';

const VERSION_UPLOAD_ID = 'document-version-upload';

export interface UploadFormDraft {
  selectedFile: File | null;
  amendmentNotes: string;
  effectiveDate: string;
  expiryDate: string;
}

const EMPTY_UPLOAD_DRAFT: UploadFormDraft = {
  selectedFile: null,
  amendmentNotes: '',
  effectiveDate: '',
  expiryDate: '',
};

export interface DeletionState {
  docId: string | null;
  reason: string;
  error: string | null;
}

const EMPTY_DELETION_STATE: DeletionState = {
  docId: null,
  reason: '',
  error: null,
};

interface UseDocumentVersionActionsOptions {
  fpcId: string;
  documentType: string;
  directorKey?: string | null;
  refetchHistory: () => void;
  onVersionUploaded?: (uploaded?: UploadedFpcDocumentDto | null) => void;
}

export function useDocumentVersionActions({
  fpcId,
  documentType,
  directorKey,
  refetchHistory,
  onVersionUploaded,
}: UseDocumentVersionActionsOptions) {
  const [triggerGetContent, { isLoading: isFetchingContent }] = useLazyGetFpcDocumentContentQuery();
  const [uploadVersion, { isLoading: isUploading }] = useUploadFpcDocumentVersionMutation();
  const [deleteVersion, { isLoading: isDeleting }] = useDeleteFpcDocumentVersionMutation();
  const uploadQueue = useUploadQueue();

  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<UploadFormDraft>(EMPTY_UPLOAD_DRAFT);
  const [uploadFeedback, setUploadFeedback] = useState<{
    error: string | null;
    success: string | null;
  }>({ error: null, success: null });
  const [deletion, setDeletion] = useState<DeletionState>(EMPTY_DELETION_STATE);

  const handlePreviewDocument = async (documentId: string) => {
    if (!fpcId) return;
    let previewTab: Window | null = null;
    try {
      previewTab = window.open('about:blank', '_blank');
    } catch (popupErr) {
      console.warn('Browser popup blocked', popupErr);
    }

    try {
      const blob = await triggerGetContent({ fpcId, documentId, download: false }).unwrap();
      const objectUrl = URL.createObjectURL(blob);
      if (previewTab && !previewTab.closed) {
        previewTab.location.href = objectUrl;
      } else {
        window.open(objectUrl, '_blank');
      }
      setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
    } catch (err) {
      console.error('Failed to preview document', err);
      if (previewTab && !previewTab.closed) {
        previewTab.close();
      }
      alert('Failed to retrieve document for preview.');
    }
  };

  const handleDownloadDocument = async (documentId: string, fileName: string) => {
    if (!fpcId) return;
    try {
      const blob = await triggerGetContent({ fpcId, documentId, download: true }).unwrap();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch (err) {
      console.error('Failed to download document', err);
      alert('Failed to download document from server.');
    }
  };

  const applyVersionUploadResult = (uploaded?: UploadedFpcDocumentDto | null) => {
    setUploadDraft(EMPTY_UPLOAD_DRAFT);
    setShowUploadForm(false);
    setUploadFeedback({
      error: null,
      success: uploaded?.documentType
        ? `${uploaded.documentType} Version ${uploaded.versionNumber ?? ''} uploaded successfully.`.replace(
            /\s+/g,
            ' '
          )
        : 'Document version uploaded successfully.',
    });

    refetchHistory();
    onVersionUploaded?.(uploaded);
  };

  const uploadVersionFile = async (file: File) => {
    setUploadFeedback({ error: null, success: null });

    const formData = new FormData();
    formData.append('File', file);
    formData.append('DocumentType', documentType);
    if (directorKey) formData.append('DirectorKey', directorKey);
    if (uploadDraft.amendmentNotes.trim()) {
      formData.append('AmendmentNotes', uploadDraft.amendmentNotes.trim());
    }
    if (uploadDraft.effectiveDate.trim()) {
      formData.append('EffectiveDate', uploadDraft.effectiveDate.trim());
    }
    if (uploadDraft.expiryDate.trim()) {
      formData.append('ExpiryDate', uploadDraft.expiryDate.trim());
    }

    const idempotencyKey = crypto.randomUUID();
    const outcomes = await uploadQueue.run([
      {
        id: VERSION_UPLOAD_ID,
        fileName: file.name,
        upload: () => uploadVersion({ fpcId, formData, idempotencyKey }).unwrap(),
      },
    ]);

    const outcome = outcomes[0];
    if (!outcome?.ok) {
      console.error('Failed to upload document version', outcome?.error);
      setUploadFeedback((prev) => ({
        ...prev,
        error: resolveUploadErrorMessage(outcome?.error),
      }));
      return;
    }

    applyVersionUploadResult(
      (outcome.result as { data?: UploadedFpcDocumentDto } | undefined)?.data
    );
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadFeedback({ error: null, success: null });

    if (!uploadDraft.selectedFile) {
      setUploadFeedback({
        error: 'Please select a PDF document file to upload.',
        success: null,
      });
      return;
    }

    const fileError = validateStatutoryPdfFile(uploadDraft.selectedFile);
    if (fileError) {
      setUploadFeedback({ error: fileError, success: null });
      return;
    }

    await uploadVersionFile(uploadDraft.selectedFile);
  };

  const handleRetryUpload = async (id: string) => {
    setUploadFeedback((prev) => ({ ...prev, error: null }));
    const outcome = await uploadQueue.retry<{ data?: UploadedFpcDocumentDto }>(id);
    if (!outcome) return;

    if (!outcome.ok) {
      setUploadFeedback((prev) => ({
        ...prev,
        error: resolveUploadErrorMessage(outcome.error),
      }));
      return;
    }

    applyVersionUploadResult(outcome.result?.data);
  };

  const handleConfirmSoftDelete = async (documentId: string) => {
    setDeletion((prev) => ({ ...prev, error: null }));
    if (!deletion.reason.trim()) {
      setDeletion((prev) => ({
        ...prev,
        error: 'Please provide a mandatory reason for administrative deletion.',
      }));
      return;
    }

    try {
      const delRes = await deleteVersion({
        fpcId,
        documentId,
        reason: deletion.reason.trim(),
      }).unwrap();

      setDeletion(EMPTY_DELETION_STATE);
      refetchHistory();
      onVersionUploaded?.(delRes?.data ?? null);
    } catch (err: unknown) {
      console.error('Failed to soft delete version', err);
      setDeletion((prev) => ({
        ...prev,
        error: resolveErrorMessage(
          err,
          'Failed to delete document version. Ensure you have administrator permissions.'
        ),
      }));
    }
  };

  const openDeletionPrompt = (docId: string) => {
    setDeletion({ docId, reason: '', error: null });
  };

  const cancelDeletionPrompt = () => {
    setDeletion(EMPTY_DELETION_STATE);
  };

  const clearUploadError = () => setUploadFeedback((prev) => ({ ...prev, error: null }));
  const setUploadError = (message: string) =>
    setUploadFeedback((prev) => ({ ...prev, error: message }));
  const clearSuccessMessage = () => setUploadFeedback((prev) => ({ ...prev, success: null }));

  return {
    isFetchingContent,
    isUploading,
    isDeleting,
    uploadQueue,
    showUploadForm,
    setShowUploadForm,
    uploadDraft,
    setUploadDraft,
    uploadError: uploadFeedback.error,
    uploadSuccessMessage: uploadFeedback.success,
    clearUploadError,
    setUploadError,
    clearSuccessMessage,
    deletion,
    setDeletionReason: (reason: string) => setDeletion((prev) => ({ ...prev, reason })),
    openDeletionPrompt,
    cancelDeletionPrompt,
    handlePreviewDocument,
    handleDownloadDocument,
    handleUploadSubmit,
    handleRetryUpload,
    handleConfirmSoftDelete,
  };
}
