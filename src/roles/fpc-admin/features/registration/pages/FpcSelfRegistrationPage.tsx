import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { OnboardingStepper } from '../../../../../features/onboarding/components/OnboardingStepper';
import { ValidationErrorSummary } from '../../../../../features/onboarding/components/ValidationErrorSummary';
import { RegistrationErrorAlert } from '../../../../../features/onboarding/components/RegistrationErrorAlert';
import { FpcRegistrationForm } from '../../../../../features/onboarding/components/registration-form/FpcRegistrationForm';
import { Alert } from '../../../../../shared/components';
import { UploadQueueList } from '../../../../../shared/components/UploadQueueList';
import { ValidationModeProvider } from '../../../../../shared/forms';
import { VALIDATION_TOGGLE_ENABLED } from '../../../../../shared/config/env';
import { SelfRegistrationHeaderBar } from '../components/SelfRegistrationHeaderBar';
import { useFpcSelfRegistrationWizard } from '../hooks/useFpcSelfRegistrationWizard';

/**
 * Authenticated 8-step FPC Self-Registration page composed from wizard orchestration hook,
 * staged upload coordinator, shared validation banners, and the unified registration form.
 */
export const FpcSelfRegistrationPage: React.FC = () => {
  const {
    formRef,
    errorAlertRef,
    fpcDetails,
    fpcTitle,
    isLoading,
    isSubmittedOrApproved,
    isValidationBypassed,
    isSavingDraft,
    isSubmittingFinal,
    currentStep,
    drafts,
    pendingFiles,
    validationSummary,
    effectiveErrorsByStep,
    submissionErrors,
    setSubmissionErrors,
    validationTarget,
    statusMessage,
    apiError,
    setApiError,
    uploadQueue,
    handleStepNavigate,
    navigateToValidationError,
    handleStepOneSubmit,
    handleStepTwoSubmit,
    handleStepTwoLiveChange,
    handleStepThreeSubmit,
    handleStepFourSubmit,
    handleStepFiveSubmit,
    handleStepSixSubmit,
    handleStepSevenSubmit,
    handleFinalSubmit,
    handleSaveAndReturn,
    navigateToDashboard,
  } = useFpcSelfRegistrationWizard();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F4C36]" />
      </div>
    );
  }

  return (
    <ValidationModeProvider>
      <div className="space-y-6">
        <SelfRegistrationHeaderBar
          fpcTitle={fpcTitle}
          isSavingDraft={isSavingDraft}
          showValidationToggle={VALIDATION_TOGGLE_ENABLED}
          onBackToDashboard={navigateToDashboard}
          onSaveAndReturn={handleSaveAndReturn}
        />

        {isValidationBypassed && (
          <Alert tone="demo" variant="card" title="Validation paused — demo mode">
            Mandatory-field checks are turned off on this browser so every step can be explored
            freely. Values are still saved, and the server validates everything when the
            application is submitted.
          </Alert>
        )}

        {apiError && (
          <RegistrationErrorAlert
            ref={errorAlertRef}
            error={apiError}
            onClose={() => setApiError(null)}
          />
        )}

        <ValidationErrorSummary
          errors={submissionErrors}
          activeError={validationTarget?.error}
          onSelectError={navigateToValidationError}
          onDismiss={() => setSubmissionErrors([])}
        />

        {statusMessage && (
          <Alert tone="success">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          </Alert>
        )}

        <UploadQueueList items={uploadQueue.items} onClear={uploadQueue.clear} />

        <OnboardingStepper
          currentStep={currentStep}
          stepStatuses={validationSummary.stepStatuses}
          onStepClick={handleStepNavigate}
        />

        <div
          className="bg-white rounded-xl border border-[#E1E8E6] p-6 shadow-sm"
          data-tour={`fpc-step-${currentStep}`}
        >
          <FpcRegistrationForm
            ref={formRef}
            mode={isSubmittedOrApproved ? 'readonly' : 'editable'}
            currentStep={currentStep}
            onStepChange={handleStepNavigate}
            drafts={drafts}
            pendingFiles={pendingFiles}
            stepStatuses={validationSummary.stepStatuses}
            errorsByStep={effectiveErrorsByStep}
            validationTarget={validationTarget}
            fpcDetails={fpcDetails}
            onStepOneSubmit={handleStepOneSubmit}
            onStepTwoSubmit={handleStepTwoSubmit}
            onStepTwoLiveChange={handleStepTwoLiveChange}
            onStepThreeSubmit={handleStepThreeSubmit}
            onStepFourSubmit={handleStepFourSubmit}
            onStepFiveSubmit={handleStepFiveSubmit}
            onStepSixSubmit={handleStepSixSubmit}
            onStepSevenSubmit={handleStepSevenSubmit}
            onFinalSubmit={handleFinalSubmit}
            isSubmitting={isSubmittingFinal}
            isSaving={isSavingDraft}
            onBackToLogin={navigateToDashboard}
          />
        </div>
      </div>
    </ValidationModeProvider>
  );
};
