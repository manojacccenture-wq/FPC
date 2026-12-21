import { forwardRef, useImperativeHandle, useRef } from 'react';
import { FpcBasicDetailsForm } from '../FpcBasicDetailsForm';
import { FpcLegalRegistrationForm } from '../FpcLegalRegistrationForm';
import { FpcFinancialInformationForm } from '../FpcFinancialInformationForm';
import { FpcBoardOfDirectorsForm } from '../FpcBoardOfDirectorsForm';
import { FpcLogoDocumentsForm, type LogoDocumentsFileMap } from '../FpcLogoDocumentsForm';
import type { DirectorDocumentsFileMap } from '../../constants/documentTypes';
import { FpcAddressLocationForm } from '../FpcAddressLocationForm';
import type { AddressLocationFileMap } from '../../utils/documentUpload';
import { FpcBusinessActivitiesForm } from '../FpcBusinessActivitiesForm';
import { FpcFinalReviewForm } from '../FpcFinalReviewForm';
import type {
  FpcInvitation,
  StepCompletionStatus,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../../types';
import type { RegistrationPendingFiles } from '../../services/registrationValidationService';
import type { FpcInvitationDto } from '../../api/fpcInvitationApi';
import type { FpcDetailsDto } from '../../../fpc/api/fpcApi';
import type { BasicDetailsFormValues } from '../../schemas/basicDetails.schema';
import type { LegalRegistrationFormValues } from '../../schemas/legalRegistration.schema';
import type { FinancialInformationFormValues } from '../../schemas/financialInformation.schema';
import type { BoardOfDirectorsFormValues } from '../../schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';
import type { AddressLocationFormValues } from '../../schemas/addressLocation.schema';
import type { BusinessActivitiesFormValues } from '../../schemas/businessActivities.schema';
import { withLegacyHeadcounts } from '../../utils/fpcFormMapper';
import type { RegistrationStepDrafts } from '../../utils/fpcFormMapper';

export interface FpcRegistrationFormHandle {
  getActiveStepData: () => { values: unknown; files?: unknown } | null;
}

export interface FpcRegistrationFormProps {
  mode: 'editable' | 'readonly';
  currentStep: number;
  onStepChange: (step: number) => void;
  drafts: RegistrationStepDrafts;
  pendingFiles?: RegistrationPendingFiles;
  stepStatuses?: Record<number, StepCompletionStatus>;
  errorsByStep?: Record<number, StepValidationError[]>;
  validationTarget?: ValidationTarget | null;
  // Editable mode handlers & props
  invitation?: FpcInvitation | FpcInvitationDto | null;
  onStepOneSubmit?: (values: BasicDetailsFormValues) => Promise<void> | void;
  onStepTwoSubmit?: (values: LegalRegistrationFormValues) => Promise<void> | void;
  onStepTwoLiveChange?: (values: LegalRegistrationFormValues) => void;
  onStepThreeSubmit?: (values: FinancialInformationFormValues) => Promise<void> | void;
  onStepFourSubmit?: (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap
  ) => Promise<void> | void;
  onStepFiveSubmit?: (values: LogoDocumentsFormValues, files: LogoDocumentsFileMap) => Promise<void> | void;
  onStepSixSubmit?: (values: AddressLocationFormValues, files?: AddressLocationFileMap) => Promise<void> | void;
  onStepSevenSubmit?: (values: BusinessActivitiesFormValues) => Promise<void> | void;
  onFinalSubmit?: () => Promise<void> | void;
  onBackToLogin?: () => void;
  isSubmitting?: boolean;
  /** True while an individual step draft save/upload request is in flight. */
  isSaving?: boolean;
  // Readonly mode props
  fpcDetails?: FpcDetailsDto | null;
}

const noop = () => { };

export const FpcRegistrationForm = forwardRef<FpcRegistrationFormHandle, FpcRegistrationFormProps>(({
  mode,
  currentStep,
  onStepChange,
  drafts,
  pendingFiles,
  stepStatuses,
  errorsByStep,
  validationTarget,
  invitation,
  onStepOneSubmit,
  onStepTwoSubmit,
  onStepTwoLiveChange,
  onStepThreeSubmit,
  onStepFourSubmit,
  onStepFiveSubmit,
  onStepSixSubmit,
  onStepSevenSubmit,
  onFinalSubmit,
  onBackToLogin,
  isSubmitting = false,
  isSaving = false,
  fpcDetails,
}, ref) => {
  const isReadOnly = mode === 'readonly';
  const stepFormRef = useRef<StepFormHandle>(null);

  useImperativeHandle(
    ref,
    () => ({
      getActiveStepData: () => {
        if (!stepFormRef.current) return null;
        return {
          values: stepFormRef.current.getDraftValues(),
          files: stepFormRef.current.getDraftFiles?.(),
        };
      },
    }),
    []
  );

  // Construct fallback minimal invitation for Step 1 when in readonly mode without an invitation object
  const activeInvitation: FpcInvitation = invitation
    ? {
      companyName: invitation.companyName,
      email: invitation.email,
      phoneNumber: invitation.phoneNumber,
      nominatedAdmin: invitation.nominatedAdmin,
      status: (invitation.status as FpcInvitation['status']) || 'completed',
      createdAt: 'createdAt' in invitation ? invitation.createdAt : (invitation as FpcInvitationDto).createdAtUtc,
      expiresAt: 'expiresAt' in invitation ? invitation.expiresAt : (invitation as FpcInvitationDto).expiresAtUtc,
      token: 'token' in invitation ? invitation.token : '',
    }
    : {
      companyName: drafts.step1?.legalName || fpcDetails?.name || 'FPC Enterprise',
      email: drafts.step1?.contactEmail || fpcDetails?.primaryEmail || '',
      phoneNumber: drafts.step1?.contactMobile || fpcDetails?.primaryMobile || '',
      nominatedAdmin: 'TSF Nominated Administrator',
      status: 'completed',
      createdAt: '',
      expiresAt: '',
      token: '',
    };

  switch (currentStep) {
    case 1:
      return (
        <FpcBasicDetailsForm
          ref={stepFormRef}
          invitation={activeInvitation}
          initialData={withLegacyHeadcounts(drafts.step1, drafts.step3)}
          onSubmit={onStepOneSubmit || noop}
          onBackToLogin={onBackToLogin}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(2)}
          stepErrors={errorsByStep?.[1]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 2:
      return (
        <FpcLegalRegistrationForm
          ref={stepFormRef}
          initialData={drafts.step2}
          onSubmit={onStepTwoSubmit || noop}
          onLiveDraftChange={onStepTwoLiveChange}
          onPreviousStep={() => onStepChange(1)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(3)}
          stepErrors={errorsByStep?.[2]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 3:
      return (
        <FpcFinancialInformationForm
          ref={stepFormRef}
          initialData={drafts.step3}
          onSubmit={onStepThreeSubmit || noop}
          onPreviousStep={() => onStepChange(2)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(4)}
          stepErrors={errorsByStep?.[3]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 4:
      return (
        <FpcBoardOfDirectorsForm
          ref={stepFormRef}
          initialData={drafts.step4}
          initialPendingFiles={pendingFiles?.step4}
          onSubmit={onStepFourSubmit || noop}
          onPreviousStep={() => onStepChange(3)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(5)}
          fpcId={fpcDetails?.id}
          invitationToken={invitation?.token}
          stepErrors={errorsByStep?.[4]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 5:
      return (
        <FpcLogoDocumentsForm
          ref={stepFormRef}
          initialData={drafts.step5}
          initialPendingFiles={pendingFiles?.step5}
          onSubmit={onStepFiveSubmit || noop}
          onPreviousStep={() => onStepChange(4)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(6)}
          fpcId={fpcDetails?.id || (invitation as { id?: string })?.id}
          storedDocuments={fpcDetails?.documents}
          stepErrors={errorsByStep?.[5]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 6:
      return (
        <FpcAddressLocationForm
          ref={stepFormRef}
          initialData={drafts.step6}
          initialPendingFiles={pendingFiles?.step6}
          onSubmit={onStepSixSubmit || noop}
          onPreviousStep={() => onStepChange(5)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(7)}
          fpcId={fpcDetails?.id}
          invitationToken={invitation?.token}
          storedDocuments={fpcDetails?.documents}
          stepErrors={errorsByStep?.[6]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 7:
      return (
        <FpcBusinessActivitiesForm
          ref={stepFormRef}
          initialData={drafts.step7}
          onSubmit={onStepSevenSubmit || noop}
          onPreviousStep={() => onStepChange(6)}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(8)}
          stepErrors={errorsByStep?.[7]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );

    case 8:
      return (
        <FpcFinalReviewForm
          step1Data={drafts.step1}
          step2Data={drafts.step2}
          step3Data={drafts.step3}
          step4Data={drafts.step4}
          step5Data={drafts.step5}
          step6Data={drafts.step6}
          step7Data={drafts.step7}
          stepStatuses={stepStatuses}
          errorsByStep={errorsByStep}
          onEditStep={(step) => onStepChange(step)}
          onPreviousStep={() => onStepChange(7)}
          onSubmit={onFinalSubmit || noop}
          isSubmitting={isSubmitting}
          isReadOnly={isReadOnly}
        />
      );

    default:
      return (
        <FpcBasicDetailsForm
          ref={stepFormRef}
          invitation={activeInvitation}
          initialData={withLegacyHeadcounts(drafts.step1, drafts.step3)}
          onSubmit={onStepOneSubmit || noop}
          onBackToLogin={onBackToLogin}
          isReadOnly={isReadOnly}
          onNextStep={() => onStepChange(2)}
          stepErrors={errorsByStep?.[1]}
          validationTarget={validationTarget}
          isSaving={isSaving}
        />
      );
  }
});

FpcRegistrationForm.displayName = 'FpcRegistrationForm';
