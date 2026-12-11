import { describe, expect, it } from 'vitest';
import type { FarmerSurveyDetailDto } from '../api/farmerSurveysApi';
import { surveyFormSchema, surveySubmitSchema } from '../schemas/surveyForm.schema';
import { toSurveyDraftPayload, toSurveyFormValues, findExtension } from './surveyFormMapper';

/**
 * A DTO in which every field differs from its default, including the fields the nine
 * interactive sections never display. The round-trip test is the guard for the
 * "no data loss on DTO → form → DTO" requirement.
 */
const fullSurveyDto: FarmerSurveyDetailDto = {
  id: '0191f000-0000-7000-8000-000000000001',
  fpcId: '0191f000-0000-7000-8000-0000000000f1',
  farmerId: '0191f000-0000-7000-8000-0000000000f2',
  farmerMemberCode: 'FRM-00000001',
  farmerFullName: 'Ramesh Kumar',
  maskedAadhaar: 'XXXX XXXX 1234',
  surveyKind: 'INITIAL_BASELINE',
  surveyYear: 2026,
  versionNumber: 1,
  isLatestApproved: false,
  sourceSurveyId: null,
  serialNo: 'SR-77',
  state: 'Odisha',
  district: 'Khordha',
  unitName: 'Unit 2',
  blockName: 'Block East',
  gramPanchayat: 'GP-One',
  village: 'Village Nine',
  pinCode: '755019',
  farmerType: 'Small Farmer',
  latitude: 20.296058,
  longitude: 85.824539,
  totalLandAcres: 4.75,
  surveyDate: '2026-04-01',
  consentAccepted: true,
  consentCapturedAtUtc: '2026-04-01T10:00:00Z',
  status: 'Draft',
  isLocked: false,
  submittedAtUtc: null,
  approvedAtUtc: null,
  approvedByUserId: null,
  rejectionRemarks: null,
  landIrrigation: {
    ownLandAcres: 3.25,
    leasedInAcres: 1,
    leasedOutAcres: 0.5,
    irrigatedAcres: 2.5,
    rainfedAcres: 2.25,
    primaryIrrigationSource: 'Canal',
    secondaryIrrigationSource: 'Borewell',
    soilType: 'Loamy',
    remarks: 'Slight slope on the north side',
  },
  crops: [
    {
      season: 'Rabi',
      cropName: 'Paddy',
      variety: 'Swarna',
      areaAcres: 2.5,
      estimatedYieldQuintals: 60,
      marketableSurplusQuintals: 42.5,
      remarks: 'Second crop after fallow',
    },
  ],
  livestocks: [
    {
      animalType: 'Cow',
      breed: 'Gir',
      count: 3,
      shedType: 'Pucca',
      purpose: 'Dairy',
      isVaccinated: true,
      annualIncomeInr: 45000,
    },
  ],
  plantation: {
    plantationAcres: 1.5,
    primarySpecies: 'Mango',
    treesCount: 40,
    isDripIrrigated: true,
    remarks: 'Two year old orchard',
  },
  aquaculturePond: {
    pondCount: 2,
    waterSurfaceAcres: 0.8,
    fishSpecies: 'Rohu',
    ownershipType: 'Leased',
    annualYieldKg: 900,
    remarks: 'Seasonal pond',
  },
  alliedActivities: [
    {
      activityName: 'Apiculture',
      involvementLevel: 'Seasonal',
      annualIncomeInr: 12000,
      remarks: 'Four boxes',
    },
  ],
  licenses: [
    {
      licenseType: 'FSSAI',
      licenseNumber: '12026021000123',
      issuingAuthority: 'FSSAI Odisha',
      issueDate: '2024-05-01',
      expiryDate: '2029-04-30',
      remarks: 'Renewal due 2029',
    },
  ],
  farmEquipments: [
    {
      equipmentName: 'Power Tiller',
      ownershipType: 'Owned',
      quantity: 1,
      purchaseYear: 2021,
      remarks: 'Shared with brother',
    },
  ],
  extensions: [
    {
      extensionType: 'AGROFORESTRY_NTFP',
      payloadJson: '{"agroforestryTreeSpecies":"Teak, Bamboo","ntfpCollectionActivities":"Wild Honey"}',
      notes: 'Agroforestry & Forest Produce NTFP',
    },
    {
      extensionType: 'DAIRY_MILK',
      payloadJson: '{"dairyDetails":"4 Gir cows","estimatedOutputsLitrePerDay":"30 LPD"}',
      notes: 'Dairy & Milk Production',
    },
    { extensionType: 'SOIL_HEALTH', payloadJson: '{"ph":6.4,"organicCarbon":"medium"}', notes: 'Imported card' },
  ],
};

describe('survey form mapper — DTO round trip', () => {
  it('preserves every field, including those the interactive sections never display', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    const payload = toSurveyDraftPayload(values);

    expect(payload).toEqual({
      serialNo: 'SR-77',
      state: 'Odisha',
      district: 'Khordha',
      stateCode: null,
      districtCode: null,
      unitName: 'Unit 2',
      blockName: 'Block East',
      gramPanchayat: 'GP-One',
      village: 'Village Nine',
      pinCode: '755019',
      farmerType: 'Small Farmer',
      latitude: 20.296058,
      longitude: 85.824539,
      totalLandAcres: 4.75,
      surveyDate: '2026-04-01',
      consentAccepted: true,
      landIrrigation: fullSurveyDto.landIrrigation,
      crops: fullSurveyDto.crops,
      livestocks: fullSurveyDto.livestocks,
      plantation: fullSurveyDto.plantation,
      aquaculturePond: fullSurveyDto.aquaculturePond,
      alliedActivities: fullSurveyDto.alliedActivities,
      licenses: fullSurveyDto.licenses,
      farmEquipments: fullSurveyDto.farmEquipments,
      produceDetails: [],
      extensions: fullSurveyDto.extensions,
    });
  });

  it('never drops an extension type it does not recognise', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    const payload = toSurveyDraftPayload(values);

    const soilHealth = findExtension(values, 'SOIL_HEALTH');
    expect(soilHealth?.payloadJson).toBe('{"ph":6.4,"organicCarbon":"medium"}');
    expect(payload.extensions?.map((extension) => extension.extensionType)).toEqual([
      'AGROFORESTRY_NTFP',
      'DAIRY_MILK',
      'SOIL_HEALTH',
    ]);
  });

  it('sends complete 0..1 objects and full collections instead of null/empty', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    values.hasPlantation = false;
    values.hasAquaculture = false;

    const payload = toSurveyDraftPayload(values);

    // Explicit "No" is the only case that deletes the row, and it is intentional.
    expect(payload.plantation).toBeNull();
    expect(payload.aquaculturePond).toBeNull();
    // Collections are always replaced wholesale — never partial, never omitted.
    expect(Array.isArray(payload.crops)).toBe(true);
    expect(Array.isArray(payload.licenses)).toBe(true);
    expect(Array.isArray(payload.farmEquipments)).toBe(true);
    expect(payload.landIrrigation?.primaryIrrigationSource).toBe('Canal');
  });

  it('a blank DTO round-trips to an empty but complete form', () => {
    const emptyDto: FarmerSurveyDetailDto = {
      ...fullSurveyDto,
      serialNo: null,
      unitName: null,
      blockName: null,
      gramPanchayat: null,
      pinCode: null,
      farmerType: null,
      latitude: null,
      longitude: null,
      surveyDate: null,
      totalLandAcres: 0,
      landIrrigation: null,
      crops: [],
      livestocks: [],
      plantation: null,
      aquaculturePond: null,
      alliedActivities: [],
      licenses: [],
      farmEquipments: [],
      extensions: [],
    };

    const payload = toSurveyDraftPayload(toSurveyFormValues(emptyDto));

    expect(payload.serialNo).toBeNull();
    expect(payload.latitude).toBeNull();
    expect(payload.surveyDate).toBeNull();
    expect(payload.landIrrigation?.ownLandAcres).toBe(0);
    expect(payload.crops).toEqual([]);
    expect(payload.extensions?.map((extension) => extension.extensionType).sort()).toEqual([
      'AGROFORESTRY_NTFP',
      'DAIRY_MILK',
    ]);
  });

  it('correctly maps deferred extensions to empty string form values without error', () => {
    const deferredDto = {
      ...fullSurveyDto,
      extensions: [
        { extensionType: 'AGROFORESTRY_NTFP', payloadJson: '{"status":"DEFERRED"}', notes: 'Deferred Subsection 08' },
        { extensionType: 'DAIRY_MILK', payloadJson: '{"status":"DEFERRED"}', notes: 'Deferred Subsection 09' },
      ],
    };
    const formVals = toSurveyFormValues(deferredDto);
    expect(formVals.agroforestry.treeSpecies).toBe('');
    expect(formVals.agroforestry.ntfpActivities).toBe('');
    expect(formVals.dairy.dairyDetails).toBe('');
    expect(formVals.dairy.estimatedDailyOutput).toBe('');
  });
});

describe('survey schema — draft leniency vs submit strictness', () => {
  it('accepts a partially filled crop row for draft saving', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    values.crops = [
      { season: 'Kharif', cropName: '', variety: '', areaAcres: '2', estimatedYieldQuintals: '', marketableSurplusQuintals: '', remarks: '' },
    ];

    expect(surveyFormSchema.safeParse(values).success).toBe(true);
    expect(surveySubmitSchema.safeParse(values).success).toBe(false);
  });

  it('blocks submission when the location or consent is missing', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    values.village = '';
    values.consentAccepted = false;

    const result = surveySubmitSchema.safeParse(values);

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join('.'));
      expect(paths).toContain('village');
      expect(paths).toContain('consentAccepted');
    }
  });

  it('rejects negative land area and an invalid PIN code', () => {
    const values = toSurveyFormValues(fullSurveyDto);
    values.landIrrigation.ownLandAcres = '-1';
    values.pinCode = '01234';

    const result = surveyFormSchema.safeParse(values);

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join('.'));
      expect(paths).toContain('landIrrigation.ownLandAcres');
      expect(paths).toContain('pinCode');
    }
  });
});
