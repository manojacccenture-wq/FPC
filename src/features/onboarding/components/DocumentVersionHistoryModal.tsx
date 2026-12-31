import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
} from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/Button';
import { Badge } from '../../../shared/components/Badge';
import { useAppSelector } from '../../../app/store/hooks';
import {
  useGetFpcDocumentHistoryQuery,
  type UploadedFpcDocumentDto,
} from '../../fpc/api/fpcApi';
import { useDocumentVersionActions } from '../hooks/useDocumentVersionActions';
import { DocumentVersionUploadForm } from './document-history/DocumentVersionUploadForm';
import { DocumentVersionTimeline } from './document-history/DocumentVersionTimeline';

export interface DocumentVersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  fpcId: string;
  slotKey: string;
  documentType: string;
  slotTitle: string;
  directorKey?: string | null;
  canAmend?: boolean;
  onVersionUploaded?: (uploaded?: UploadedFpcDocumentDto | null) => void;
}

export const DocumentVersionHistoryModal: React.FC<DocumentVersionHistoryModalProps> = ({
  isOpen,
  onClose,
  fpcId,
  slotKey,
  documentType,
  slotTitle,
  directorKey,
  canAmend = true,
  onVersionUploaded,
}) => {
  const activeRole = useAppSelector((state) => state.auth.activeRole);
  const isTsfAdmin = activeRole === 'TSF_ADMIN' || activeRole === 'SUPER_ADMIN';

  const {
    data: history,
    isLoading: isLoadingHistory,
    refetch: refetchHistory,
    error: historyError,
  } = useGetFpcDocumentHistoryQuery(
    { fpcId, documentSlotKey: slotKey },
    { skip: !isOpen || !fpcId || !slotKey }
  );

  const actions = useDocumentVersionActions({
    fpcId,
    documentType,
    directorKey,
    refetchHistory,
    onVersionUploaded,
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      showCloseButton
      title={
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h3 className="text-primary text-lg font-bold">{slotTitle}</h3>
            <p className="text-secondary text-xs mt-0.5 font-normal">
              Slot:{' '}
              <code className="bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-700 font-mono">
                {slotKey}
              </code>
            </p>
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="text-xs text-secondary">
            {history?.totalVersions
              ? `${history.totalVersions} version${history.totalVersions === 1 ? '' : 's'} recorded`
              : 'No versioned amendments yet'}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="rounded-full px-5 py-2 text-xs font-semibold"
          >
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-6 py-2">
        {/* Success Alert */}
        {actions.uploadSuccessMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold">{actions.uploadSuccessMessage}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={actions.clearSuccessMessage}
              className="text-emerald-600 hover:text-emerald-800 font-bold ml-2 px-1 h-auto min-h-0"
              aria-label="Dismiss notification"
            >
              ×
            </Button>
          </div>
        )}

        {/* Loading Spinner */}
        {isLoadingHistory && (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-8 h-8 border-3 border-brand border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-secondary">Loading version history...</p>
          </div>
        )}

        {/* History Error Alert */}
        {historyError && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800 text-xs">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load document history</p>
              <p className="text-red-700 mt-0.5">
                Please check your permissions or network connection.
              </p>
            </div>
          </div>
        )}

        {/* History Content */}
        {!isLoadingHistory && history && (
          <>
            {/* Status Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80">
                <span className="text-[11px] font-medium text-secondary block">Active Version</span>
                <span className="text-sm font-bold text-primary mt-0.5 block">
                  {history.latestActiveVersionNumber
                    ? `v${history.latestActiveVersionNumber}`
                    : history.hasLegacyDocument
                      ? 'Legacy Baseline'
                      : 'None'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80">
                <span className="text-[11px] font-medium text-secondary block">Total Versions</span>
                <span className="text-sm font-bold text-primary mt-0.5 block">
                  {history.totalVersions}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80">
                <span className="text-[11px] font-medium text-secondary block">
                  Legacy Baseline
                </span>
                <span className="text-sm font-bold text-primary mt-0.5 block">
                  {history.hasLegacyDocument ? 'Preserved' : 'None'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80">
                <span className="text-[11px] font-medium text-secondary block">
                  Management Mode
                </span>
                <span className="text-sm font-bold text-brand mt-0.5 block">Future-Only</span>
              </div>
            </div>

            {/* Preserved Legacy Document Card */}
            {history.hasLegacyDocument && history.legacyDocument && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/90 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-amber-200 text-amber-800 flex items-center justify-center text-xs font-bold">
                      LB
                    </span>
                    <h5 className="font-semibold text-xs sm:text-sm text-amber-900">
                      Pre-Versioning Historical Document (Preserved Baseline)
                    </h5>
                  </div>
                  <Badge variant="warning" size="sm">
                    Legacy Original (Untouched)
                  </Badge>
                </div>

                <p className="text-[11px] text-amber-800 leading-relaxed">
                  {history.legacyDocument.notice}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-amber-200/60 text-xs">
                  <div className="truncate max-w-[260px] sm:max-w-md font-medium text-amber-950">
                    📄 {history.legacyDocument.fileName}
                  </div>
                  {history.legacyDocument.hasStoredFile === false ? (
                    <span className="text-[11px] font-medium text-amber-800 shrink-0">
                      Metadata only (no stored file)
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={() => actions.handlePreviewDocument(history.legacyDocument!.id)}
                        disabled={actions.isFetchingContent}
                        leadingIcon={<Eye className="w-3.5 h-3.5" />}
                        className="rounded-lg text-xs bg-white text-amber-900 hover:bg-amber-100 border border-amber-300"
                      >
                        Preview
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={() =>
                          actions.handleDownloadDocument(
                            history.legacyDocument!.id,
                            history.legacyDocument!.fileName
                          )
                        }
                        disabled={actions.isFetchingContent}
                        leadingIcon={<Download className="w-3.5 h-3.5" />}
                        className="rounded-lg text-xs bg-white text-amber-900 hover:bg-amber-100 border border-amber-300"
                      >
                        Download
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Versioned History Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-xs uppercase tracking-wider text-secondary">
                  Version History ({history.versions.length})
                </h4>
                {canAmend && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => actions.setShowUploadForm((prev) => !prev)}
                    trailingIcon={
                      actions.showUploadForm ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )
                    }
                    className="rounded-full text-xs font-semibold bg-brand-soft text-brand hover:bg-forest-100"
                  >
                    {actions.showUploadForm ? 'Cancel Upload' : '+ Upload Amendment / Version'}
                  </Button>
                )}
              </div>

              {actions.showUploadForm && (
                <DocumentVersionUploadForm
                  nextVersionNumber={(history.latestActiveVersionNumber ?? 0) + 1}
                  draft={actions.uploadDraft}
                  setDraft={actions.setUploadDraft}
                  uploadError={actions.uploadError}
                  onSetError={actions.setUploadError}
                  onClearError={actions.clearUploadError}
                  isUploading={actions.isUploading}
                  uploadQueue={actions.uploadQueue}
                  onRetry={(id) => {
                    void actions.handleRetryUpload(id);
                  }}
                  onSubmit={actions.handleUploadSubmit}
                  onCancel={() => actions.setShowUploadForm(false)}
                />
              )}

              <DocumentVersionTimeline
                versions={history.versions}
                hasLegacyDocument={Boolean(history.hasLegacyDocument)}
                isTsfAdmin={isTsfAdmin}
                isFetchingContent={actions.isFetchingContent}
                isDeleting={actions.isDeleting}
                deletion={actions.deletion}
                onPreview={actions.handlePreviewDocument}
                onDownload={actions.handleDownloadDocument}
                onOpenDeletion={actions.openDeletionPrompt}
                onCancelDeletion={actions.cancelDeletionPrompt}
                onDeletionReasonChange={actions.setDeletionReason}
                onConfirmDeletion={(id) => {
                  void actions.handleConfirmSoftDelete(id);
                }}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
