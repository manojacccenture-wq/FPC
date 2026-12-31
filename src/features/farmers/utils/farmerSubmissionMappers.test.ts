import { describe, expect, it } from 'vitest';
import {
  buildApprovedAmendmentPayload,
  buildFarmerBankAccountPayload,
  buildFarmerDraftPayload,
  buildSurveyValuesWithConsent,
} from './farmerSubmissionMappers';
import { FARMER_BANK_ACCOUNT_TYPE } from '../schemas/farmerBankKyc.schema';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';

const step1 = {
  fullName: '  Ramesh Patel  ',
  fatherOrSpouseName: '  Suresh Patel ',
  mobileNumber: ' 9876543210 ',
  aadhaarNumber: '',
  dateOfBirth: '15-08-1985',
  gender: 'Male',
  socialCategory: 'OBC',
  occupation: 'Farmer',
  consentAccepted: true,
  accounts: [],
} as unknown as FarmerStepOneFormValues;

const survey = {
  serialNo: ' SN-01 ',
  state: ' Odisha ',
  district: ' Jajpur ',
  stateCode: 21,
  districtCode: 356,
  unitName: ' Unit A ',
  blockName: ' Block B ',
  gramPanchayat: ' GP C ',
  village: ' Belur ',
  pinCode: ' 755001 ',
  farmerType: ' Small ',
  totalLandAcres: '4.5',
  consentAccepted: false,
} as unknown as SurveyFormValues;

describe('farmerSubmissionMappers', () => {
  it('maps draft payload with trimmed strings, null blank aadhaar for linked person, and numeric acres', () => {
    const payload = buildFarmerDraftPayload({
      step1,
      survey,
      personId: 'person-1',
      primaryBankAccountId: 'bank-1',
      identityDecision: null,
    });

    expect(payload.fullName).toBe('Ramesh Patel');
    expect(payload.aadhaarNumber).toBeNull();
    expect(payload.village).toBe('Belur');
    expect(payload.totalLandAcres).toBe(4.5);
    expect(payload.consentAccepted).toBe(true);
    expect(payload.primaryBankAccountId).toBe('bank-1');
  });

  it('maps approved amendment payload with trimmed reason', () => {
    const payload = buildApprovedAmendmentPayload({
      amendmentReason: '  Corrected village name  ',
      step1,
      survey,
      primaryBankAccountId: 'bank-1',
    });

    expect(payload.amendmentReason).toBe('Corrected village name');
    expect(payload.fullName).toBe('Ramesh Patel');
    expect(payload.totalLandAcres).toBe(4.5);
  });

  it('normalizes bank account payload IFSC to uppercase and sets farmer account type', () => {
    const payload = buildFarmerBankAccountPayload(
      'person-1',
      {
        accountHolderName: '  Ramesh Patel ',
        accountNumber: ' 1234567890 ',
        ifscCode: ' sbin0000123 ',
        bankName: ' SBI ',
        branchName: '  ',
      },
      true
    );

    expect(payload).toEqual({
      personId: 'person-1',
      accountHolderName: 'Ramesh Patel',
      accountNumber: '1234567890',
      ifscCode: 'SBIN0000123',
      bankName: 'SBI',
      branchName: null,
      accountType: FARMER_BANK_ACCOUNT_TYPE,
      isPrimary: true,
    });
  });

  it('propagates consentAccepted onto survey values', () => {
    const merged = buildSurveyValuesWithConsent(survey, true);
    expect(merged.consentAccepted).toBe(true);
    expect(survey.consentAccepted).toBe(false);
  });
});
