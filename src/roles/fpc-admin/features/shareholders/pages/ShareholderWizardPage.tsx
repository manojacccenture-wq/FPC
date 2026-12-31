import React, { useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, AlertCircle, CheckCircle2, X } from 'lucide-react';
import {
  Button,
  ConfirmationModal,
} from '../../../../../shared/components';
import { AUTH_ROLES } from '../../../../../shared/config/appConfig';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import {
  WizardHeaderBar,
  WizardStepper,
  WizardStepFooter,
} from '../../../../../shared/components/wizard';
import { useAppSelector } from '../../../../../app/store/hooks';
import { GlobalLoadingOverlay, usePageLoading } from '../../../../../shared/loading';
import { resolveErrorMessage } from '../../../../../shared/forms/apiErrors';
import { useGetFpcSharePolicyQuery } from '../../../../../features/fpc/api/fpcApi';
import {
  useGetShareholderByIdQuery,
  useCreateShareholderDraftMutation,
  useUpdateShareholderDraftMutation,
  useSubmitShareholderMutation,
  type ShareholderDetailDto,
  type SaveShareholderDraftRequest,
} from '../../../../../features/shareholders/api/shareholdersApi';
import { SHAREHOLDER_WIZARD_STEPS } from '../../../../../features/shareholders/constants/shareholderWizardSteps';
import { useShareholderWizardForm } from '../../../../../features/shareholders/hooks/useShareholderWizardForm';
import { useWizardNavigation } from '../../../../../shared/forms/wizard/useWizardNavigation';
import { useWizardValidation } from '../../../../../shared/forms/wizard/useWizardValidation';
import { validateShareholderForm } from '../../../../../features/shareholders/services/shareholderValidationService';
import { ShareholderRegistrationForm } from '../../../../../features/shareholders/components/wizard/ShareholderRegistrationForm';
import type { PersonBankAccountOption } from '../../../../../features/shareholders/components/wizard/ShareholderBankStepForm';
import { formatDateToISO } from '../../../../../shared/utils/date';

export const ShareholderWizardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id && id !== 'new');

  const { activeFpcId } = useAppSelector((state) => state.auth);

  const { data: existing, isLoading } = useGetShareholderByIdQuery(id ?? '', {
    skip: !isEditMode,
  });
  const { data: policy } = useGetFpcSharePolicyQuery(activeFpcId ?? '', {
    skip: !activeFpcId,
  });

  if (isEditMode && isLoading) {
    return <GlobalLoadingOverlay isOpen message="Loading shareholder record…" />;
  }

  return (
    <ShareholderWizardForm
      key={existing?.id ?? (isEditMode ? id : 'new')}
      id={id}
      isEditMode={isEditMode}
      existing={existing}
      faceValuePerShare={policy?.faceValuePerShare ?? 100}
      maxSharesPerShareholder={policy?.maxSharesPerShareholder ?? 500}
    />
  );
};

interface ShareholderWizardFormProps {
  id?: string;
  isEditMode: boolean;
  existing?: ShareholderDetailDto;
  faceValuePerShare: number;
  maxSharesPerShareholder: number;
}

const STEP_SUBTITLES: Record<number, string> = {
  1: 'Primary identity, contact details, and nominee designation. Minors are permitted as shareholders.',
  2: 'Operational address and geography within the FPC jurisdiction.',
  3: 'Member bank account for equity holding, dividends, and identity verification.',
  4: 'Equity share capital subscription (1–500 shares @ ₹100) and payment mode.',
  5: 'Review all steps before final submission. Each section can be edited directly.',
};

const ShareholderWizardForm: React.FC<ShareholderWizardFormProps> = ({
  id,
  isEditMode,
  existing,
}) => {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const { activeRole } = useAppSelector((state) => state.auth);
  const isTsfAdmin = activeRole === AUTH_ROLES.TSF_ADMIN;
  const isLockedApproved = existing?.status === 'Approved' && existing.isActive;
  const readOnly = isTsfAdmin || isLockedApproved;

  const [shareholderId, setShareholderId] = useState<string | null>(
    existing?.id ?? (isEditMode ? id! : null)
  );
  const [existingAccounts, setExistingAccounts] = useState<PersonBankAccountOption[]>([]);
  const [showCashModal, setShowCashModal] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const submitGuardRef = useRef(false);

  // Wizard navigation
  const {
    currentStep,
    goToStep,
    goNext,
    goPrevious,
    canGoBack,
    canGoNext,
  } = useWizardNavigation({
    totalSteps: 5,
    initialStep: 1,
  });

  // Cross-step validation coordinator
  const {
    errors: validationErrors,
    setErrors: setValidationErrors,
    clearErrors: clearValidationErrors,
    navigateToFirstError,
  } = useWizardValidation();

  // Form instance
  const form = useShareholderWizardForm({ existing });
  const { getValues } = form;

  // RTK Query Mutations
  const [createDraft, { isLoading: isCreatingDraft }] = useCreateShareholderDraftMutation();
  const [updateDraft, { isLoading: isUpdatingDraft }] = useUpdateShareholderDraftMutation();
  const [submitShareholder, { isLoading: isSubmitting }] = useSubmitShareholderMutation();

  const isSavingDraft = isCreatingDraft || isUpdatingDraft;

  // Persists the current form values to backend draft
  const saveDraftToBackend = useCallback(async (): Promise<string | null> => {
    const values = getValues();
    const payload: SaveShareholderDraftRequest = {
      personId: values.personId || null,
      farmerId: values.farmerId || null,
      fullName: values.fullName?.trim() || '',
      socialCategory: values.socialCategory?.trim() || null,
      mobileNumber: values.mobileNumber?.trim() || '',
      aadhaarNumber: values.aadhaarNumber?.trim() || null,
      aadhaarLastFour: values.aadhaarLastFour || null,
      dateOfBirth: formatDateToISO(values.dateOfBirth) || null,
      gender: values.gender?.trim() || null,
      occupation: values.occupation?.trim() || null,
      state: values.state?.trim() || null,
      district: values.district?.trim() || null,
      stateCode: values.stateCode ?? null,
      districtCode: values.districtCode ?? null,
      blockName: values.blockName?.trim() || null,
      gramPanchayat: values.gramPanchayat?.trim() || null,
      village: values.village?.trim() || null,
      pinCode: values.pinCode?.trim() || null,
      postalAddress: values.postalAddress?.trim() || null,
      selectedBankAccountId: values.selectedBankAccountId || null,
      sharesCount: values.sharesCount || 1,
      paymentMode: values.paymentMode || 'UPI',
      upiTransactionRef: values.upiTransactionRef?.trim() || null,
      consentAccepted: Boolean(values.consentAccepted),
      nominees: values.nominees?.map((n) => ({
        id: n.id,
        fullName: n.fullName.trim(),
        relationship: n.relationship.trim(),
        mobileNumber: n.mobileNumber?.trim() || null,
        dateOfBirth: formatDateToISO(n.dateOfBirth) || null,
        gender: n.gender?.trim() || null,
        occupation: n.occupation?.trim() || null,
        aadhaarNumber: n.aadhaarNumber?.trim() || null,
        aadhaarLastFour: n.aadhaarLastFour || null,
        isPrimary: Boolean(n.isPrimary),
      })),
    };

    try {
      return await withPageLoading(
        async () => {
          if (shareholderId) {
            const res = await updateDraft({ id: shareholderId, body: payload }).unwrap();
            setShareholderId(res.id);
            return res.id;
          }
          const res = await createDraft(payload).unwrap();
          setShareholderId(res.id);
          return res.id;
        },
        { message: 'Saving shareholder draft…' }
      );
    } catch (err: unknown) {
      setBanner({ tone: 'danger', text: resolveErrorMessage(err, 'Failed to save shareholder draft.') });
      return null;
    }
  }, [getValues, shareholderId, updateDraft, createDraft, withPageLoading]);

  const handleManualSaveDraft = async () => {
    setBanner(null);
    const savedId = await saveDraftToBackend();
    if (savedId) {
      setBanner({ tone: 'success', text: 'Draft saved successfully.' });
    }
  };

  const handleFinalSubmit = async () => {
    setBanner(null);
    clearValidationErrors();

    const values = getValues();
    const errors = validateShareholderForm(values, true);

    if (errors.length > 0) {
      setValidationErrors(errors);
      navigateToFirstError(goToStep);
      setBanner({
        tone: 'danger',
        text: `Validation failed: Please resolve the issues on Step ${errors[0].step} (${errors[0].message}).`,
      });
      return;
    }

    // If payment mode is CASH, open physical receipt confirmation modal
    if (values.paymentMode === 'CASH') {
      setShowCashModal(true);
      return;
    }

    if (submitGuardRef.current) return;
    submitGuardRef.current = true;
    try {
      await withPageLoading(
        async () => {
          // For UPI mode: Save draft first then submit
          const currentId = await saveDraftToBackend();
          if (!currentId) return;

          try {
            await submitShareholder({
              id: currentId,
              sharesCount: values.sharesCount,
              paymentMode: 'UPI',
              upiTransactionRef: values.upiTransactionRef?.trim() || null,
              verifyPaymentConfirmed: false,
              cashPhysicalReceiptConfirmed: false,
            }).unwrap();

            navigate(`/fpc/shareholders/${currentId}/receipt`, { replace: true });
          } catch (err: unknown) {
            setBanner({ tone: 'danger', text: resolveErrorMessage(err, 'Submission failed.') });
          }
        },
        { message: 'Submitting shareholder registration…' }
      );
    } finally {
      submitGuardRef.current = false;
    }
  };

  const handleConfirmCashSubmit = async (remarks?: string) => {
    if (submitGuardRef.current) return;
    submitGuardRef.current = true;
    const values = getValues();
    try {
      await withPageLoading(
        async () => {
          const currentId = await saveDraftToBackend();
          if (!currentId) return;

          try {
            await submitShareholder({
              id: currentId,
              sharesCount: values.sharesCount,
              paymentMode: 'CASH',
              verifyPaymentConfirmed: false,
              cashPhysicalReceiptConfirmed: true,
              verificationRemarks: remarks || 'Physical cash receipt confirmed by FPC Administrator during submission.',
            }).unwrap();

            setShowCashModal(false);
            navigate(`/fpc/shareholders/${currentId}/receipt`, { replace: true });
          } catch (err: unknown) {
            setBanner({
              tone: 'danger',
              text: resolveErrorMessage(err, 'Failed to verify cash payment and submit.'),
            });
            setShowCashModal(false);
          }
        },
        { message: 'Submitting shareholder registration…' }
      );
    } finally {
      submitGuardRef.current = false;
    }
  };

  const handleAccountsFetched = (accounts: PersonBankAccountOption[]) => {
    setExistingAccounts(accounts);
  };

  const currentValues = getValues();
  const totalAmount = (currentValues.sharesCount || 0) * (currentValues.faceValuePerShare || 100);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Bar */}
      <WizardHeaderBar
        title="Shareholder Registration"
        subtitle={STEP_SUBTITLES[currentStep]}
        onBack={() => navigate('/fpc/shareholders')}
        actions={
          !readOnly && (
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSavingDraft || isSubmitting}
                onClick={handleManualSaveDraft}
                className="flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingDraft ? 'Saving...' : 'Save Draft'}</span>
              </Button>
            </div>
          )
        }
      />

      {/* Banner Notifications */}
      {banner && (
        <div
          className={`flex items-center justify-between p-4 rounded-lg border text-sm font-medium ${
            banner.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.tone === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 5-Step Stepper */}
      <WizardStepper
        steps={SHAREHOLDER_WIZARD_STEPS}
        currentStep={currentStep}
        onStepClick={(step) => {
          setBanner(null);
          goToStep(step);
        }}
      />

      {/* Active Step Form */}
      <div data-tour="shareholder-wizard-content">
      <ShareholderRegistrationForm
        step={currentStep}
        form={form}
        existingAccounts={existingAccounts}
        onAccountsFetched={handleAccountsFetched}
        onJumpToStep={(targetStep) => {
          setBanner(null);
          goToStep(targetStep);
        }}
        onSubmit={handleFinalSubmit}
        onSaveDraft={handleManualSaveDraft}
        isSubmitting={isSubmitting}
        isSavingDraft={isSavingDraft}
        readOnly={readOnly}
        validationErrors={validationErrors}
      />
      </div>

      {/* Wizard Footer (Steps 1 – 4) */}
      {currentStep < 5 && (
        <WizardStepFooter
          onBack={goPrevious}
          canGoBack={canGoBack}
          onNext={() => {
            setBanner(null);
            goNext();
          }}
          nextDisabled={!canGoNext}
          onSaveDraft={handleManualSaveDraft}
          isSavingDraft={isSavingDraft}
          readOnly={readOnly}
          helperText={`Step ${currentStep} of 5 • Free navigation across all sections`}
        />
      )}

      {/* Cash Collection Physical Receipt Confirmation Modal */}
      <ConfirmationModal
        isOpen={showCashModal}
        onClose={() => setShowCashModal(false)}
        onConfirm={handleConfirmCashSubmit}
        title="Confirm Physical Cash Collection"
        description={`Please confirm that physical cash of ${formatIndianCurrency(totalAmount, { stripZeroDecimals: true })} has been collected and counted from ${currentValues.fullName || 'the shareholder'} for ${currentValues.sharesCount} equity shares.`}
        confirmLabel="Confirm Cash & Activate"
        confirmCheckboxLabel="I certify that physical cash has been collected and deposited into the FPC cash box."
        isLoading={isSubmitting}
        remarksLabel="Verification Remarks (Optional)"
        remarksPlaceholder="e.g. Physical cash received at FPC office and counted in presence of shareholder."
      />
    </div>
  );
};
