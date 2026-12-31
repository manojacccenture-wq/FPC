import { formatDateToISO } from '../../../shared/utils/date';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import type { FarmerIdentityDecision } from '../hooks/useFarmerIdentityResolution';
import { FARMER_BANK_ACCOUNT_TYPE } from '../schemas/farmerBankKyc.schema';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';

export interface BuildFarmerDraftPayloadArgs {
  step1: FarmerStepOneFormValues;
  survey: SurveyFormValues;
  personId: string | null;
  primaryBankAccountId: string | null;
  identityDecision: FarmerIdentityDecision | null;
}

/**
 * Pure mapper converting farmer wizard form state into the draft create/update request payload.
 */
export function buildFarmerDraftPayload({
  step1,
  survey,
  personId,
  primaryBankAccountId,
  identityDecision,
}: BuildFarmerDraftPayloadArgs) {
  return {
    personId,
    serialNo: survey.serialNo.trim() || null,
    fullName: step1.fullName.trim(),
    fatherOrSpouseName: step1.fatherOrSpouseName.trim() || null,
    mobileNumber: step1.mobileNumber.trim(),
    aadhaarNumber:
      personId && !step1.aadhaarNumber.trim() ? null : step1.aadhaarNumber.trim() || null,
    dateOfBirth: formatDateToISO(step1.dateOfBirth) ?? null,
    gender: step1.gender || null,
    socialCategory: step1.socialCategory || null,
    occupation: step1.occupation || null,
    state: survey.state.trim() || null,
    district: survey.district.trim() || null,
    stateCode: survey.stateCode ?? null,
    districtCode: survey.districtCode ?? null,
    unitName: survey.unitName.trim() || null,
    blockName: survey.blockName.trim() || null,
    gramPanchayat: survey.gramPanchayat.trim() || null,
    village: survey.village.trim(),
    pinCode: survey.pinCode.trim() || null,
    typeOfFarmer: survey.farmerType.trim() || null,
    totalLandAcres: Number(survey.totalLandAcres) || 0,
    shareCount: 0,
    primaryBankAccountId,
    consentAccepted: step1.consentAccepted,
    confirmation: identityDecision,
  };
}

/**
 * Pure mapper converting wizard state into an approved-farmer amendment request payload.
 */
export function buildApprovedAmendmentPayload(args: {
  amendmentReason: string;
  step1: FarmerStepOneFormValues;
  survey: SurveyFormValues;
  primaryBankAccountId: string | null;
}) {
  const { amendmentReason, step1, survey, primaryBankAccountId } = args;
  return {
    amendmentReason: amendmentReason.trim(),
    serialNo: survey.serialNo.trim() || null,
    fullName: step1.fullName.trim(),
    fatherOrSpouseName: step1.fatherOrSpouseName.trim() || null,
    mobileNumber: step1.mobileNumber.trim(),
    dateOfBirth: formatDateToISO(step1.dateOfBirth) ?? null,
    gender: step1.gender || null,
    socialCategory: step1.socialCategory || null,
    occupation: step1.occupation || null,
    state: survey.state.trim() || null,
    district: survey.district.trim() || null,
    stateCode: survey.stateCode ?? null,
    districtCode: survey.districtCode ?? null,
    unitName: survey.unitName.trim() || null,
    blockName: survey.blockName.trim() || null,
    gramPanchayat: survey.gramPanchayat.trim() || null,
    village: survey.village.trim(),
    pinCode: survey.pinCode.trim() || null,
    typeOfFarmer: survey.farmerType.trim() || null,
    totalLandAcres: Number(survey.totalLandAcres) || 0,
    shareCount: 0,
    primaryBankAccountId,
  };
}

/**
 * Pure mapper for creating a member bank account from a wizard bank row.
 */
export function buildFarmerBankAccountPayload(
  personId: string,
  row: {
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    branchName: string;
  },
  isPrimary: boolean
) {
  return {
    personId,
    accountHolderName: row.accountHolderName.trim(),
    accountNumber: row.accountNumber.trim(),
    ifscCode: row.ifscCode.trim().toUpperCase(),
    bankName: row.bankName.trim(),
    branchName: row.branchName.trim() || null,
    accountType: FARMER_BANK_ACCOUNT_TYPE,
    isPrimary,
  };
}

/**
 * Ensures both farmer and baseline survey payloads receive the wizard's single consent value.
 */
export function buildSurveyValuesWithConsent(
  survey: SurveyFormValues,
  consentAccepted: boolean
): SurveyFormValues {
  return {
    ...survey,
    consentAccepted,
  };
}
