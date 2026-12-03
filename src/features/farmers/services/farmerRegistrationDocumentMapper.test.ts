import { describe, it, expect } from 'vitest';
import {
  buildFarmerRegistrationDocument,
  maskDocumentAccountNumber,
  type FarmerDocumentAccountInput,
  type FarmerDocumentIdentityInput,
} from './farmerRegistrationDocumentMapper';
import { createEmptySurveyFormValues } from '../../farmer-surveys/services/surveyFormMapper';
import { SURVEY_EXTENSION_TYPES } from '../../farmer-surveys/constants/surveySections';
import type {
  FarmerDocumentFieldsSection,
  FarmerDocumentLetterhead,
  FarmerDocumentTableSection,
} from '../types/farmerRegistrationDocument.types';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';

const letterhead: FarmerDocumentLetterhead = {
  fpcName: 'Kalinganagar Farmer Producer Company Ltd.',
  addressLines: ['Plot 4, Industrial Estate', 'Jajpur, Odisha'],
  contactLine: '9876500000 · office@kalinganagarfpc.in',
  logoUrl: null,
  initials: 'KFPC',
};

const baseIdentity: FarmerDocumentIdentityInput = {
  memberCode: 'FPC-0042',
  fullName: 'Sita Devi',
  fatherOrSpouseName: 'Ramesh Devi',
  gender: 'Female',
  dateOfBirth: '1990-05-10',
  socialCategory: 'OBC',
  mobileNumber: '9123456780',
  maskedAadhaar: 'XXXX XXXX 2346',
  farmerType: 'Small Farmer',
  village: 'Baghuapal',
  statusLabel: 'Draft — not submitted',
  consentAccepted: true,
  consentCapturedAtUtc: '2026-11-29T10:15:00Z',
};

const baseSurvey = (): SurveyFormValues =>
  createEmptySurveyFormValues({
    state: 'Odisha',
    district: 'Jajpur',
    village: 'Baghuapal',
    pinCode: '755001',
    totalLandAcres: '2.5',
  });

interface BuildOverrides {
  identity?: Partial<FarmerDocumentIdentityInput>;
  survey?: SurveyFormValues;
  accounts?: FarmerDocumentAccountInput[];
  primaryBankAccountId?: string | null;
}

const build = ({ identity, survey, accounts, primaryBankAccountId }: BuildOverrides = {}) =>
  buildFarmerRegistrationDocument({
    letterhead,
    identity: { ...baseIdentity, ...identity },
    survey: survey ?? baseSurvey(),
    accounts,
    primaryBankAccountId,
  });

const fieldsSection = (model: ReturnType<typeof build>, number: number) =>
  model.sections.find(
    (section): section is FarmerDocumentFieldsSection =>
      section.kind === 'fields' && section.number === number,
  )!;

const tableSection = (model: ReturnType<typeof build>, number: number) =>
  model.sections.find(
    (section): section is FarmerDocumentTableSection =>
      section.kind === 'table' && section.number === number,
  )!;

describe('farmerRegistrationDocumentMapper', () => {
  it('prints the values it is given instead of fixed sample text', () => {
    const model = build();
    const personal = fieldsSection(model, 1);

    expect(personal.rows[0][0].value).toBe('FPC-0042');
    expect(personal.rows[0][1].value).toBe('Sita Devi');
    expect(personal.rows[0][2].value).toBe('Ramesh Devi');
    expect(personal.rows[1][1].value).toBe('10/05/1990');
    expect(personal.rows[2][1].value).toBe('XXXX XXXX 2346');
    expect(model.closing.verificationStatus).toBe('Draft — not submitted');
    expect(model.closing.assignedFpc).toBe(letterhead.fpcName);

    const otherFarmer = build({ identity: { fullName: 'Mohan Sahu', statusLabel: 'Approved' } });
    const otherPersonal = fieldsSection(otherFarmer, 1);
    expect(otherPersonal.rows[0][1].value).toBe('Mohan Sahu');
    expect(otherFarmer.closing.verificationStatus).toBe('Approved');
  });

  it('composes the full address and derives the ownership type from the survey', () => {
    const survey = baseSurvey();
    survey.landIrrigation.ownLandAcres = '2';
    survey.landIrrigation.primaryIrrigationSource = 'Canal';

    const model = build({ survey });
    const address = fieldsSection(model, 2);
    const land = fieldsSection(model, 3);

    expect(address.rows[2][1].value).toBe('Baghuapal, Jajpur, Odisha, 755001');
    expect(land.rows[1][0].value).toBe('Canal');
    expect(land.rows[1][2].value).toBe('Owned');
  });

  it('numbers crop and livestock rows and keeps two blank rows when none are entered', () => {
    expect(tableSection(build(), 4).rows).toEqual([
      ['1', '', '', '', ''],
      ['2', '', '', '', ''],
    ]);

    const survey = baseSurvey();
    survey.crops[0] = {
      ...survey.crops[0],
      cropName: 'Paddy',
      season: 'Kharif',
      areaAcres: '1.5',
      estimatedYieldQuintals: '18',
    };
    survey.livestocks[0] = {
      ...survey.livestocks[0],
      animalType: 'Cow',
      count: '2',
      purpose: 'Dairy',
    };

    const model = build({ survey });
    expect(tableSection(model, 4).rows).toEqual([['1', 'Paddy', 'Kharif', '1.5', '18']]);
    expect(tableSection(model, 5).rows).toEqual([['1', 'Cow', '2', 'Dairy']]);
  });

  it('masks the account number and prefers the backend-masked value', () => {
    expect(maskDocumentAccountNumber('123456789012')).toBe('XXXX XXXX 9012');

    const unsaved = build({
      accounts: [
        {
          id: null,
          bankName: 'State Bank of India',
          branchName: 'Jajpur',
          accountType: 'Savings',
          accountHolderName: 'Sita Devi',
          accountNumber: '123456789012',
          ifscCode: 'SBIN0001234',
        },
      ],
    });

    expect(JSON.stringify(unsaved)).not.toContain('123456789012');
    const unsavedBank = fieldsSection(unsaved, 7);
    expect(unsavedBank.rows[1][1].value).toBe('XXXX XXXX 9012');
    expect(unsavedBank.rows[2][0].value).toBe('SBIN0001234');

    const persisted = build({
      accounts: [
        {
          id: 'acc-1',
          bankName: 'State Bank of India',
          maskedAccountNumber: 'XXXX XXXX 4321',
          accountNumber: '999988887777',
          ifscCode: 'SBIN0001234',
        },
      ],
      primaryBankAccountId: 'acc-1',
    });

    expect(JSON.stringify(persisted)).not.toContain('999988887777');
    expect(fieldsSection(persisted, 7).rows[1][1].value).toBe('XXXX XXXX 4321');
  });

  it('leaves reserved agroforestry/dairy cells blank until real data exists', () => {
    const blank = fieldsSection(build(), 6);
    expect(blank.rows[3][0].value).toBe('');
    expect(blank.rows[3][1].value).toBe('');
    expect(blank.rows[4][0].value).toBe('');
    expect(blank.rows[4][1].value).toBe('');

    const survey = baseSurvey();
    survey.extensions = survey.extensions.map((extension) => {
      if (extension.extensionType === SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP) {
        return { ...extension, payloadJson: '{"treeSpecies":"Sal","ntfpCollectionActivities":"Sal leaves"}' };
      }
      if (extension.extensionType === SURVEY_EXTENSION_TYPES.DAIRY_MILK) {
        return { ...extension, payloadJson: '{"dairyActivities":"Milk sale","milkProductionLitresPerDay":"12"}' };
      }
      return extension;
    });

    const populated = fieldsSection(build({ survey }), 6);
    expect(populated.rows[3][0].value).toBe('Sal');
    expect(populated.rows[3][1].value).toBe('Sal leaves');
    expect(populated.rows[4][0].value).toBe('Milk sale');
    expect(populated.rows[4][1].value).toBe('12');
  });

  it('reports consent separately with its captured timestamp', () => {
    const model = build();
    expect(model.consentStatus).toBe('Accepted');
    expect(model.consentLine).toContain('Consent: Accepted');
    expect(model.consentLine).toContain('2026');
    expect(model.closing.date).not.toBe('');

    expect(build({ identity: { consentAccepted: false } }).consentStatus).toBe('Not accepted');
  });

  it('carries the optional farmer photograph and defaults it to none', () => {
    const withPhoto = buildFarmerRegistrationDocument({
      letterhead,
      photoUrl: 'blob:farmer-photo-1',
      identity: baseIdentity,
      survey: baseSurvey(),
    });
    expect(withPhoto.photoUrl).toBe('blob:farmer-photo-1');

    // No photograph is a valid state: the document keeps its placeholder.
    expect(build().photoUrl).toBeNull();
  });
});
