import { Controller } from 'react-hook-form';
import type { Control, FieldErrors } from 'react-hook-form';
import { Upload, Eye, Download, History, AlertCircle } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Badge } from '../../../../shared/components/Badge';
import { Input } from '../../../../shared/components/Input';
import { DatePicker } from '../../../../shared/components/DatePicker';
import { InfoTooltip } from '../../../../shared/components/InfoTooltip';
import { logoDocumentsGuidance } from '../../constants/fieldGuidance';
import { MAX_STATUTORY_PDF_MB, validateStatutoryPdfFile } from '../../utils/documentUpload';
import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';
import type { StatutoryDocConfig, StoredFpcDocument } from './logoDocumentsConfig';
import type { LogoDocumentActions } from './useLogoDocumentActions';
import type { LogoDocumentsFileState } from './useLogoDocumentsFiles';

export interface StatutoryDocumentCardProps {
  doc: StatutoryDocConfig;
  control: Control<LogoDocumentsFormValues>;
  errors: FieldErrors<LogoDocumentsFormValues>;
  storedDocuments?: StoredFpcDocument[] | null;
  documentIds?: Record<string, string>;
  selectedFiles: LogoDocumentsFileState['selectedFiles'];
  cardFileErrors: LogoDocumentsFileState['cardFileErrors'];
  isReadOnly: boolean;
  fpcId?: string;
  documentActions: LogoDocumentActions;
  fileState: LogoDocumentsFileState;
}

export const StatutoryDocumentCard = ({
  doc,
  control,
  errors,
  storedDocuments,
  documentIds,
  selectedFiles,
  cardFileErrors,
  isReadOnly,
  fpcId,
  documentActions,
  fileState,
}: StatutoryDocumentCardProps) => {
  const {
    isFetchingContent,
    handleOpenHistoryModal,
    handlePreviewDocument,
    handleDownloadDocument,
  } = documentActions;
  const { rememberFile, setFileError, clearFileError } = fileState;

  return (
    <Controller
      control={control}
      name={doc.key}
      render={({ field }) => {
        const matchingDoc = storedDocuments?.find(
          (d) => d.documentType.toLowerCase() === doc.documentType.toLowerCase()
        );
        const pendingFile = selectedFiles[doc.key];
        const effectiveFileName =
          (typeof field.value === 'string' && field.value) || matchingDoc?.fileName;
        const isUploaded = Boolean(effectiveFileName);
        const expiryGuidance = doc.expiryKey
          ? logoDocumentsGuidance[doc.expiryKey]
          : undefined;
        const docId = matchingDoc?.id || documentIds?.[doc.key];
        const cardError = cardFileErrors[doc.key];

        return (
          <div className="rounded-2xl border border-neutral-200/80 p-5 bg-white space-y-3.5 shadow-2xs">
            {/* Card Header: Title & Pending / Uploaded / Version Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5 min-w-0">
                <h5 className="font-semibold text-primary">
                  {doc.title}
                </h5>
                <InfoTooltip
                  guidance={logoDocumentsGuidance[doc.key]}
                  fieldLabel={doc.title}
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {matchingDoc?.versionNumber ? (
                  <Badge variant="brand" size="sm">
                    v{matchingDoc.versionNumber} (Latest)
                  </Badge>
                ) : isUploaded ? (
                  <Badge variant="neutral" size="sm">
                    Legacy Original
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm">
                    Pending
                  </Badge>
                )}
              </div>
            </div>

            {/* Subtext info + Active Version Remarks */}
            <div className="space-y-1">
              <p className="text-xs text-secondary truncate">
                {effectiveFileName || 'No document file uploaded yet.'}
              </p>
              {!pendingFile && matchingDoc?.amendmentNotes && (
                <p className="text-[11px] text-neutral-600 italic truncate">
                  Remarks: &ldquo;{matchingDoc.amendmentNotes}&rdquo;
                </p>
              )}
            </div>

            {/* Readonly preview/download OR Upload Box */}
            {isReadOnly ? (
              isUploaded ? (
                docId && fpcId ? (
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => handlePreviewDocument(docId)}
                      disabled={isFetchingContent}
                      leadingIcon={<Eye className="w-3.5 h-3.5" />}
                      className="rounded-lg text-xs font-semibold bg-brand-soft text-brand hover:bg-forest-100"
                    >
                      Preview
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => handleDownloadDocument(docId, effectiveFileName || `${doc.documentType}.pdf`)}
                      disabled={isFetchingContent}
                      leadingIcon={<Download className="w-3.5 h-3.5" />}
                      className="rounded-lg text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-primary"
                    >
                      Download
                    </Button>
                    {fpcId && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={() => handleOpenHistoryModal(doc.title, doc.documentType, doc.key)}
                        leadingIcon={<History className="w-3.5 h-3.5 text-neutral-600" />}
                        className="rounded-lg text-xs font-semibold bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                      >
                        History
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="pt-1">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200/80">
                      Attachment unlinked (re-upload required)
                    </span>
                  </div>
                )
              ) : null
            ) : (
              <div className="space-y-2.5">
                <label
                  id={`file-${doc.key}`}
                  className="w-full rounded-2xl border border-dashed border-neutral-300 hover:border-neutral-400 p-4 sm:p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-white hover:bg-neutral-50/50 transition-colors"
                >
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const validationMsg = validateStatutoryPdfFile(file);
                      if (validationMsg) {
                        setFileError(doc.key, validationMsg);
                        e.target.value = '';
                        return;
                      }
                      clearFileError(doc.key);
                      field.onChange(file.name);
                      rememberFile(doc.key, file);
                    }}
                  />
                  <div className="flex items-center gap-1.5 font-semibold text-primary">
                    <Upload className="w-3.5 h-3.5 text-secondary" />
                    <span>{pendingFile ? 'Replace File' : 'Attach File'}</span>
                  </div>
                  <small className="text-secondary mt-0.5 block">
                    PDF • Maximum {MAX_STATUTORY_PDF_MB} MB
                  </small>
                </label>

                {(cardError || errors[doc.key]?.message) && (
                  <p className="text-xs text-danger flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{cardError || errors[doc.key]?.message}</span>
                  </p>
                )}

                {/* Optional Remarks field shown when a new file is staged for upload */}
                {pendingFile && (
                  <Controller
                    control={control}
                    name={`remarks.${doc.key}` as const}
                    render={({ field: remarkField, fieldState: remarkState }) => (
                      <div className="space-y-1">
                        <label
                          htmlFor={`remark-${doc.key}`}
                          className="text-xs font-medium text-secondary block"
                        >
                          Remarks (Optional)
                        </label>
                        <Input
                          id={`remark-${doc.key}`}
                          type="text"
                          size="sm"
                          maxLength={500}
                          placeholder="e.g. Original document uploaded, Updated details..."
                          value={remarkField.value ?? ''}
                          onChange={(e) => remarkField.onChange(e.target.value)}
                          error={remarkState.error?.message}
                          className="rounded-xl text-xs"
                        />
                      </div>
                    )}
                  />
                )}

                {/* Version History & Amendments button when registered under an established FPC */}
                {fpcId && (
                  <div className="flex items-center justify-between pt-0.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => handleOpenHistoryModal(doc.title, doc.documentType, doc.key)}
                      leadingIcon={<History className="w-3.5 h-3.5 text-brand" />}
                      className="rounded-lg text-xs font-semibold bg-brand-soft text-brand hover:bg-forest-100"
                    >
                      Version History & Amendments
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Expiry Date Field if statutory license has an expiry date */}
            {doc.expiryKey && (
              <div className="pt-1 border-t border-neutral-100">
                <Controller
                  control={control}
                  name={doc.expiryKey}
                  render={({ field: expiryField, fieldState }) => (
                    <DatePicker
                      id={`expiry-${doc.key}`}
                      guidance={expiryGuidance}
                      label={`${doc.expiryLabel ?? 'Expiry Date'}${isUploaded ? ' *' : ''}`}
                      placeholder="DD-MM-YYYY"
                      size="md"
                      disabled={isReadOnly}
                      disablePastDates
                      clearable
                      value={
                        (typeof expiryField.value === 'string' ? expiryField.value : undefined) ??
                        matchingDoc?.expiryDate ??
                        ''
                      }
                      error={fieldState.error?.message}
                      helperText={isReadOnly ? undefined : 'Must be today or a future date'}
                      onChange={(e) => expiryField.onChange(e.target.value)}
                      onDateChange={(_d, str) => expiryField.onChange(str ?? '')}
                    />
                  )}
                />
              </div>
            )}
          </div>
        );
      }}
    />
  );
};
