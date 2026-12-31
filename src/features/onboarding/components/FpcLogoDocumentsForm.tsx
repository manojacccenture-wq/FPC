import { forwardRef, useImperativeHandle, type FormEvent } from 'react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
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
import { DocumentVersionHistoryModal } from './DocumentVersionHistoryModal';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';
import {
  STATUTORY_DOCUMENTS,
  buildLogoDocumentsFormValues,
  type LogoDocumentsFileMap,
  type StoredFpcDocument,
} from './logo-documents-form/logoDocumentsConfig';
import { useLogoDocumentActions } from './logo-documents-form/useLogoDocumentActions';
import { useLogoDocumentsFiles } from './logo-documents-form/useLogoDocumentsFiles';
import { CompanyLogoSection } from './logo-documents-form/CompanyLogoSection';
import { StatutoryDocumentCard } from './logo-documents-form/StatutoryDocumentCard';
import { LegacyMoaAoaSection } from './logo-documents-form/LegacyMoaAoaSection';

export type { LogoDocumentsFileMap, StoredFpcDocument } from './logo-documents-form/logoDocumentsConfig';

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
  const documentActions = useLogoDocumentActions(fpcId);
  const { activeHistoryModal, closeHistoryModal } = documentActions;

  const fileState = useLogoDocumentsFiles(initialPendingFiles);
  const { previews, setPreviewFile, selectedFiles, cardFileErrors, rememberFile, setFileError, clearFileError } =
    fileState;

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

  const formValues: LogoDocumentsFormValues = buildLogoDocumentsFormValues(initialData);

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
        <CompanyLogoSection
          control={control}
          isReadOnly={isReadOnly}
          logoFileName={formValues.logoFileName ?? ''}
          displayLogoUrl={displayLogoUrl}
          error={cardFileErrors.logoFileName}
          onFileAccepted={(file) => {
            rememberFile('logoFileName', file);
            setPreviewFile('logo', file);
          }}
          onFileError={(message) => setFileError('logoFileName', message)}
          onClearFileError={() => clearFileError('logoFileName')}
        />

        {/* Statutory Document Attachments Section */}
        <div className="pt-2">
          <h4 className="font-semibold text-primary mb-4">
            Statutory Document Attachments
          </h4>

          {/* 2-Column Grid for the 10 Statutory Documents */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {STATUTORY_DOCUMENTS.map((doc) => (
              <StatutoryDocumentCard
                key={doc.key}
                doc={doc}
                control={control}
                errors={errors}
                storedDocuments={storedDocuments}
                documentIds={initialData?.documentIds}
                selectedFiles={selectedFiles}
                cardFileErrors={cardFileErrors}
                isReadOnly={isReadOnly}
                fpcId={fpcId}
                documentActions={documentActions}
                fileState={fileState}
              />
            ))}
          </div>

          {/* Preserved Historical Combined ROC MOA & AOA Baseline (Read-Only when legacy record exists) */}
          {legacyMoaAoaFileName && (
            <LegacyMoaAoaSection
              legacyMoaAoaFileName={legacyMoaAoaFileName}
              legacyMoaAoaDocId={legacyMoaAoaDocId}
              fpcId={fpcId}
              documentActions={documentActions}
            />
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
          onClose={closeHistoryModal}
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
