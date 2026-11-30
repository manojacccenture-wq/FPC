import { describe, it, expect } from 'vitest';
import {
  createShareholderStep1Schema,
  createShareholderStep2Schema,
  createShareholderStep4Schema,
  shareholderDateOfBirthSchema,
} from './schemas/shareholder.schema';
import {
  validateShareholderForm,
} from './services/shareholderValidationService';
import type { ShareholderFormValues } from './types/shareholderWizard.types';

describe('Shareholder Validation & Schemas', () => {
  describe('Minor Shareholder Support (No Blanket >= 18 Enforcement)', () => {
    it('allows a minor date of birth (e.g. 15 years old) as shareholder', () => {
      const minorDob = '15-05-2012';
      const schema = shareholderDateOfBirthSchema(true);
      const result = schema.safeParse(minorDob);
      expect(result.success).toBe(true);
    });

    it('allows a 10-year-old minor as shareholder', () => {
      const minorDob = '01-01-2016';
      const schema = shareholderDateOfBirthSchema(true);
      const result = schema.safeParse(minorDob);
      expect(result.success).toBe(true);
    });

    it('rejects a future date of birth', () => {
      const futureDob = '01-01-2099';
      const schema = shareholderDateOfBirthSchema(true);
      const result = schema.safeParse(futureDob);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Date of birth cannot be in the future');
      }
    });
  });

  describe('Draft vs. Final Submission Rules', () => {
    it('allows optional demographic, address and bank fields in draft mode', () => {
      const draftData = {
        fullName: 'Ram Das',
        socialCategory: '',
        mobileNumber: '',
        dateOfBirth: '',
        gender: '',
        nominees: [
          {
            fullName: '',
            relationship: '',
            isPrimary: true,
          },
        ],
      };

      const step1Result = createShareholderStep1Schema(false, false).safeParse(draftData);
      expect(step1Result.success).toBe(true);

      const step2Draft = {
        state: '',
        district: '',
        village: '',
        pinCode: '',
      };
      const step2Result = createShareholderStep2Schema(false).safeParse(step2Draft);
      expect(step2Result.success).toBe(true);
    });

    it('strictly requires mandatory fields on final submission', () => {
      const incompleteSubmitData = {
        fullName: 'Ram Das',
        socialCategory: '',
        mobileNumber: '',
        dateOfBirth: '',
        gender: '',
        nominees: [],
      };

      const step1Result = createShareholderStep1Schema(true, false).safeParse(incompleteSubmitData);
      expect(step1Result.success).toBe(false);

      const step2Submit = {
        state: '',
        district: '',
        village: '',
        pinCode: '',
      };
      const step2Result = createShareholderStep2Schema(true).safeParse(step2Submit);
      expect(step2Result.success).toBe(false);
    });
  });

  describe('Primary Nominee Designation Rules', () => {
    it('validates successfully when exactly one nominee is marked as Primary', () => {
      const validNomineesData = {
        fullName: 'Ram Das',
        socialCategory: 'OBC',
        mobileNumber: '9876543210',
        dateOfBirth: '12-05-1990',
        gender: 'Male',
        aadhaarNumber: '2341 2341 2346',
        nominees: [
          {
            fullName: 'Sita Das',
            relationship: 'Spouse',
            isPrimary: true,
          },
          {
            fullName: 'Laxman Das',
            relationship: 'Son',
            isPrimary: false,
          },
        ],
      };

      const result = createShareholderStep1Schema(true, false).safeParse(validNomineesData);
      expect(result.success).toBe(true);
    });

    it('fails validation when multiple nominees are marked as Primary', () => {
      const multiplePrimaryData = {
        fullName: 'Ram Das',
        socialCategory: 'OBC',
        mobileNumber: '9876543210',
        dateOfBirth: '12-05-1990',
        gender: 'Male',
        nominees: [
          {
            fullName: 'Sita Das',
            relationship: 'Spouse',
            isPrimary: true,
          },
          {
            fullName: 'Laxman Das',
            relationship: 'Son',
            isPrimary: true,
          },
        ],
      };

      const result = createShareholderStep1Schema(true, true).safeParse(multiplePrimaryData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes('Exactly one nominee must be designated as Primary'))).toBe(true);
      }
    });

    it('fails validation when no nominee is marked as Primary on submit', () => {
      const zeroPrimaryData = {
        fullName: 'Ram Das',
        socialCategory: 'OBC',
        mobileNumber: '9876543210',
        dateOfBirth: '12-05-1990',
        gender: 'Male',
        nominees: [
          {
            fullName: 'Sita Das',
            relationship: 'Spouse',
            isPrimary: false,
          },
        ],
      };

      const result = createShareholderStep1Schema(true, true).safeParse(zeroPrimaryData);
      expect(result.success).toBe(false);
    });
  });

  describe('Step 4 Share Capital & Payment Rules', () => {
    it('accepts valid shares (1 to 500) and payment details', () => {
      const validCapital = {
        sharesCount: 50,
        faceValuePerShare: 100,
        paymentMode: 'UPI' as const,
        upiTransactionRef: 'UPI1234567890',
        consentAccepted: true,
      };

      const result = createShareholderStep4Schema(true).safeParse(validCapital);
      expect(result.success).toBe(true);
    });

    it('rejects shares count greater than 500', () => {
      const invalidCapital = {
        sharesCount: 501,
        faceValuePerShare: 100,
        paymentMode: 'CASH' as const,
        consentAccepted: true,
      };

      const result = createShareholderStep4Schema(true).safeParse(invalidCapital);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Maximum 500 shares allowed');
      }
    });

    it('requires UPI transaction reference when payment mode is UPI', () => {
      const missingUtr = {
        sharesCount: 10,
        faceValuePerShare: 100,
        paymentMode: 'UPI' as const,
        upiTransactionRef: '',
        consentAccepted: true,
      };

      const result = createShareholderStep4Schema(true).safeParse(missingUtr);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('UPI transaction reference (UTR) is required for UPI mode');
      }
    });

    it('does not require UPI transaction reference when payment mode is CASH', () => {
      const cashMode = {
        sharesCount: 10,
        faceValuePerShare: 100,
        paymentMode: 'CASH' as const,
        upiTransactionRef: '',
        consentAccepted: true,
      };

      const result = createShareholderStep4Schema(true).safeParse(cashMode);
      expect(result.success).toBe(true);
    });
  });

  describe('Validation Service & Step Navigation Mapping', () => {
    it('identifies and maps errors to their specific step number', () => {
      const invalidForm: ShareholderFormValues = {
        farmerMemberCode: '',
        isFarmerLinked: false,
        farmerId: null,
        personId: null,
        fullName: '', // Step 1 error
        socialCategory: '', // Step 1 error
        mobileNumber: '', // Step 1 error
        dateOfBirth: '', // Step 1 error
        gender: '', // Step 1 error
        nominees: [], // Step 1 error
        state: '', // Step 2 error
        district: '', // Step 2 error
        village: '', // Step 2 error
        pinCode: '', // Step 2 error
        selectedBankAccountId: null,
        bankName: '', // Step 3 error
        accountNumber: '',
        ifscCode: '',
        sharesCount: 0, // Step 4 error
        faceValuePerShare: 100,
        paymentMode: 'UPI',
        consentAccepted: false, // Step 4 error
      };

      const errors = validateShareholderForm(invalidForm, true);
      expect(errors.length).toBeGreaterThan(0);

      const step1Errors = errors.filter((e) => e.step === 1);
      const step2Errors = errors.filter((e) => e.step === 2);
      const step3Errors = errors.filter((e) => e.step === 3);
      const step4Errors = errors.filter((e) => e.step === 4);

      expect(step1Errors.length).toBeGreaterThan(0);
      expect(step2Errors.length).toBeGreaterThan(0);
      expect(step3Errors.length).toBeGreaterThan(0);
      expect(step4Errors.length).toBeGreaterThan(0);

      expect(errors[0].step).toBe(1);
    });
  });
});
