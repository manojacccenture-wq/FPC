import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { AlertCircle, Upload } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { DatePicker } from '../../../../shared/components/DatePicker';
import { Textarea } from '../../../../shared/components/Textarea';
import { UploadQueueList } from '../../../../shared/components/UploadQueueList';
import type { useUploadQueue } from '../../../../shared/hooks/useUploadQueue';
import type { UploadFormDraft } from '../../hooks/useDocumentVersionActions';
import { MAX_STATUTORY_PDF_MB, validateStatutoryPdfFile } from '../../utils/documentUpload';

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface DocumentVersionUploadFormProps {
  nextVersionNumber: number;
  draft: UploadFormDraft;
  setDraft: Dispatch<SetStateAction<UploadFormDraft>>;
  uploadError: string | null;
  onSetError: (message: string) => void;
  onClearError: () => void;
  isUploading: boolean;
  uploadQueue: ReturnType<typeof useUploadQueue>;
  onRetry: (id: string) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

export function DocumentVersionUploadForm({
  nextVersionNumber,
  draft,
  setDraft,
  uploadError,
  onSetError,
  onClearError,
  isUploading,
  uploadQueue,
  onRetry,
  onSubmit,
  onCancel,
}: DocumentVersionUploadFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="p-5 rounded-2xl border-2 border-dashed border-forest-200 bg-forest-50/30 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h5 className="font-semibold text-sm text-primary flex items-center gap-2">
          <Upload className="w-4 h-4 text-brand" />
          Upload New Version / Amendment
        </h5>
        <span className="text-xs text-brand font-medium">Next: v{nextVersionNumber}</span>
      </div>

      {uploadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      <UploadQueueList
        items={uploadQueue.items}
        title="Version upload"
        onClear={uploadQueue.clear}
        onRetry={onRetry}
      />

      {/* File Picker */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-primary block">
          Select Document File (PDF only, max {MAX_STATUTORY_PDF_MB} MB) *
        </label>
        <label className="w-full rounded-xl border border-neutral-300 hover:border-brand p-3 flex items-center justify-between cursor-pointer bg-white transition-colors">
          <input
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const validationMsg = validateStatutoryPdfFile(file);
              if (validationMsg) {
                onSetError(validationMsg);
                setDraft((prev) => ({ ...prev, selectedFile: null }));
                e.target.value = '';
                return;
              }
              onClearError();
              setDraft((prev) => ({ ...prev, selectedFile: file }));
            }}
          />
          <span className="text-xs font-medium text-primary truncate">
            {draft.selectedFile ? draft.selectedFile.name : 'Choose PDF file...'}
          </span>
          <span className="text-xs text-brand font-semibold px-2.5 py-1 rounded bg-brand-soft">
            Browse
          </span>
        </label>
        {draft.selectedFile && (
          <span className="text-[11px] text-secondary">
            Size: {formatFileSize(draft.selectedFile.size)}
          </span>
        )}
      </div>

      {/* Optional Remarks Textarea */}
      <Textarea
        label="Remarks (Optional)"
        rows={2}
        maxLength={500}
        value={draft.amendmentNotes}
        onChange={(e) => setDraft((prev) => ({ ...prev, amendmentNotes: e.target.value }))}
        placeholder="e.g. Original document uploaded, First amendment, Updated registration details..."
        className="text-xs rounded-xl min-h-0"
      />

      {/* Date Pickers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DatePicker
          id="amendment-effective-date"
          label="Effective Date"
          placeholder="DD-MM-YYYY"
          size="sm"
          value={draft.effectiveDate}
          onChange={(e) => setDraft((prev) => ({ ...prev, effectiveDate: e.target.value }))}
          onDateChange={(_d, str) => setDraft((prev) => ({ ...prev, effectiveDate: str ?? '' }))}
          helperText="Official effective date of the amended document"
        />
        <DatePicker
          id="amendment-expiry-date"
          label="Expiry Date (if applicable)"
          placeholder="DD-MM-YYYY"
          size="sm"
          disablePastDates
          value={draft.expiryDate}
          onChange={(e) => setDraft((prev) => ({ ...prev, expiryDate: e.target.value }))}
          onDateChange={(_d, str) => setDraft((prev) => ({ ...prev, expiryDate: str ?? '' }))}
          helperText="Statutory license validity expiry date"
        />
      </div>

      {/* Submit Button */}
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          size="xs"
          onClick={onCancel}
          className="rounded-full px-4 text-xs"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="xs"
          isLoading={isUploading}
          loadingText="Uploading version..."
          className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-5 py-2 text-xs font-semibold"
        >
          Submit Amendment
        </Button>
      </div>
    </form>
  );
}
