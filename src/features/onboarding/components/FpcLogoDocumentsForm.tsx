import { forwardRef, useImperativeHandle, useState, type FormEvent } from 'react';
import { Controller } from 'react-hook-form';
import { Upload, Eye, Download, History, AlertCircle } from 'lucide-react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { Badge } from '../../../shared/components/Badge';
import { DatePicker } from '../../../shared/components/DatePicker';
import { InfoTooltip } from '../../../shared/components/InfoTooltip';
import { ImagePreview } from '../../../shared/components/ImagePreview';
import { useFilePreviews } from '../../../shared/hooks/useFilePreviews';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
import { useLazyGetFpcDocumentContentQuery } from '../../fpc/api/fpcApi';
import { API_BASE_URL } from '../../../shared/config/env';
import { FPC_ENDPOINTS } from '../../../shared/api/endpoints/fpc.endpoints';
import {
  logoDocumentsSchema,
  type LogoDocumentsFormValues,
} from '../schemas/logoDocuments.schema';
import type {
  FpcLogoDocumentsFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import { logoDocumentsGuidance } from '../constants/fieldGuidance';
import { buildSlotKey } from '../constants/documentTypes';
import {
  MAX_COMPANY_LOGO_MB,
  MAX_STATUTORY_PDF_MB,
  validateCompanyLogoFile,
  validateStatutoryPdfFile,
} from '../utils/documentUpload';
import { DocumentVersionHistoryModal } from './DocumentVersionHistoryModal';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';

/** Selected files held in component state only; never persisted to storage. */
export type LogoDocumentsFileMap = Partial<Record<keyof LogoDocumentsFormValues, File>>;

export interface StoredFpcDocument {
  id: string;
  documentType: string;
  fileName: string;
  expiryDate?: string | null;
  storagePath?: string | null;
  uploadStatus?: string | null;
  documentSlotKey?: string | null;
  directorKey?: string | null;
  versionNumber?: number | null;
  isLatest?: boolean | null;
  amendmentNotes?: string | null;
}

export interface FpcLogoDocumentsFormProps {
  initialData?: Partial<FpcLogoDocumentsFormData> | null;
  initialPendingFiles?: LogoDocumentsFileMap;
  onSubmit: (values: LogoDocumentsFormValues, files: LogoDocumentsFileMap) => Promise<void> | void;
  onPreviousStep: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  fpcId?: string;
  storedDocuments?: StoredFpcDocument[] | null;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

type Step5FieldKey = Exclude<keyof LogoDocumentsFormValues, 'remarks'>;

interface StatutoryDocConfig {
  key: Step5FieldKey;
  title: string;
  documentType: string;
  expiryKey?: Step5FieldKey;
  expiryLabel?: string;
}

const STATUTORY_DOCUMENTS: StatutoryDocConfig[] = [
  { key: 'incorporationCertName', title: 'Certificate of Incorporation', documentType: 'CertificateOfIncorporation' },
  { key: 'panCertName', title: 'Company PAN Certificate', documentType: 'PanCard' },
  { key: 'gstinCertName', title: 'GSTIN Certificate', documentType: 'GstinCertificate' },
  {
    key: 'fssaiLicenseName',
    title: 'FSSAI Food Safety License',
    documentType: 'FssaiLicense',
    expiryKey: 'fssaiExpiryDate',
    expiryLabel: 'FSSAI License Expiry Date',
  },
  {
    key: 'seedLicenseName',
    title: 'Seed Production/Distribution License',
    documentType: 'SeedLicense',
    expiryKey: 'seedLicenseExpiryDate',
    expiryLabel: 'Seed License Expiry Date',
  },
  {
    key: 'fertilizerLicenseName',
    title: 'Fertilizer Retail/Wholesale License',
    documentType: 'FertilizerLicense',
    expiryKey: 'fertilizerLicenseExpiryDate',
    expiryLabel: 'Fertilizer License Expiry Date',
  },
  { key: 'rocDocName', title: 'ROC Documents', documentType: 'RocStatutoryFiling' },
  { key: 'moaDocName', title: 'MOA Documents', documentType: 'MemorandumOfAssociation' },
  { key: 'aoaDocName', title: 'AOA Documents', documentType: 'ArticlesOfAssociation' },
  { key: 'boardResolutionDocName', title: 'Board Resolution / Supporting Documents', documentType: 'BoardResolution' },
];

export const FpcLogoDocumentsForm = forwardRef<
  StepFormHandle<LogoDocumentsFormValues, LogoDocumentsFileMap>,
  FpcLogoDocumentsFormProps
>(({
  initialData,
  initialPendingFiles,
  onSubmit,
  onPreviousStep,
  isReadOnly = false,
  onNextStep,
  fpcId,
  storedDocuments,
  stepErrors,
  validationTarget,
  isSaving = false,
}, ref) => {
  const [triggerGetContent, { isLoading: isFetchingContent }] = useLazyGetFpcDocumentContentQuery();

  const [activeHistoryModal, setActiveHistoryModal] = useState<{
    isOpen: boolean;
    slotTitle: string;
    documentType: string;
    slotKey: string;
    fieldKey: keyof LogoDocumentsFormValues;
  } | null>(null);

  const handleOpenHistoryModal = (
    title: string,
    documentType: string,
    fieldKey: keyof LogoDocumentsFormValues
  ) => {
    setActiveHistoryModal({
      isOpen: true,
      slotTitle: title,
      documentType,
      slotKey: buildSlotKey(documentType),
      fieldKey,
    });
  };

  const handlePreviewDocument = async (documentId: string) => {
    if (!fpcId) return;

    // Open a blank tab synchronously within user gesture context to avoid popup blocker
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

  // Synchronous derivation of server logo URL without useEffect
  const matchingLogoDoc = storedDocuments?.find(
    (d) => d.documentType.toLowerCase() === 'companylogo' || d.documentType.toLowerCase() === 'logo'
  );
  const logoDocId = matchingLogoDoc?.id || initialData?.documentIds?.logoFileName;
  const serverLogoUrl = fpcId && logoDocId ? `${API_BASE_URL}${FPC_ENDPOINTS.DOCUMENT_CONTENT(fpcId, logoDocId)}` : null;
  // A freshly selected file wins over the saved document; both render through the
  // shared ImagePreview, which handles a failed/unreachable saved image itself.
  const displayLogoUrl = previews.logo || serverLogoUrl;

  const legacyMoaAoaDoc = storedDocuments?.find(
    (d) => d.documentType.toLowerCase() === 'moaaoa' || d.documentType.toLowerCase() === 'moaandaoa'
  );
  const legacyMoaAoaFileName = legacyMoaAoaDoc?.fileName || initialData?.moaAoaDocName;
  const legacyMoaAoaDocId = legacyMoaAoaDoc?.id || initialData?.documentIds?.moaAoaDocName;

  const formValues: LogoDocumentsFormValues = {
    logoFileName: initialData?.logoFileName || '',
    incorporationCertName: initialData?.incorporationCertName || '',
    panCertName: initialData?.panCertName || '',
    gstinCertName: initialData?.gstinCertName || '',
    fssaiLicenseName: initialData?.fssaiLicenseName || '',
    fssaiExpiryDate: initialData?.fssaiExpiryDate || '',
    seedLicenseName: initialData?.seedLicenseName || '',
    seedLicenseExpiryDate: initialData?.seedLicenseExpiryDate || '',
    fertilizerLicenseName: initialData?.fertilizerLicenseName || '',
    fertilizerLicenseExpiryDate: initialData?.fertilizerLicenseExpiryDate || '',
    rocDocName: initialData?.rocDocName || '',
    moaDocName: initialData?.moaDocName || '',
    aoaDocName: initialData?.aoaDocName || '',
    moaAoaDocName: initialData?.moaAoaDocName || '',
    boardResolutionDocName: initialData?.boardResolutionDocName || '',
    remarks: initialData?.remarks || {},
  };

  // ZERO useEffect for form values: initial values populated directly during component mount
  const {
    control,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useFpcForm<LogoDocumentsFormValues>({
    schema: logoDocumentsSchema,
    defaultValues: formValues,
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });

  useStepValidationTarget(5, setError, stepErrors, validationTarget);

  useImperativeHandle(ref, () => ({
    getDraftValues: () => getValues(),
    getDraftFiles: () => selectedFiles,
  }), [getValues, selectedFiles]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      await onSubmit(getValues(), selectedFiles);
    } catch (err: unknown) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormServerError errors={errors} />

      {/* Main Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
      >
        {/* Header with Step 05 Badge */}
        <div className="flex items-center gap-3.5 mb-2">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
            05
          </div>
          <div>
            <h3 className="text-primary">
              Logo & documents
            </h3>
            <p className="text-secondary mt-0.5">
              Use the details on your official company documents.
            </p>
          </div>
        </div>

        {/* Company Logo Section */}
        <div className="space-y-2">
          <div className="flex items-center gap-0.5">
            <label className="text-primary block">
              Company logo
            </label>
            <InfoTooltip
              guidance={logoDocumentsGuidance.logoFileName}
              fieldLabel="Company logo"
            />
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Logo Preview Square */}
            <ImagePreview
              src={displayLogoUrl}
              alt="Company Logo"
              size="lg"
              fallbackText="No logo"
            />

            {/* Logo Upload Dropzone or Readonly Display */}
            {isReadOnly ? (
              <div className="flex-1 w-full border border-neutral-200 rounded-2xl p-5 bg-neutral-50/50">
                <div className="font-semibold text-primary text-sm truncate">
                  {formValues.logoFileName || 'No logo file registered'}
                </div>
                <small className="text-secondary mt-1 block">
                  PNG, JPG, WebP
                </small>
              </div>
            ) : (
              <Controller
                control={control}
                name="logoFileName"
                render={({ field }) => (
                  <label className="flex-1 w-full border border-neutral-200 hover:border-brand rounded-2xl p-5 flex flex-col justify-center cursor-pointer bg-white hover:bg-neutral-50/50 transition-colors">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const validationMsg = validateCompanyLogoFile(file);
                        if (validationMsg) {
                          setCardFileErrors((prev) => ({ ...prev, logoFileName: validationMsg }));
                          e.target.value = '';
                          return;
                        }
                        setCardFileErrors((prev) => {
                          const next = { ...prev };
                          delete next.logoFileName;
                          return next;
                        });
                        field.onChange(file.name);
                        rememberFile('logoFileName', file);
                        setPreviewFile('logo', file);
                      }}
                    />
                    <div className="flex items-center gap-2.5 font-semibold text-primary">
                      <span className="w-7 h-7 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
                        <Upload className="w-4 h-4 stroke-[2]" />
                      </span>
                      <span>
                        {field.value
                          ? field.value
                          : 'Upload Logo (PNG, JPG, WebP)'}
                      </span>
                    </div>
                    <small className="text-secondary mt-1 ml-9.5 block">
                      PNG, JPG, WebP • Max file size {MAX_COMPANY_LOGO_MB} MB
                    </small>
                    {cardFileErrors.logoFileName && (
                      <p className="text-xs text-danger mt-1.5 ml-9.5 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{cardFileErrors.logoFileName}</span>
                      </p>
                    )}
                  </label>
                )}
              />
            )}
          </div>
        </div>

        {/* Statutory Document Attachments Section */}
        <div className="pt-2">
          <h4 className="font-semibold text-primary mb-4">
            Statutory Document Attachments
          </h4>

          {/* 2-Column Grid for the 10 Statutory Documents */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {STATUTORY_DOCUMENTS.map((doc) => (
              <Controller
                key={doc.key}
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
                  const docId = matchingDoc?.id || initialData?.documentIds?.[doc.key];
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
                                  setCardFileErrors((prev) => ({ ...prev, [doc.key]: validationMsg }));
                                  e.target.value = '';
                                  return;
                                }
                                setCardFileErrors((prev) => {
                                  const next = { ...prev };
                                  delete next[doc.key];
                                  return next;
                                });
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
                                  <input
                                    id={`remark-${doc.key}`}
                                    type="text"
                                    maxLength={500}
                                    placeholder="e.g. Original document uploaded, Updated details..."
                                    value={remarkField.value ?? ''}
                                    onChange={(e) => remarkField.onChange(e.target.value)}
                                    className="w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs text-primary bg-white focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                                  />
                                  {remarkState.error?.message && (
                                    <p className="text-xs text-danger">{remarkState.error.message}</p>
                                  )}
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
            ))}
          </div>

          {/* Preserved Historical Combined ROC MOA & AOA Baseline (Read-Only when legacy record exists) */}
          {legacyMoaAoaFileName && (
            <div className="mt-5 rounded-2xl border border-amber-200/90 bg-amber-50/60 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <h5 className="font-semibold text-sm text-amber-950">
                    Legacy Combined ROC MOA & AOA Document (Preserved Baseline)
                  </h5>
                </div>
                <Badge variant="warning" size="sm">
                  Legacy Original (Read-Only)
                </Badge>
              </div>
              <p className="text-xs text-amber-900">
                Historical file: <span className="font-medium">{legacyMoaAoaFileName}</span>. Preserved untouched for audit compliance; new uploads use the separate ROC, MOA, and AOA cards above.
              </p>
              {legacyMoaAoaDocId && fpcId && (
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => handlePreviewDocument(legacyMoaAoaDocId)}
                    disabled={isFetchingContent}
                    leadingIcon={<Eye className="w-3.5 h-3.5" />}
                    className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
                  >
                    Preview Legacy File
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => handleDownloadDocument(legacyMoaAoaDocId, legacyMoaAoaFileName)}
                    disabled={isFetchingContent}
                    leadingIcon={<Download className="w-3.5 h-3.5" />}
                    className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
                  >
                    Download
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => handleOpenHistoryModal('Legacy Combined ROC MOA & AOA', 'MoaAoa', 'moaAoaDocName')}
                    leadingIcon={<History className="w-3.5 h-3.5 text-amber-800" />}
                    className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
                  >
                    View Legacy History
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onPreviousStep}
          className="rounded-full bg-brand-soft text-brand hover:bg-forest-100 px-6 py-2.5 text-xs font-semibold"
        >
          ← Previous Step
        </Button>
        {isReadOnly ? (
          onNextStep && (
            <Button
              type="button"
              variant="primary"
              onClick={onNextStep}
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Next: Address & Location →
            </Button>
          )
        ) : (
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting || isSaving}
            loadingText="Saving documents..."
            className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            Save and Continue →
          </Button>
        )}
      </div>

      {/* Document Version History Modal */}
      {activeHistoryModal && fpcId && (
        <DocumentVersionHistoryModal
          isOpen={activeHistoryModal.isOpen}
          onClose={() => setActiveHistoryModal(null)}
          fpcId={fpcId}
          slotKey={activeHistoryModal.slotKey}
          documentType={activeHistoryModal.documentType}
          slotTitle={activeHistoryModal.slotTitle}
          canAmend={!isReadOnly && activeHistoryModal.documentType !== 'MoaAoa'}
          onVersionUploaded={(uploaded) => {
            if (uploaded?.fileName) {
              setValue(activeHistoryModal.fieldKey, uploaded.fileName, { shouldDirty: false });
            }
            rememberFile(activeHistoryModal.fieldKey, null);
            setValue(`remarks.${activeHistoryModal.fieldKey}` as const, '', { shouldDirty: false });
          }}
        />
      )}
    </form>
  );
});

FpcLogoDocumentsForm.displayName = 'FpcLogoDocumentsForm';

