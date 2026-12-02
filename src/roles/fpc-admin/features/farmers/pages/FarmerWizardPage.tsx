import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../../../../../shared/components';
import {
  AutoSaveStatusBadge,
  WizardStepper,
  WizardSectionCard,
} from '../../../../../shared/components/wizard';
import { ValidationModeProvider } from '../../../../../shared/forms';
import { useAppSelector } from '../../../../../app/store/hooks';
import {
  useGetFarmerDetailByIdQuery,
  useRevealFarmerAadhaarMutation,
} from '../../../../../features/farmers/api/farmersApi';
import type { FarmerDetailDto } from '../../../../../shared/api/endpoints/farmers.endpoints';
import {
  FARMER_WIZARD_STEPS,
  FARMER_TRACKED_STEP_COUNT,
} from '../../../../../features/farmers/constants/farmerWizardSteps';
import { useBaselineSurvey } from '../../../../../features/farmer-surveys/hooks/useSurveyDraftSaver';
import { useWizardNavigation } from '../../../../../shared/forms/wizard/useWizardNavigation';
import { useWizardValidation } from '../../../../../shared/forms/wizard/useWizardValidation';
import type { WizardValidationError } from '../../../../../shared/forms/wizard/types';
import { evaluateFarmerStepStatuses } from '../../../../../features/farmers/services/farmerValidationService';
import { FarmerRegistrationForm } from '../../../../../features/farmers/components/wizard/FarmerRegistrationForm';
import type { FarmerProfileSectionFocus } from '../../../../../features/farmers/components/wizard/FarmerProfileStepForm';
import type { FarmerDocumentMeta } from '../../../../../features/farmers/components/FarmerReviewStep';
import { useFpcLetterhead } from '../../../../../features/fpc/hooks/useFpcLetterhead';

// Domain hooks
import { useFarmerWizardForm } from '../../../../../features/farmers/hooks/useFarmerWizardForm';
import { useFarmerIdentityResolution } from '../../../../../features/farmers/hooks/useFarmerIdentityResolution';
import { useFarmerDraftPersistence } from '../../../../../features/farmers/hooks/useFarmerDraftPersistence';
import { useFarmerSubmission } from '../../../../../features/farmers/hooks/useFarmerSubmission';

// Subcomponents
import { FarmerWizardHeader } from '../../../../../features/farmers/components/wizard/FarmerWizardHeader';
import { FarmerWizardFooter } from '../../../../../features/farmers/components/wizard/FarmerWizardFooter';

export const FarmerWizardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id && id !== 'new');

  const { data: existingFarmer, isLoading } = useGetFarmerDetailByIdQuery(id ?? '', {
    skip: !isEditMode,
  });

  if (isEditMode && isLoading) {
    return <div className="p-8 text-center text-secondary">Loading farmer record...</div>;
  }

  return (
    <FarmerWizardForm
      key={existingFarmer?.id ?? (isEditMode ? id : 'new')}
      id={id}
      isEditMode={isEditMode}
      existingFarmer={existingFarmer}
    />
  );
};

interface FarmerWizardFormProps {
  id?: string;
  isEditMode: boolean;
  existingFarmer?: FarmerDetailDto;
}

const STEP_TITLES: Record<number, { title: string; subtitle?: string }> = {
  1: {
    title: 'Profile & contact details',
    subtitle: 'Primary identity, contact details, bank & KYC, and the farmer consent.',
  },
  2: {
    title: 'Baseline survey',
    subtitle: 'Comprehensive nine-section baseline survey capturing land holding, irrigation, crops, livestock, and activities.',
  },
  3: {
    title: 'Review & submit',
    subtitle: 'Check every section before submitting. Each section can be edited without losing any entered values.',
  },
};

const FarmerWizardForm: React.FC<FarmerWizardFormProps> = ({
  id,
  isEditMode,
  existingFarmer,
}) => {
  const navigate = useNavigate();

  const { activeFpcId, currentUser, activeRole } = useAppSelector((state) => state.auth);
  const { isOnline } = useAppSelector((state) => state.sync);
  const canRevealPii = activeRole === 'FpcAdmin';

  const [revealAadhaar] = useRevealFarmerAadhaarMutation();

  const [farmerId, setFarmerId] = useState<string | null>(existingFarmer?.id ?? (isEditMode ? id! : null));
  const [assignedMemberCode, setAssignedMemberCode] = useState<string | null>(existingFarmer?.memberCode ?? null);
  const [primaryBankAccountId, setPrimaryBankAccountId] = useState<string | null>(
    existingFarmer?.primaryBankAccountId ?? null
  );
  const [statusBanner, setStatusBanner] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null);
  const [sectionFocus, setSectionFocus] = useState<FarmerProfileSectionFocus>(null);

  const isApproved = existingFarmer?.status === 'Approved';

  // 1. Shared Wizard Navigation Hook
  const {
    currentStep,
    goToStep,
    goBack,
  } = useWizardNavigation({
    totalSteps: 3,
    initialStep: 1,
    syncQueryParam: true,
    queryParamKey: 'step',
  });

  // 2. Shared Wizard Cross-Step Validation Hook
  const {
    activeTarget: validationTarget,
    clearActiveTarget,
    navigateToError,
  } = useWizardValidation<WizardValidationError>();

  // 3. Baseline Survey Query
  const { detail: baselineSurvey, isLoading: isBaselineLoading } = useBaselineSurvey(farmerId);
  const [baselineSurveyId, setBaselineSurveyId] = useState<string | null>(null);
  const resolvedBaselineSurveyId = baselineSurveyId ?? baselineSurvey?.id ?? null;

  // 4. Form State Hook (single source of truth for Step 1 and Step 2)
  const { stepOneForm, surveyForm, getDrafts } = useFarmerWizardForm({
    existingFarmer,
    baselineSurvey,
    personId: existingFarmer?.personId ?? null,
  });

  // 5. Identity Resolution & Deduplication Hook
  const {
    personId,
    setPersonId,
    maskedAadhaarDisplay,
    setMaskedAadhaarDisplay,
    lookupStatus,
    lookupMatches,
    linkedPersonMatch,
    identityDecision,
    handleIdentityLookup,
    handleSelectCandidate,
    handleUnlinkCandidate,
    handleConfirmDistinct,
  } = useFarmerIdentityResolution({
    existingFarmer,
    stepOneForm,
    surveyForm,
    isEditMode,
  });

  // 6. Draft Persistence Hook (Dexie IndexedDB offline drafts + auto-save status)
  const {
    draftSaveState,
    setDraftSaveState,
    draftSavedAt,
    setDraftSavedAt,
    saveOfflineDraft,
  } = useFarmerDraftPersistence({
    isEditMode,
    activeFpcId: activeFpcId ?? null,
    userId: currentUser?.userId ?? null,
    farmerId,
    resolvedBaselineSurveyId,
    isOnline,
    stepOneForm,
    surveyForm,
    setAssignedMemberCode,
  });

  // 7. Submission & Pipeline Orchestration Hook
  const {
    handleFooterSaveDraft,
    handleWizardNext,
    handleSubmitOrAmend,
    amendmentReason,
    setAmendmentReason,
    amendmentError,
    isSaving,
    isSubmittingFinal,
  } = useFarmerSubmission({
    farmerId,
    setFarmerId,
    personId,
    setPersonId,
    assignedMemberCode,
    setAssignedMemberCode,
    setMaskedAadhaarDisplay,
    primaryBankAccountId,
    setPrimaryBankAccountId,
    stepOneForm,
    surveyForm,
    identityDecision,
    isApproved,
    isEditMode,
    baselineSurveyId,
    setBaselineSurveyId,
    resolvedBaselineSurveyId,
    isOnline,
    saveOfflineDraft,
    setDraftSaveState,
    setDraftSavedAt,
    setStatusBanner,
    goToStep,
    clearActiveTarget,
    navigateToError,
  });

  // 8. Evaluated step status & readiness
  const summary = useMemo(() => {
    const drafts = getDrafts();
    return evaluateFarmerStepStatuses(drafts, {
      personId,
      primaryBankAccountId,
      isApproved,
    });
  }, [getDrafts, personId, primaryBankAccountId, isApproved]);

  // 9. Letterhead & document metadata for printing
  const letterhead = useFpcLetterhead();
  const documentMeta = useMemo<FarmerDocumentMeta>(
    () => ({
      letterhead,
      memberCode: assignedMemberCode || existingFarmer?.memberCode || '',
      serialNo: existingFarmer?.serialNo ?? null,
      postalAddress: existingFarmer?.postalAddress ?? null,
      statusLabel: existingFarmer?.status ?? 'Draft — not submitted',
      staffName: currentUser?.fullName ?? null,
    }),
    [
      letterhead,
      assignedMemberCode,
      existingFarmer?.memberCode,
      existingFarmer?.serialNo,
      existingFarmer?.postalAddress,
      existingFarmer?.status,
      currentUser?.fullName,
    ]
  );

  const handleStepNavigate = (targetStep: number, section?: 'identity' | 'bank') => {
    if (section) {
      setSectionFocus(section);
    }
    clearActiveTarget();
    setStatusBanner(null);
    goToStep(targetStep);
  };

  const handleRevealAadhaar = async () => {
    const res = await revealAadhaar({
      id: farmerId ?? id!,
      reason: 'Farmer identity verification by FPC Admin',
    }).unwrap();
    return res.aadhaarNumber;
  };

  const entityDisplayName = existingFarmer?.fullName
    ? `${existingFarmer.fullName}${assignedMemberCode || existingFarmer.memberCode ? ` (${assignedMemberCode || existingFarmer.memberCode})` : ''}`
    : isEditMode
      ? `Farmer Profile${assignedMemberCode ? ` (${assignedMemberCode})` : ''}`
      : 'New Farmer Registration';

  return (
    <ValidationModeProvider>
      <div className="section-flow space-y-6 text-left">
        {/* Navigation header card matching Image 1 */}
        <FarmerWizardHeader
          onBack={() => navigate('/fpc/farmers')}
          entityName={entityDisplayName}
          onSaveAndExit={isApproved ? undefined : handleFooterSaveDraft}
          isSavingAndExit={isSaving}
          status={existingFarmer?.status}
          isApproved={isApproved}
          isEditMode={isEditMode}
          farmerName={existingFarmer?.fullName}
          memberCode={assignedMemberCode || existingFarmer?.memberCode}
        />

        {statusBanner && (
          <Alert tone={statusBanner.tone} variant="soft" size="sm">
            {statusBanner.text}
          </Alert>
        )}

        {/* 3-Step Progress Stepper matching Image 1 */}
        <WizardStepper
          steps={FARMER_WIZARD_STEPS}
          currentStep={currentStep}
          trackedStepCount={FARMER_TRACKED_STEP_COUNT}
          stepStatuses={summary.stepStatuses}
          onStepClick={handleStepNavigate}
        />

        {/* Main Step Form Card */}
        <WizardSectionCard
          stepNumber={currentStep}
          title={STEP_TITLES[currentStep]?.title ?? `Step ${currentStep}`}
          subtitle={STEP_TITLES[currentStep]?.subtitle}
          statusSlot={
            currentStep === 1 ? (
              <AutoSaveStatusBadge
                saveState={draftSaveState}
                lastSavedAt={draftSavedAt}
                completionPercent={summary.readinessPercent}
              />
            ) : currentStep === 2 && isBaselineLoading ? (
              <p className="text-xs text-secondary">Loading baseline survey...</p>
            ) : undefined
          }
          footerSlot={
            <FarmerWizardFooter
              currentStep={currentStep}
              onBack={goBack}
              onNext={() => void handleWizardNext(currentStep)}
              isNextLoading={isSaving || isSubmittingFinal}
              isApproved={isApproved}
              isBackDisabled={isSaving || isSubmittingFinal}
            />
          }
        >
          <FarmerRegistrationForm
            currentStep={currentStep}
            onStepChange={handleStepNavigate}
            stepOneForm={stepOneForm}
            isEditMode={isEditMode}
            farmerId={farmerId}
            personId={personId}
            maskedAadhaarDisplay={maskedAadhaarDisplay}
            canRevealPii={canRevealPii}
            onRevealAadhaar={handleRevealAadhaar}
            lookupStatus={lookupStatus}
            lookupMatches={lookupMatches}
            linkedPerson={linkedPersonMatch}
            onSelectCandidate={handleSelectCandidate}
            onUnlinkCandidate={handleUnlinkCandidate}
            onConfirmDistinct={handleConfirmDistinct}
            onLookupIdentity={handleIdentityLookup}
            primaryBankAccountId={primaryBankAccountId}
            onSelectBankAccount={setPrimaryBankAccountId}
            surveyForm={surveyForm}
            onSubmitFinal={handleSubmitOrAmend}
            onPrintPreview={() => window.print()}
            isSubmittingFinal={isSubmittingFinal}
            isApproved={isApproved}
            amendmentReason={amendmentReason}
            onAmendmentReasonChange={setAmendmentReason}
            amendmentError={amendmentError}
            documentMeta={documentMeta}
            errorsByStep={summary.errorsByStep}
            validationTarget={validationTarget}
            sectionFocus={sectionFocus}
            onSectionFocusHandled={() => setSectionFocus(null)}
          />
        </WizardSectionCard>
      </div>
    </ValidationModeProvider>
  );
};

export default FarmerWizardPage;
