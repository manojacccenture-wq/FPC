import { describe, expect, it } from 'vitest';
import type { RegistrationStepDrafts } from '../utils/fpcFormMapper';
import {
  evaluateStepStatuses,
  mapServerErrorsToStepErrors,
  validateCompleteRegistration,
  validateStep,
} from './registrationValidationService';
import { resolveStepFieldSelector } from './validation/stepSelectorMapper';

const emptyDrafts: RegistrationStepDrafts = {
  step1: null,
  step2: null,
  step3: null,
  step4: null,
  step5: null,
  step6: null,
  step7: null,
};

function createValidDrafts(): RegistrationStepDrafts {
  const futureYear = new Date().getFullYear() + 2;
  const futureIso = `${futureYear}-12-31`;

  return {
    step1: {
      legalName: 'Kalinganagar Farmer Producer Company Ltd.',
      cin: 'U01100OD2025PTC000123',
      registrationNumber: 'FPC-ODI-001',
      rocOffice: 'ROC Cuttack',
      dateOfIncorporation: '2025-04-01',
      companyCategory: 'Producer Company under Section 378A of CA 2013',
      farmers: '250',
      employees: '12',
      contactEmail: 'admin@kalinganagarfpc.in',
      contactMobile: '9876543210',
      website: '',
    },
    step2: {
      companyPan: 'AABCK6958C',
      companyTan: 'BBSK01233D',
      gstin: '21AABCK6958C1Z5',
      fssaiLicense: '12026021000123',
      seedLicense: 'SEED-001',
      fertilizerLicense: 'FERT-001',
      additionalLicenses: [],
    },
    step3: {
      authorizedCapital: '1000000',
      paidUpCapital: '600000',
      faceValuePerShare: '10',
      shareholders: '15',
      totalEquitySharesAllotted: '60000',
      turnoverHistory: [],
      bankAccounts: [
        {
          id: 'bank-1',
          bankName: 'State Bank of India',
          accountNumber: '12345678901',
          ifscCode: 'SBIN0001234',
          branchName: 'Jajpur',
          bankAddress: 'Jajpur Town',
          accountType: 'Current',
        },
      ],
      otherIncomeSources: [],
    },
    step4: {
      directors: [
        {
          id: 'dir-1',
          directorKey: 'dir-key-1',
          fullName: 'Asha Devi',
          din: '12345678',
          designation: 'Managing Director',
          gender: 'Female',
          appointmentDate: '2025-04-01',
          dateOfBirth: '1988-05-15',
          mobileNumber: '9876543210',
          email: 'asha@kalinganagarfpc.in',
          pan: 'ABCDE1234F',
          socialCategory: 'General',
          activeStatus: 'Active',
          aadhaarDocName: 'aadhaar.pdf',
          aadhaarDocumentId: 'doc-aadhaar-1',
          panDocName: 'pan.pdf',
          panDocumentId: 'doc-pan-1',
          voterIdDocName: 'voter.pdf',
          voterIdDocumentId: 'doc-voter-1',
        },
      ],
    },
    step5: {
      incorporationCertName: 'coi.pdf',
      panCertName: 'pan-card.pdf',
      fssaiLicenseName: 'fssai.pdf',
      fssaiExpiryDate: futureIso,
      documentIds: {
        incorporationCertName: 'doc-coi-1',
        panCertName: 'doc-pan-1',
        fssaiLicenseName: 'doc-fssai-1',
      },
    },
    step6: {
      streetAddress: 'Plot 12, Industrial Estate',
      state: 'Odisha',
      district: 'Jajpur',
      stateCode: 21,
      districtCode: 363,
      villageCode: 400001,
      block: 'Danagadi',
      gramPanchayat: 'Kalinga',
      village: 'Manpur',
      pinCode: '755026',
      officeMobile: '9876543210',
      officialEmail: 'office@kalinganagarfpc.in',
      latitude: '20.85',
      longitude: '86.33',
      coordinateSource: 'gps',
      coordinatesConfirmed: true,
    },
    step7: {
      sectorIds: ['11111111-1111-4111-8111-111111111111'],
      primaryActivityIds: ['22222222-2222-4222-8222-222222222222'],
      otherActivityIds: [],
      commodityIds: ['33333333-3333-4333-8333-333333333333'],
      focusedCommodityIds: ['33333333-3333-4333-8333-333333333333'],
      commencementDate: '2025-05-01',
      targetFarmers: '300',
      villagesCovered: '12',
      activityScope: 'Procurement and input supply',
    },
  };
}

describe('registrationValidationService', () => {
  it('validates a complete 7-step dossier with 100% readiness and step 8 completed', () => {
    const drafts = createValidDrafts();
    const summary = evaluateStepStatuses(drafts);

    expect(summary.completedCount).toBe(7);
    expect(summary.readinessPercent).toBe(100);
    expect(summary.allErrors).toEqual([]);
    expect(summary.stepStatuses[8]).toBe('completed');
    expect(validateCompleteRegistration(drafts)).toEqual([]);
  });

  it('carries legacy step 3 headcounts into step 1 validation when step 1 headcounts are blank', () => {
    const drafts = createValidDrafts();
    drafts.step1 = { ...drafts.step1!, farmers: '', employees: '' };
    drafts.step3 = {
      ...drafts.step3!,
      farmers: '180',
      employees: '9',
    } as typeof drafts.step3;

    expect(validateStep(1, drafts)).toEqual([]);
  });

  it('enforces Step 4 director identity parity across pendingFiles, saved IDs, and storedDocuments aliases', () => {
    const drafts = createValidDrafts();
    const director = {
      ...drafts.step4!.directors![0],
      aadhaarDocumentId: '',
      panDocumentId: '',
      voterIdDocumentId: '',
    };
    const brokenDrafts: RegistrationStepDrafts = {
      ...drafts,
      step4: {
        directors: [
          director,
          { ...director, id: 'dir-2', directorKey: 'dir-key-1', fullName: 'Duplicate Key' },
          { ...director, id: '', directorKey: '', fullName: 'No Key', dateOfBirth: '' },
        ],
      },
    };

    const errors = validateStep(4, brokenDrafts, {
      pendingFiles: {
        step4: {
          'dir-key-1:aadhaarDocName': {
            directorKey: 'dir-key-1',
            field: 'aadhaarDocName',
            documentType: 'DirectorAadhaarCard',
            file: new File(['a'], 'aadhaar.pdf', { type: 'application/pdf' }),
          },
        },
      },
      storedDocuments: [
        {
          id: 'stored-pan',
          documentType: 'DirectorPanCard',
          fileName: 'stored-pan.pdf',
          directorKey: 'DIR-KEY-1',
        },
      ],
    });

    const messages = errors.map((e) => e.message);
    expect(messages.some((m) => m.includes('duplicate director identifier'))).toBe(true);
    expect(messages.some((m) => m.includes('stable director identifier is missing'))).toBe(true);
    // Aadhaar satisfied via pendingFiles, PAN via storedDocuments, Voter ID still missing
    expect(messages.some((m) => m.includes('Aadhaar Card upload is required'))).toBe(false);
    expect(messages.some((m) => m.includes('PAN Card upload is required'))).toBe(false);
    expect(messages.some((m) => m.includes('Voter ID upload is required'))).toBe(true);
  });

  it('enforces Step 5 mandatory document aliases and expired-license renewal vs staged replacement', () => {
    const drafts = createValidDrafts();
    const expiredYear = new Date().getFullYear() - 1;
    drafts.step5 = {
      incorporationCertName: '',
      panCertName: '',
      fssaiLicenseName: '',
      fssaiExpiryDate: '',
      documentIds: {},
    };

    // COI and PAN satisfied via stored document aliases (`IncorporationCertificate`, `CompanyPan`)
    // Expired stored FSSAI without pending replacement triggers renewal error
    const errorsWithoutRenewal = validateStep(5, drafts, {
      storedDocuments: [
        { id: 'doc-1', documentType: 'IncorporationCertificate', fileName: 'coi.pdf' },
        { id: 'doc-2', documentType: 'CompanyPan', fileName: 'pan.pdf' },
        {
          id: 'doc-3',
          documentType: 'FssaiLicense',
          fileName: 'old-fssai.pdf',
          expiryDate: `${expiredYear}-01-01`,
        },
      ],
    });

    expect(errorsWithoutRenewal.map((e) => e.field)).toEqual(['fssaiLicenseName']);
    expect(errorsWithoutRenewal[0].message).toContain('expired on');

    // Staging a renewed FSSAI file + future expiry clears the renewal error
    const futureYear = new Date().getFullYear() + 1;
    const clearedErrors = validateStep(
      5,
      {
        ...drafts,
        step5: {
          ...drafts.step5,
          fssaiExpiryDate: `${futureYear}-06-30`,
        },
      },
      {
        pendingFiles: {
          step5: {
            fssaiLicenseName: new File(['pdf'], 'new-fssai.pdf', { type: 'application/pdf' }),
          },
        },
        storedDocuments: [
          { id: 'doc-1', documentType: 'IncorporationCertificate', fileName: 'coi.pdf' },
          { id: 'doc-2', documentType: 'CompanyPan', fileName: 'pan.pdf' },
          {
            id: 'doc-3',
            documentType: 'FssaiLicense',
            fileName: 'old-fssai.pdf',
            expiryDate: `${expiredYear}-01-01`,
          },
        ],
      }
    );

    expect(clearedErrors).toEqual([]);
  });

  it('resolves dynamic DOM selectors across nested arrays and maps structured & legacy server errors', () => {
    const drafts = createValidDrafts();
    expect(resolveStepFieldSelector(2, ['additionalLicenses', 1, 'licenseNumber'])).toBe(
      '#license-number-1'
    );
    expect(resolveStepFieldSelector(3, ['bankAccounts', 0, 'ifscCode'])).toBe('#bank-ifsc-0');
    expect(resolveStepFieldSelector(3, ['turnoverHistory', 2, 'financialYear'])).toBe(
      '#fpc-turnover-fy-2'
    );
    expect(
      resolveStepFieldSelector(4, ['directors', 0, 'panDocName'], drafts.step4?.directors)
    ).toBe('#director-dir-key-1-panDocName');
    expect(resolveStepFieldSelector(5, ['remarks', 'coi'])).toBe('#remark-coi');

    const mapped = mapServerErrorsToStepErrors(
      {
        status: 400,
        data: {
          status: 400,
          errors: {
            RegisteredOfficeLocation: ['Coordinates invalid.'],
            'step3.bankAccounts.0.ifscCode': ['Bad IFSC'],
            'step1.cin': ['Duplicate CIN'],
            GstIn: ['Invalid GSTIN'],
          },
        },
      },
      drafts
    );

    expect(mapped.map((e) => [e.step, e.selector])).toEqual([
      [1, '#fpc-cin'],
      [2, '#fpc-gstin'],
      [3, '#bank-ifsc-0'],
      [6, '#fpc-latitude'],
    ]);

    const conflictCin = mapServerErrorsToStepErrors(
      { status: 409, data: { status: 409, detail: 'CIN is already registered to another FPC.' } },
      emptyDrafts
    );
    expect(conflictCin[0]).toMatchObject({ step: 1, field: 'cin', selector: '#fpc-cin' });
  });
});
