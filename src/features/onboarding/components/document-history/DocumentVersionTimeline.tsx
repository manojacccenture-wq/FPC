import { Clock, Download, Eye, ShieldAlert, Trash2 } from 'lucide-react';
import { Badge } from '../../../../shared/components/Badge';
import { Button } from '../../../../shared/components/Button';
import { Input } from '../../../../shared/components/Input';
import type { FpcDocumentVersionItemDto } from '../../../fpc/api/fpcApi';
import type { DeletionState } from '../../hooks/useDocumentVersionActions';

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return '-';
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export interface DocumentVersionTimelineProps {
  versions: FpcDocumentVersionItemDto[];
  hasLegacyDocument: boolean;
  isTsfAdmin: boolean;
  isFetchingContent: boolean;
  isDeleting: boolean;
  deletion: DeletionState;
  onPreview: (documentId: string) => void;
  onDownload: (documentId: string, fileName: string) => void;
  onOpenDeletion: (documentId: string) => void;
  onCancelDeletion: () => void;
  onDeletionReasonChange: (reason: string) => void;
  onConfirmDeletion: (documentId: string) => void;
}

export function DocumentVersionTimeline({
  versions,
  hasLegacyDocument,
  isTsfAdmin,
  isFetchingContent,
  isDeleting,
  deletion,
  onPreview,
  onDownload,
  onOpenDeletion,
  onCancelDeletion,
  onDeletionReasonChange,
  onConfirmDeletion,
}: DocumentVersionTimelineProps) {
  if (versions.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-dashed border-neutral-200 text-center text-secondary text-xs">
        <Clock className="w-6 h-6 mx-auto mb-2 text-neutral-400 stroke-[1.5]" />
        No versioned amendments registered yet.
        {hasLegacyDocument
          ? ' The preserved baseline above is currently in effect.'
          : ' Upload the initial version using the button above.'}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {versions.map((ver) => {
        const isLatest = ver.isLatest;
        const isSoftDeleted = ver.uploadStatus === 'SoftDeleted';
        const isSuperseded = ver.uploadStatus === 'Superseded';

        return (
          <div
            key={ver.id}
            className={`p-4 rounded-2xl border transition-all ${
              isLatest
                ? 'border-forest-300 bg-forest-50/40 shadow-2xs'
                : isSoftDeleted
                  ? 'border-red-200 bg-red-50/30 opacity-70'
                  : 'border-neutral-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-primary">
                    Version {ver.versionNumber}
                  </span>
                  {isLatest && (
                    <Badge variant="brand" size="sm">
                      Active Latest
                    </Badge>
                  )}
                  {isSuperseded && (
                    <Badge variant="neutral" size="sm">
                      Superseded
                    </Badge>
                  )}
                  {isSoftDeleted && (
                    <Badge variant="danger" size="sm">
                      Soft-Deleted
                    </Badge>
                  )}
                  <span className="text-[11px] text-secondary font-mono">
                    {formatFileSize(ver.fileSizeBytes)}
                  </span>
                </div>

                <div className="font-medium text-xs text-primary truncate max-w-sm sm:max-w-md">
                  📄 {ver.fileName}
                </div>

                {ver.amendmentNotes && (
                  <p className="text-xs text-neutral-600 bg-neutral-100/70 p-2 rounded-lg mt-1">
                    <span className="font-semibold not-italic text-neutral-700">Remarks:</span>{' '}
                    <span className="italic">&ldquo;{ver.amendmentNotes}&rdquo;</span>
                  </p>
                )}

                <div className="flex items-center gap-3 text-[11px] text-secondary flex-wrap pt-1">
                  <span>Uploaded: {formatDate(ver.uploadedAtUtc)}</span>
                  {ver.uploaderName && <span>By: {ver.uploaderName}</span>}
                  {ver.effectiveDate && <span>Effective: {formatDate(ver.effectiveDate)}</span>}
                  {ver.expiryDate && <span>Expires: {formatDate(ver.expiryDate)}</span>}
                  {ver.supersededAtUtc && (
                    <span>Superseded: {formatDate(ver.supersededAtUtc)}</span>
                  )}
                </div>
              </div>

              {/* Version Actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => onPreview(ver.id)}
                  disabled={isFetchingContent}
                  leadingIcon={<Eye className="w-3.5 h-3.5" />}
                  className="rounded-lg text-xs bg-brand-soft text-brand hover:bg-forest-100"
                >
                  Preview
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => onDownload(ver.id, ver.fileName)}
                  disabled={isFetchingContent}
                  leadingIcon={<Download className="w-3.5 h-3.5" />}
                  className="rounded-lg text-xs bg-neutral-100 hover:bg-neutral-200 text-primary"
                >
                  Download
                </Button>
                {isTsfAdmin && !isSoftDeleted && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => onOpenDeletion(ver.id)}
                    leadingIcon={<Trash2 className="w-3.5 h-3.5 text-red-500" />}
                    className="rounded-lg text-xs hover:bg-red-50 text-red-600 border border-red-200"
                    title="Soft Delete Version"
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>

            {/* Soft Deletion Prompt for TSF Admin */}
            {deletion.docId === ver.id && (
              <div className="mt-3 p-3.5 rounded-xl bg-red-50/80 border border-red-300 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-red-900">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                  Confirm Administrative Soft-Deletion of Version {ver.versionNumber}
                </div>
                <p className="text-red-800 text-[11px]">
                  {isLatest
                    ? 'Notice: Since this is the active latest version, soft-deleting it will automatically promote the highest preceding valid version to active.'
                    : 'This action marks the record as soft-deleted while retaining audit compliance.'}
                </p>
                {deletion.error && (
                  <div className="text-red-700 font-semibold">{deletion.error}</div>
                )}
                <Input
                  type="text"
                  size="sm"
                  value={deletion.reason}
                  onChange={(e) => onDeletionReasonChange(e.target.value)}
                  placeholder="Reason for deletion (mandatory)..."
                  className="text-xs rounded-lg border-red-300 bg-white focus:ring-red-500"
                  required
                />
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={onCancelDeletion}
                    className="rounded-lg text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    isLoading={isDeleting}
                    loadingText="Deleting..."
                    onClick={() => onConfirmDeletion(ver.id)}
                    className="rounded-lg text-xs font-semibold"
                  >
                    Confirm Soft-Delete
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
