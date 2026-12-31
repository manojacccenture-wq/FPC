import type { FpcDetailsDto } from '../../../../../features/fpc/api/fpcApi';
import type { RegistrationStepDrafts } from '../../../../../features/onboarding/utils/fpcFormMapper';
import type { RegistrationPendingFiles } from '../../../../../features/onboarding/services/registrationValidationService';
import type { StepValidationError } from '../../../../../features/onboarding/types';
import type { DirectorDocumentsFileMap } from '../../../../../features/onboarding/constants/documentTypes';
import type { LogoDocumentsFileMap } from '../../../../../features/onboarding/components/FpcLogoDocumentsForm';
import type { AddressLocationFileMap } from '../../../../../features/onboarding/utils/documentUpload';
import type { BasicDetailsFormValues } from '../../../../../features/onboarding/schemas/basicDetails.schema';
import type { LegalRegistrationFormValues } from '../../../../../features/onboarding/schemas/legalRegistration.schema';
import type { FinancialInformationFormValues } from '../../../../../features/onboarding/schemas/financialInformation.schema';
import type { BoardOfDirectorsFormValues } from '../../../../../features/onboarding/schemas/boardOfDirectors.schema';
import type { LogoDocumentsFormValues } from '../../../../../features/onboarding/schemas/logoDocuments.schema';
import type { AddressLocationFormValues } from '../../../../../features/onboarding/schemas/addressLocation.schema';
import type { BusinessActivitiesFormValues } from '../../../../../features/onboarding/schemas/businessActivities.schema';

/**
 * Overlays unsaved in-memory step edits onto server-hydrated drafts without discarding
 * server-backed Step 5 document IDs.
 */
export function mergeSelfRegistrationDrafts(
  serverDrafts: RegistrationStepDrafts,
  unsavedStepDrafts: Partial<RegistrationStepDrafts>
): RegistrationStepDrafts {
  return {
    step1: unsavedStepDrafts.step1 ?? serverDrafts.step1,
    step2: unsavedStepDrafts.step2 ?? serverDrafts.step2,
    step3: unsavedStepDrafts.step3 ?? serverDrafts.step3,
    step4: unsavedStepDrafts.step4 ?? serverDrafts.step4,
    step5: unsavedStepDrafts.step5
      ? {
          ...unsavedStepDrafts.step5,
          documentIds: {
            ...(serverDrafts.step5?.documentIds ?? {}),
            ...(unsavedStepDrafts.step5.documentIds ?? {}),
          },
        }
      : serverDrafts.step5,
    step6: unsavedStepDrafts.step6 ?? serverDrafts.step6,
    step7: unsavedStepDrafts.step7 ?? serverDrafts.step7,
  };
}

/**
 * Captures the currently mounted step's values and pending File objects into updated
 * unsaved-draft and pending-file maps without triggering uploads or API saves.
 */
export function applyActiveStepCapture(args: {
  currentStep: number;
  activeData: { values: unknown; files?: unknown } | null | undefined;
  unsavedStepDrafts: Partial<RegistrationStepDrafts>;
  pendingFiles: RegistrationPendingFiles;
  currentStepFiveDocumentIds?: Record<string, string>;
}): {
  didCapture: boolean;
  nextUnsaved: Partial<RegistrationStepDrafts>;
  nextPendingFiles: RegistrationPendingFiles;
} {
  const { currentStep, activeData, unsavedStepDrafts, pendingFiles, currentStepFiveDocumentIds } =
    args;

  if (!activeData || !activeData.values || currentStep < 1 || currentStep > 7) {
    return {
      didCapture: false,
      nextUnsaved: { ...unsavedStepDrafts },
      nextPendingFiles: { ...pendingFiles },
    };
  }

  let nextUnsaved: Partial<RegistrationStepDrafts> = { ...unsavedStepDrafts };
  let nextPendingFiles: RegistrationPendingFiles = { ...pendingFiles };

  if (currentStep === 1) {
    nextUnsaved = { ...nextUnsaved, step1: activeData.values as BasicDetailsFormValues };
  } else if (currentStep === 2) {
    nextUnsaved = { ...nextUnsaved, step2: activeData.values as LegalRegistrationFormValues };
  } else if (currentStep === 3) {
    nextUnsaved = { ...nextUnsaved, step3: activeData.values as FinancialInformationFormValues };
  } else if (currentStep === 4) {
    nextUnsaved = { ...nextUnsaved, step4: activeData.values as BoardOfDirectorsFormValues };
    nextPendingFiles = {
      ...nextPendingFiles,
      step4: (activeData.files as DirectorDocumentsFileMap | undefined) ?? {},
    };
  } else if (currentStep === 5) {
    nextUnsaved = {
      ...nextUnsaved,
      step5: {
        ...(activeData.values as LogoDocumentsFormValues),
        documentIds: currentStepFiveDocumentIds ?? {},
      },
    };
    nextPendingFiles = {
      ...nextPendingFiles,
      step5: (activeData.files as LogoDocumentsFileMap | undefined) ?? {},
    };
  } else if (currentStep === 6) {
    nextUnsaved = { ...nextUnsaved, step6: activeData.values as AddressLocationFormValues };
    nextPendingFiles = {
      ...nextPendingFiles,
      step6: (activeData.files as AddressLocationFileMap | undefined) ?? {},
    };
  } else if (currentStep === 7) {
    nextUnsaved = { ...nextUnsaved, step7: activeData.values as BusinessActivitiesFormValues };
  }

  return { didCapture: true, nextUnsaved, nextPendingFiles };
}

/**
 * Merges server-returned step validation errors over client validation errors per step.
 */
export function mergeServerStepErrors(
  clientErrorsByStep: Record<number, StepValidationError[]>,
  serverStepErrors: StepValidationError[]
): Record<number, StepValidationError[]> {
  if (serverStepErrors.length === 0) return clientErrorsByStep;

  const merged: Record<number, StepValidationError[]> = { ...clientErrorsByStep };
  const grouped = new Map<number, StepValidationError[]>();

  for (const err of serverStepErrors) {
    const list = grouped.get(err.step) ?? [];
    list.push(err);
    grouped.set(err.step, list);
  }

  for (const [step, errs] of grouped.entries()) {
    merged[step] = errs;
  }

  return merged;
}

/**
 * Returns true when the FPC registration has already been submitted for review or approved.
 */
export function isFpcRegistrationLocked(fpcDetails?: FpcDetailsDto | null): boolean {
  return (
    fpcDetails?.statusLabel === 'Pending Review' ||
    fpcDetails?.status === 'Active' ||
    fpcDetails?.statusLabel === 'Active'
  );
}
