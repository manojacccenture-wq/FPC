import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Alert } from '../../../shared/components/Alert';
import { UploadQueueList } from '../../../shared/components/UploadQueueList';
import { ValidationModeProvider } from '../../../shared/forms';
import { VALIDATION_TOGGLE_ENABLED } from '../../../shared/config/env';
import { OnboardingStepper } from '../components/OnboardingStepper';
import { ValidationErrorSummary } from '../components/ValidationErrorSummary';
import { RegistrationErrorAlert } from '../components/RegistrationErrorAlert';
import { FpcRegistrationForm } from '../components/registration-form/FpcRegistrationForm';
import { RegistrationHeaderBar } from '../components/registration-page/RegistrationHeaderBar';
import { InvalidInvitationView } from '../components/registration-page/InvalidInvitationView';
import { RegistrationSubmittedCard } from '../components/registration-page/RegistrationSubmittedCard';
import { useFpcRegistrationWizard } from '../hooks/useFpcRegistrationWizard';
import { buildInvitationSummary } from '../utils/invitationSubmissionMapper';

/**
 * Public 8-step FPC onboarding wizard reached via a TSF Administrator invitation token.
 */
export const FpcRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    formRef,
    rawToken,
    activeToken,
    validationResult,
    isValidating,
    currentStep,
    drafts,
    pendingFiles,
    validationSummary,
    submissionErrors,
    typedValidationTarget,
    clearSubmissionErrors,
    isValidationBypassed,
    isFinalSubmitting,
    isSubmitted,
    setIsSubmitted,
    stepSuccessMessage,
    setStepSuccessMessage,
    finalApiError,
    setFinalApiError,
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
  } = useFpcRegistrationWizard();

  const handleBackToLogin = () => {
    navigate('/login');
  };

  if (isValidating) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-center items-center p-8">
        <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-semibold text-secondary uppercase tracking-wider">
          Validating Invitation Security Credentials...
        </p>
      </div>
    );
  }

  if (!rawToken || !validationResult?.isValid) {
    return (
      <InvalidInvitationView
        rawToken={rawToken}
        errorMessage={validationResult?.errorMessage}
        onBackToLogin={handleBackToLogin}
      />
    );
  }

  const invitation = buildInvitationSummary(rawToken, validationResult);

  return (
    <ValidationModeProvider>
      <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl w-full mx-auto space-y-6">
          <RegistrationHeaderBar
            showValidationToggle={VALIDATION_TOGGLE_ENABLED}
            onBackToLogin={handleBackToLogin}
          />

          <div className="pt-2">
            <p className="floating-label font-bold text-brand">
              TATA STEEL FOUNDATION • FPC COMPANY ONBOARDING
            </p>
            <h1 className="page-heading text-primary mt-1">Onboard New Producer Company</h1>
            <p className="text-secondary mt-1">
              8-Step structured onboarding wizard. Complete company legal, financial, governance, and
              operational records.
            </p>
          </div>

          {isValidationBypassed && (
            <Alert tone="demo" variant="card" title="Validation paused — demo mode">
              Mandatory-field checks are turned off on this browser so every step can be explored
              freely. Values are still saved, and the server validates everything when the
              application is submitted.
            </Alert>
          )}

          <OnboardingStepper
            currentStep={currentStep}
            stepStatuses={validationSummary.stepStatuses}
            onStepClick={handleStepNavigate}
          />

          {stepSuccessMessage && (
            <Alert
              tone="success"
              variant="card"
              title="Progress Saved"
              onClose={() => setStepSuccessMessage(null)}
              icon={<CheckCircle2 className="w-5 h-5 text-success" />}
            >
              {stepSuccessMessage}
            </Alert>
          )}

          {!isSubmitted && (
            <>
              {finalApiError && (
                <RegistrationErrorAlert
                  error={finalApiError}
                  onClose={() => setFinalApiError(null)}
                />
              )}

              <ValidationErrorSummary
                errors={submissionErrors}
                activeError={typedValidationTarget?.error}
                onSelectError={navigateToValidationError}
                onDismiss={clearSubmissionErrors}
              />

              <UploadQueueList items={uploadQueue.items} onClear={uploadQueue.clear} />

              <FpcRegistrationForm
                ref={formRef}
                mode="editable"
                currentStep={currentStep}
                onStepChange={handleStepNavigate}
                drafts={drafts}
                pendingFiles={pendingFiles}
                stepStatuses={validationSummary.stepStatuses}
                errorsByStep={validationSummary.errorsByStep}
                validationTarget={typedValidationTarget}
                invitation={invitation}
                onStepOneSubmit={handleStepOneSubmit}
                onStepTwoSubmit={handleStepTwoSubmit}
                onStepTwoLiveChange={handleStepTwoLiveChange}
                onStepThreeSubmit={handleStepThreeSubmit}
                onStepFourSubmit={handleStepFourSubmit}
                onStepFiveSubmit={handleStepFiveSubmit}
                onStepSixSubmit={handleStepSixSubmit}
                onStepSevenSubmit={handleStepSevenSubmit}
                onFinalSubmit={handleFinalSubmit}
                onBackToLogin={handleBackToLogin}
                isSubmitting={isFinalSubmitting}
              />
            </>
          )}

          {isSubmitted && (
            <RegistrationSubmittedCard
              invitation={invitation}
              applicationReference={activeToken}
              onReviewDetails={() => setIsSubmitted(false)}
              onBackToLogin={handleBackToLogin}
            />
          )}
        </div>

        <footer className="max-w-5xl w-full mx-auto text-center text-xs text-neutral-400 pt-8 pb-4">
          © {new Date().getFullYear()} Tata Steel Foundation • All rights reserved
        </footer>
      </div>
    </ValidationModeProvider>
  );
};
