import { describe, it, expect } from 'vitest';
import {
  evaluateFarmerStepStatuses,
  validateCompleteFarmerRegistration,
  validateFarmerStep,
} from './farmerValidationService';
import type { FarmerRegistrationDrafts } from '../types/farmerWizard.types';

describe('farmerValidationService', () => {
  const emptyDrafts: FarmerRegistrationDrafts = {
    step1: null,
    step2: null,
  };

  const validStepOne = {
    fullName: 'Sita Devi',
    mobileNumber: '9123456780',
    gender: 'Female',
    socialCategory: 'OBC',
    dateOfBirth: '10-05-1990',
    aadhaarNumber: '234123412346',
    fatherOrSpouseName: '',
    occupation: '',
    accounts: [],
    consentAccepted: true,
  };

  const validStepTwo = {
    state: 'Odisha',
    district: 'Jajpur',
    village: 'Danagadi',
    farmerType: 'Small',
    totalLandAcres: '2.5',
    consentAccepted: true,
    crops: [],
    livestocks: [],
    alliedActivities: [],
    licenses: [],
    farmEquipments: [],
    extensions: [],
    serialNo: 'SN-001',
    unitName: 'Unit A',
    blockName: 'Danagadi',
    gramPanchayat: 'Danagadi GP',
    pinCode: '755026',
    latitude: '',
    longitude: '',
    surveyDate: '2026-05-10',
    hasPlantation: false,
    hasAquaculture: false,
    landIrrigation: {
      ownLandAcres: '2.5',
      leasedInAcres: '0',
      leasedOutAcres: '0',
      irrigatedAcres: '1.5',
      rainfedAcres: '1.0',
      primaryIrrigationSource: 'Canal',
      secondaryIrrigationSource: 'Borewell',
      soilType: 'Loamy',
      remarks: '',
    },
    plantation: {
      plantationAcres: '0',
      primarySpecies: '',
      treesCount: '0',
      isDripIrrigated: false,
      remarks: '',
    },
    aquaculturePond: {
      pondCount: '0',
      waterSurfaceAcres: '0',
      fishSpecies: '',
      ownershipType: '',
      annualYieldKg: '0',
      remarks: '',
    },
  };

  it('marks all three steps incomplete when drafts are empty', () => {
    const summary = evaluateFarmerStepStatuses(emptyDrafts);

    expect(summary.stepStatuses[1]).toBe('incomplete');
    expect(summary.stepStatuses[2]).toBe('incomplete');
    expect(summary.stepStatuses[3]).toBe('incomplete');
    expect(summary.completedCount).toBe(0);
    expect(summary.readinessPercent).toBe(0);
    expect(summary.allErrors.length).toBeGreaterThan(0);
  });

  it('validates Step 1 profile fields accurately with selectors', () => {
    const errors = validateFarmerStep(1, {
      ...emptyDrafts,
      step1: {
        fullName: 'A', // too short (< 2)
        mobileNumber: '123', // invalid phone
        aadhaarNumber: '123', // invalid aadhaar
      },
    });

    expect(errors.some((e) => e.field === 'fullName' && e.selector === '#farmer-full-name')).toBe(true);
    expect(errors.some((e) => e.field === 'mobileNumber' && e.selector === '#farmer-mobile-number')).toBe(true);
    expect(errors.some((e) => e.field === 'aadhaarNumber' && e.selector === '#farmer-aadhaar-number')).toBe(true);
  });

  it('bypasses raw Aadhaar validation when farmer is already linked to personId', () => {
    const errors = validateFarmerStep(
      1,
      {
        ...emptyDrafts,
        step1: {
          ...validStepOne,
          aadhaarNumber: '', // empty because person is already linked
        },
      },
      { personId: '018f-person-id', primaryBankAccountId: '018f-bank-account-id' }
    );

    expect(errors.some((e) => e.field === 'aadhaarNumber')).toBe(false);
    expect(errors).toHaveLength(0);
  });

  it('requires at least one bank account in Step 1 but never the consent', () => {
    const withoutConsent = validateFarmerStep(1, {
      ...emptyDrafts,
      step1: { ...validStepOne, consentAccepted: false },
    });

    // Consent is captured once, on the final Review & Submit screen, so Step 1 must
    // never ask for it or send the operator back for it.
    expect(withoutConsent.some((e) => e.field === 'consentAccepted')).toBe(false);
    expect(
      withoutConsent.some((e) => e.field === 'accounts' && e.selector === '#farmer-bank-accounts')
    ).toBe(true);

    const withSavedAccount = validateFarmerStep(
      1,
      { ...emptyDrafts, step1: validStepOne },
      { primaryBankAccountId: '018f-bank-account-id' }
    );
    expect(withSavedAccount).toHaveLength(0);

    const withNewRow = validateFarmerStep(
      1,
      {
        ...emptyDrafts,
        step1: {
          ...validStepOne,
          accounts: [
            {
              accountHolderName: 'Sita Devi',
              accountNumber: '123456789012',
              ifscCode: 'SBIN0002054',
              bankName: 'State Bank of India',
              branchName: 'Danagadi',
              accountType: 'Current',
            },
          ],
        },
      }
    );
    expect(withNewRow).toHaveLength(0);
  });

  it('reports invalid bank rows against the bank section', () => {
    const errors = validateFarmerStep(1, {
      ...emptyDrafts,
      step1: {
        ...validStepOne,
        accounts: [
          {
            accountHolderName: '',
            accountNumber: '12',
            ifscCode: 'BAD',
            bankName: '',
            branchName: '',
            accountType: 'Current',
          },
        ],
      },
    });

    expect(errors.some((e) => e.field.startsWith('accounts') && e.selector === '#farmer-bank-accounts')).toBe(true);
  });

  it('validates the survey information in Step 2 without requiring consent', () => {
    const withoutConsent = validateFarmerStep(2, {
      ...emptyDrafts,
      step2: { ...validStepTwo, consentAccepted: false },
    });

    expect(withoutConsent).toHaveLength(0);
    expect(withoutConsent.some((e) => e.subSectionId === 'sec-9')).toBe(false);
  });

  it('requires the farmer declaration on Step 3 only', () => {
    const errors = validateFarmerStep(3, {
      ...emptyDrafts,
      step1: { ...validStepOne, consentAccepted: false },
      step2: validStepTwo,
    });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      step: 3,
      field: 'consentAccepted',
      selector: '#farmer-consent',
    });

    const accepted = validateFarmerStep(3, {
      ...emptyDrafts,
      step1: validStepOne,
      step2: validStepTwo,
    });
    expect(accepted).toHaveLength(0);
  });

  it('computes 100% readiness when steps 1-2 pass validation', () => {
    const validDrafts: FarmerRegistrationDrafts = {
      step1: validStepOne,
      step2: validStepTwo,
    };

    const summary = evaluateFarmerStepStatuses(validDrafts, {
      primaryBankAccountId: 'acc-123',
    });

    expect(summary.stepStatuses[1]).toBe('completed');
    expect(summary.stepStatuses[2]).toBe('completed');
    expect(summary.stepStatuses[3]).toBe('completed');
    expect(summary.completedCount).toBe(2);
    expect(summary.readinessPercent).toBe(100);
    expect(summary.allErrors).toHaveLength(0);

    const allErrors = validateCompleteFarmerRegistration(validDrafts, {
      primaryBankAccountId: 'acc-123',
    });
    expect(allErrors).toHaveLength(0);
    expect(allErrors.some((e) => e.step === 3)).toBe(false);
  });

  it('blocks a complete registration only for the missing declaration', () => {
    const errors = validateCompleteFarmerRegistration(
      {
        step1: { ...validStepOne, consentAccepted: false },
        step2: validStepTwo,
      },
      { primaryBankAccountId: 'acc-123' }
    );

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ step: 3, field: 'consentAccepted' });
  });
});
