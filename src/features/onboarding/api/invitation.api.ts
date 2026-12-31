import type {
  FpcBasicDetailsFormData,
  FpcLegalRegistrationFormData,
  FpcFinancialInformationFormData,
  FpcBoardOfDirectorsFormData,
  FpcLogoDocumentsFormData,
  FpcAddressLocationFormData,
  FpcBusinessActivitiesFormData,
} from '../types';
import {
  registrationDraftStorage,
  type AllOnboardingDrafts,
  type DraftIdentifier,
  type DraftIdentifierInput,
} from './registrationDraftStorage';

export type { AllOnboardingDrafts, DraftIdentifier, DraftIdentifierInput };

interface StepSubmissionResult {
  success: boolean;
  nextStep: number;
  message: string;
}

class InvitationApi {
  /** Delegates draft key resolution to `registrationDraftStorage`. */
  public resolveDraftKey(identifier?: DraftIdentifierInput | null): string {
    return registrationDraftStorage.resolveDraftKey(identifier);
  }

  /** Reads stored drafts for all steps in a single key resolution pass. */
  public getAllDrafts(identifier: DraftIdentifierInput): AllOnboardingDrafts {
    return registrationDraftStorage.getAllDrafts(identifier);
  }

  public getStepOneData(identifier: DraftIdentifierInput): Partial<FpcBasicDetailsFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcBasicDetailsFormData>(identifier, 1);
  }

  public async submitStepOne(token: string, details: FpcBasicDetailsFormData): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 1, details);
    return {
      success: true,
      nextStep: 2,
      message: 'Basic company details saved successfully.',
    };
  }

  public getStepTwoData(identifier: DraftIdentifierInput): Partial<FpcLegalRegistrationFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcLegalRegistrationFormData>(identifier, 2);
  }

  public async submitStepTwo(token: string, details: FpcLegalRegistrationFormData): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 2, details);
    return {
      success: true,
      nextStep: 3,
      message: 'Legal and registration records saved successfully.',
    };
  }

  public getStepThreeData(identifier: DraftIdentifierInput): Partial<FpcFinancialInformationFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcFinancialInformationFormData>(identifier, 3);
  }

  public async submitStepThree(
    token: string,
    details: FpcFinancialInformationFormData
  ): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 3, details);
    return {
      success: true,
      nextStep: 4,
      message: 'Financial information saved successfully.',
    };
  }

  public getStepFourData(identifier: DraftIdentifierInput): Partial<FpcBoardOfDirectorsFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcBoardOfDirectorsFormData>(identifier, 4);
  }

  public async submitStepFour(token: string, details: FpcBoardOfDirectorsFormData): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 4, details);
    return {
      success: true,
      nextStep: 5,
      message: 'Board of directors saved successfully.',
    };
  }

  public getStepFiveData(identifier: DraftIdentifierInput): Partial<FpcLogoDocumentsFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcLogoDocumentsFormData>(identifier, 5);
  }

  public async submitStepFive(token: string, details: FpcLogoDocumentsFormData): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 5, details);
    return {
      success: true,
      nextStep: 6,
      message: 'Logo and documents saved successfully.',
    };
  }

  public getStepSixData(identifier: DraftIdentifierInput): Partial<FpcAddressLocationFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcAddressLocationFormData>(identifier, 6);
  }

  public async submitStepSix(token: string, details: FpcAddressLocationFormData): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 6, details);
    return {
      success: true,
      nextStep: 7,
      message: 'Address and location details saved successfully.',
    };
  }

  public getStepSevenData(identifier: DraftIdentifierInput): Partial<FpcBusinessActivitiesFormData> | null {
    return registrationDraftStorage.getStepDraft<FpcBusinessActivitiesFormData>(identifier, 7);
  }

  public async submitStepSeven(
    token: string,
    details: FpcBusinessActivitiesFormData
  ): Promise<StepSubmissionResult> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    registrationDraftStorage.saveStepDraft(token, 7, details);
    return {
      success: true,
      nextStep: 8,
      message: 'Business activities saved successfully.',
    };
  }

  public async submitFinalReview(token: string): Promise<{ success: boolean; message: string }> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    registrationDraftStorage.markCompleted(token);
    return {
      success: true,
      message: 'Onboarding application successfully submitted for administrative review and verification.',
    };
  }

  public async loadAllDraftsFromDexie(identifier: DraftIdentifierInput): Promise<AllOnboardingDrafts> {
    return registrationDraftStorage.loadAllDraftsFromDexie(identifier);
  }

  public async getStepDraftFromDexie<T>(
    identifier: DraftIdentifierInput,
    step: number
  ): Promise<Partial<T> | null> {
    return registrationDraftStorage.getStepDraftFromDexie<T>(identifier, step);
  }

  public async clearOnboardingDraft(token: string): Promise<void> {
    return registrationDraftStorage.clearOnboardingDraft(token);
  }
}

export const invitationApi = new InvitationApi();
