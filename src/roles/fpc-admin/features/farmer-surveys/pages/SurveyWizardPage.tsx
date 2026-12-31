import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, FileUp, CheckCircle2, Eye, Download } from 'lucide-react';
import {
  Button,
  Select,
  Alert,
  Badge,
} from '../../../../../shared/components';
import { WizardHeaderBar, WizardStepFooter } from '../../../../../shared/components/wizard';
import { GlobalLoadingOverlay, usePageLoading } from '../../../../../shared/loading';
import { useFpcForm, applyServerErrors, resolveErrorMessage, FormServerError } from '../../../../../shared/forms';
import type { FieldPath } from 'react-hook-form';
import { useAppSelector } from '../../../../../app/store/hooks';
import { getOrCreateFileIdempotencyKey } from '../../../../../shared/utils/idempotentUpload';
import { openOrDownloadAuthenticatedDocument } from '../../../../../shared/utils/memberDocumentActions';
import { FARMER_SURVEY_ENDPOINTS } from '../../../../../shared/api/endpoints/farmerSurveys.endpoints';
import {
  useGetSurveyByIdQuery,
  useUpdateSurveyDraftMutation,
  useSubmitSurveyMutation,
  useApproveSurveyMutation,
  useListSurveyDocumentsQuery,
  useUploadSurveyDocumentMutation,
  type FarmerSurveyDetailDto,
} from '../../../../../features/farmer-surveys/api/farmerSurveysApi';
import {
  DEFAULT_SURVEY_SECTION_ID,
  SURVEY_SECTIONS,
  sectionIdForFieldPath,
} from '../../../../../features/farmer-surveys/constants/surveySections';
import {
  surveyFormSchema,
  surveySubmitSchema,
  type SurveyFormValues,
} from '../../../../../features/farmer-surveys/schemas/surveyForm.schema';
import {
  toSurveyDraftPayload,
  toSurveyFormValues,
} from '../../../../../features/farmer-surveys/services/surveyFormMapper';
import { SurveySectionWorkspace } from '../../../../../features/farmer-surveys/components/SurveySectionWorkspace';
import { SurveyCheckboxField } from '../../../../../features/farmer-surveys/components/SurveyFieldControls';
import type { MemberDocumentDto } from '../../../../../features/identity/api/identityApi';
import { saveSafeOfflineFormDraft } from '../../../../../features/farmers/services/farmerOfflineDrafts';

const surveyUploadIdempotencyCache = new WeakMap<File, string>();

export const SurveyWizardPage: React.FC = () => {
  const { surveyId } = useParams<{ surveyId: string }>();
  const { data: survey, isLoading } = useGetSurveyByIdQuery(surveyId ?? '', { skip: !surveyId });
  const { data: surveyDocs = [] } = useListSurveyDocumentsQuery(surveyId ?? '', { skip: !surveyId });

  if (isLoading) {
    return <GlobalLoadingOverlay isOpen message="Loading survey workspace…" />;
  }

  if (!survey || !surveyId) {
    return <div className="p-8 text-center text-secondary">Survey not found.</div>;
  }

  return <SurveyWizardForm key={survey.id} surveyId={surveyId} survey={survey} surveyDocs={surveyDocs} />;
};

interface SurveyWizardFormProps {
  surveyId: string;
  survey: FarmerSurveyDetailDto;
  surveyDocs: MemberDocumentDto[];
}

const SurveyWizardForm: React.FC<SurveyWizardFormProps> = ({ surveyId, survey, surveyDocs }) => {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const { activeFpcId, currentUser } = useAppSelector((state) => state.auth);

  const [updateDraft, { isLoading: isSaving }] = useUpdateSurveyDraftMutation();
  const [submitSurvey, { isLoading: isSubmitting }] = useSubmitSurveyMutation();
  const [approveSurvey, { isLoading: isApproving }] = useApproveSurveyMutation();
  const [uploadDoc, { isLoading: isUploadingDoc }] = useUploadSurveyDocumentMutation();

  const [activeSectionId, setActiveSectionId] = useState<string>(DEFAULT_SURVEY_SECTION_ID);
  const [docType, setDocType] = useState('SurveyConsentForm');
  const [banner, setBanner] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const readOnly = survey.isLocked || survey.status === 'Approved';

  // Server values hydrate the form (and re-sync after every save) without any useEffect.
  const serverValues = useMemo(() => toSurveyFormValues(survey), [survey]);

  const form = useFpcForm<SurveyFormValues>({
    schema: surveyFormSchema,
    defaultValues: serverValues,
    values: serverValues,
    resetOptions: { keepDirtyValues: true },
  });

  const { control, getValues, setValue, setError, formState: { errors } } = form;

  const persist = async (): Promise<boolean> => {
    setBanner(null);
    const values = getValues();

    if (activeFpcId && currentUser?.userId) {
      await saveSafeOfflineFormDraft(
        activeFpcId,
        currentUser.userId,
        `survey:${survey.id}`,
        toSurveyDraftPayload(values) as unknown as Record<string, unknown>
      );
    }

    try {
      await withPageLoading(
        () => updateDraft({ surveyId: survey.id, body: toSurveyDraftPayload(values) }).unwrap(),
        { message: 'Saving survey draft…' }
      );
      return true;
    } catch (error: unknown) {
      applyServerErrors(error, setError);
      setBanner({ tone: 'danger', text: 'Survey draft could not be saved.' });
      return false;
    }
  };

  const handleSave = async () => {
    if (await persist()) {
      setBanner({ tone: 'success', text: 'All survey sub-sections saved.' });
    }
  };

  const handleSubmitAndApprove = async () => {
    setBanner(null);

    const strict = surveySubmitSchema.safeParse(getValues());
    if (!strict.success) {
      const firstIssue = strict.error.issues[0];
      const path = firstIssue.path.join('.');
      setError(path as FieldPath<SurveyFormValues>, { type: 'validate', message: firstIssue.message });
      setActiveSectionId(sectionIdForFieldPath(path));
      setBanner({ tone: 'danger', text: firstIssue.message });
      return;
    }

    await withPageLoading(
      async () => {
        if (!(await persist())) return;

        try {
          if (survey.status === 'Draft') {
            await submitSurvey({ surveyId: survey.id, approveImmediately: true }).unwrap();
          } else {
            await approveSurvey(survey.id).unwrap();
          }
          setBanner({ tone: 'success', text: 'Survey approved and locked immutably.' });
        } catch (error: unknown) {
          applyServerErrors(error, setError);
          setBanner({
            tone: 'danger',
            text: resolveErrorMessage(error, 'Approval failed.'),
          });
        }
      },
      { message: 'Submitting and approving survey…' }
    );
  };

  const handleUploadSurveyDoc = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    const formData = new FormData();
    formData.append('DocumentType', docType);
    formData.append('File', file);
    try {
      await withPageLoading(
        () =>
          uploadDoc({
            surveyId: survey.id,
            formData,
            idempotencyKey: getOrCreateFileIdempotencyKey(file, surveyUploadIdempotencyCache),
          }).unwrap(),
        { message: 'Uploading survey document…' }
      );
      setBanner({ tone: 'success', text: `Document '${file.name}' uploaded.` });
    } catch (error: unknown) {
      setBanner({
        tone: 'danger',
        text: resolveErrorMessage(error, 'Upload failed.'),
      });
    }
  };

  const sectionNineSlot = (
    <div className="space-y-4 pt-2">
      {!readOnly && (
        <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <Select
              label="Survey Attachment Type"
              value={docType}
              onChange={(event) => setDocType(event.target.value)}
              options={[
                { value: 'SurveyConsentForm', label: 'Signed Survey Consent Form' },
                { value: 'CropFieldPhoto', label: 'Crop Field Photograph' },
                { value: 'EquipmentInvoice', label: 'Equipment Invoice' },
                { value: 'LicenseCopy', label: 'License Copy' },
              ]}
            />
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0F4C36] text-xs font-semibold text-[#0F4C36] cursor-pointer hover:bg-emerald-50">
              <FileUp className="w-4 h-4" />
              {isUploadingDoc ? 'Uploading...' : 'Upload Survey Document'}
              <input type="file" className="hidden" onChange={(event) => handleUploadSurveyDoc(event.target.files)} />
            </label>
          </div>
          {surveyDocs.length > 0 && (
            <ul className="text-xs text-secondary space-y-1">
              {surveyDocs.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-100 bg-neutral-50/60 px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{document.documentType}</span> · {document.fileName} (v{document.versionNumber ?? 1})
                  </span>
                  <span className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      leadingIcon={<Eye className="w-3.5 h-3.5" />}
                      className="h-auto px-1.5 py-0.5 text-[#0F4C36] font-medium hover:underline hover:bg-transparent"
                      onClick={() =>
                        void openOrDownloadAuthenticatedDocument({
                          endpointPath: FARMER_SURVEY_ENDPOINTS.DOCUMENT_CONTENT(surveyId, document.id, false),
                          fileName: document.fileName,
                          activeFpcId,
                          download: false,
                        }).catch(() => setBanner({ tone: 'danger', text: 'Failed to preview survey document.' }))
                      }
                    >
                      View
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      leadingIcon={<Download className="w-3.5 h-3.5" />}
                      className="h-auto px-1.5 py-0.5 text-secondary font-medium hover:text-primary hover:underline hover:bg-transparent"
                      onClick={() =>
                        void openOrDownloadAuthenticatedDocument({
                          endpointPath: FARMER_SURVEY_ENDPOINTS.DOCUMENT_CONTENT(surveyId, document.id, true),
                          fileName: document.fileName,
                          activeFpcId,
                          download: true,
                        }).catch(() => setBanner({ tone: 'danger', text: 'Failed to download survey document.' }))
                      }
                    >
                      Download
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <SurveyCheckboxField
        control={control}
        readOnly={readOnly}
        id="survey-consent"
        name="consentAccepted"
        label="I confirm that the survey observations have been verified with the farmer and are ready to approve & lock."
      />
    </div>
  );

  return (
    <div className="section-flow space-y-6 text-left">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" leadingIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => navigate('/fpc/surveys')}>
          Back to Surveys
        </Button>
        <Badge variant={readOnly ? 'success' : 'warning'} size="sm">
          {survey.surveyKind} · {survey.surveyYear} · v{survey.versionNumber} · {survey.status}
        </Badge>
        {readOnly && (
          <Badge variant="neutral" size="sm">
            <Lock className="w-3 h-3 mr-1 inline" /> Immutable Snapshot
          </Badge>
        )}
      </div>

      <WizardHeaderBar
        eyebrow={`${String(SURVEY_SECTIONS.length).padStart(2, '0')}-SUBSECTION BASELINE & ANNUAL SURVEY`}
        title={`${survey.farmerFullName} (${survey.farmerMemberCode})`}
        subtitle={`Aadhaar: ${survey.maskedAadhaar} · Year ${survey.surveyYear} · Version ${survey.versionNumber}`}
      />

      {banner && (
        <Alert tone={banner.tone} variant="soft" size="sm">
          {banner.text}
        </Alert>
      )}

      <FormServerError errors={errors} />

      <SurveySectionWorkspace
        control={control}
        setValue={setValue}
        errors={errors}
        activeSectionId={activeSectionId}
        onSelectSection={setActiveSectionId}
        readOnly={readOnly}
        sectionNineSlot={sectionNineSlot}
      />

      <WizardStepFooter
        readOnly={readOnly}
        onCancel={() => navigate('/fpc/surveys')}
        onSaveDraft={handleSave}
        isSavingDraft={isSaving}
        nextLabel="Submit & Lock Approved Survey"
        onNext={handleSubmitAndApprove}
        isNextLoading={isSubmitting || isApproving}
      />
    </div>
  );
};

export default SurveyWizardPage;
