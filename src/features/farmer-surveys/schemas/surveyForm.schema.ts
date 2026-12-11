import { z } from 'zod';

/**
 * Form shape for the shared Farmer Survey workspace.
 *
 * Deliberately a *superset* of what the interactive nine sections display: every field the
 * backend round-trips is present here (licence dates, equipment purchase year, grid
 * coordinates, survey date, extension payloads, ...) so a DTO → form → DTO trip can never
 * silently drop data.
 *
 * Numeric and date inputs are held as strings because that is what the shared
 * `Input`/`DatePicker` components emit. Conversion happens once, in
 * `toSurveyDraftPayload`, never inside the schema: `useFpcForm` requires
 * `ZodType<T, T>` (input === output), so transforms are not allowed here.
 */

const decimalString = (label: string) =>
  z.string().refine(
    (value) => {
      const trimmed = value.trim();
      if (trimmed === '') return true;
      if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return false;
      return Number(trimmed) >= 0;
    },
    { message: `${label} must be a non-negative number with up to 2 decimals` }
  );

const wholeNumberString = (label: string) =>
  z.string().refine(
    (value) => {
      const trimmed = value.trim();
      if (trimmed === '') return true;
      return /^\d+$/.test(trimmed);
    },
    { message: `${label} must be a whole number` }
  );

const optionalPinCode = z.string().refine(
  (value) => {
    const trimmed = value.trim();
    if (trimmed === '') return true;
    return /^[1-9][0-9]{5}$/.test(trimmed);
  },
  { message: 'PIN code must be 6 digits' }
);

const optionalCoordinate = (label: string, min: number, max: number) =>
  z.string().refine(
    (value) => {
      const trimmed = value.trim();
      if (trimmed === '') return true;
      if (!/^[+-]?\d{1,3}(\.\d{1,6})?$/.test(trimmed)) return false;
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) && parsed >= min && parsed <= max;
    },
    { message: `${label} must be between ${min} and ${max}` }
  );

export const surveyCropRowSchema = z.object({
  season: z.string(),
  cropName: z.string(),
  variety: z.string(),
  areaAcres: decimalString('Area'),
  estimatedYieldQuintals: decimalString('Estimated yield'),
  marketableSurplusQuintals: decimalString('Marketable surplus'),
  remarks: z.string(),
});

export const surveyLivestockRowSchema = z.object({
  animalType: z.string(),
  breed: z.string(),
  count: wholeNumberString('Count'),
  shedType: z.string(),
  purpose: z.string(),
  isVaccinated: z.boolean(),
  annualIncomeInr: decimalString('Annual income'),
});

export const surveyAlliedRowSchema = z.object({
  activityName: z.string(),
  involvementLevel: z.string(),
  annualIncomeInr: decimalString('Annual income'),
  remarks: z.string(),
});

export const surveyLicenseRowSchema = z.object({
  licenseType: z.string(),
  licenseNumber: z.string(),
  issuingAuthority: z.string(),
  issueDate: z.string(),
  expiryDate: z.string(),
  remarks: z.string(),
});

export const surveyEquipmentRowSchema = z.object({
  equipmentName: z.string(),
  ownershipType: z.string(),
  quantity: wholeNumberString('Quantity'),
  purchaseYear: z.string(),
  remarks: z.string(),
});

export const surveyProduceRowSchema = z.object({
  produceCriteria: z.string(),
  produceName: z.string(),
  estimatedQuantity: decimalString('Estimated quantity'),
  quantityUnit: z.enum(['Kg', 'No.', 'Bundle']),
  saleRate: decimalString('Sale rate'),
  marketBuyerName: z.string(),
  treesPlantsCount: wholeNumberString('Trees / plants count'),
});

export const surveyExtensionRowSchema = z.object({
  extensionType: z.string(),
  payloadJson: z.string().refine(
    (value) => {
      if (value.trim() === '') return true;
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Extension payload must be valid JSON' }
  ),
  notes: z.string(),
});

export const surveyLandSectionSchema = z.object({
  ownLandAcres: decimalString('Own land'),
  leasedInAcres: decimalString('Leased-in land'),
  leasedOutAcres: decimalString('Leased-out land'),
  irrigatedAcres: decimalString('Irrigated area'),
  rainfedAcres: decimalString('Rainfed area'),
  primaryIrrigationSource: z.string(),
  secondaryIrrigationSource: z.string(),
  soilType: z.string(),
  remarks: z.string(),
});

export const surveyPlantationSectionSchema = z.object({
  plantationAcres: decimalString('Plantation area'),
  primarySpecies: z.string(),
  treesCount: wholeNumberString('Trees count'),
  isDripIrrigated: z.boolean(),
  remarks: z.string(),
});

export const surveyAquacultureSectionSchema = z.object({
  pondCount: wholeNumberString('Pond count'),
  waterSurfaceAcres: decimalString('Water surface area'),
  fishSpecies: z.string(),
  ownershipType: z.string(),
  annualYieldKg: decimalString('Annual yield'),
  remarks: z.string(),
});

export const surveyAgroforestrySectionSchema = z.object({
  treeSpecies: z.string(),
  ntfpActivities: z.string(),
});

export const surveyDairySectionSchema = z.object({
  dairyDetails: z.string(),
  estimatedDailyOutput: z.string(),
});

export const surveyFormSchema = z.object({
  // Section 01 — Profile & Geography (nine fields)
  serialNo: z.string(),
  state: z.string(),
  district: z.string(),
  stateCode: z.number().int().nullable(),
  districtCode: z.number().int().nullable(),
  unitName: z.string(),
  blockName: z.string(),
  gramPanchayat: z.string(),
  village: z.string(),
  pinCode: optionalPinCode,
  farmerType: z.string(),

  // Preserved but not edited by the interactive sections.
  latitude: optionalCoordinate('Latitude', -90, 90),
  longitude: optionalCoordinate('Longitude', -180, 180),
  surveyDate: z.string(),

  // Section 02 — Land Holding & Irrigation
  totalLandAcres: decimalString('Total land'),
  landIrrigation: surveyLandSectionSchema,

  // Section 03 — Crop cultivation
  crops: z.array(surveyCropRowSchema),

  // Section 04 — Livestock
  livestocks: z.array(surveyLivestockRowSchema),

  // Section 05 — Plantation (0..1 row)
  hasPlantation: z.boolean(),
  plantation: surveyPlantationSectionSchema,

  // Section 06 — Aquaculture (row presence is the Yes/No answer)
  hasAquaculture: z.boolean(),
  aquaculturePond: surveyAquacultureSectionSchema,

  // Section 07 — Allied activities
  alliedActivities: z.array(surveyAlliedRowSchema),

  // Section 08 — Agroforestry & Forest Produce NTFP
  agroforestry: surveyAgroforestrySectionSchema,
  produceDetails: z.array(surveyProduceRowSchema),

  // Section 09 — Dairy & Milk Production
  dairy: surveyDairySectionSchema,

  // Hidden in the interactive workspace, still round-tripped.
  licenses: z.array(surveyLicenseRowSchema),
  farmEquipments: z.array(surveyEquipmentRowSchema),
  extensions: z.array(surveyExtensionRowSchema),

  // Sign-off
  consentAccepted: z.boolean(),
});

export type SurveyFormValues = z.infer<typeof surveyFormSchema>;
export type SurveyCropRow = z.infer<typeof surveyCropRowSchema>;
export type SurveyLivestockRow = z.infer<typeof surveyLivestockRowSchema>;
export type SurveyAlliedRow = z.infer<typeof surveyAlliedRowSchema>;
export type SurveyLicenseRow = z.infer<typeof surveyLicenseRowSchema>;
export type SurveyEquipmentRow = z.infer<typeof surveyEquipmentRowSchema>;
export type SurveyProduceRow = z.infer<typeof surveyProduceRowSchema>;
export type SurveyExtensionRow = z.infer<typeof surveyExtensionRowSchema>;
export type SurveyLandSection = z.infer<typeof surveyLandSectionSchema>;
export type SurveyPlantationSection = z.infer<typeof surveyPlantationSectionSchema>;
export type SurveyAquacultureSection = z.infer<typeof surveyAquacultureSectionSchema>;
export type SurveyAgroforestrySection = z.infer<typeof surveyAgroforestrySectionSchema>;
export type SurveyDairySection = z.infer<typeof surveyDairySectionSchema>;

/**
 * Strict survey-content rules applied when the survey information itself is validated
 * (draft saves stay unblocked).
 *
 * The row-completeness checks exist because the API silently skips child rows whose
 * identity field is blank (`CropName`, `AnimalType`, `ActivityName`, `LicenseType`,
 * `EquipmentName`). Blocking submission here is what prevents a half-filled row from
 * being discarded without the user noticing.
 *
 * Consent is deliberately excluded: in farmer registration the farmer declaration is
 * captured once, on the final Review & Submit screen, so Step 2 must be able to pass
 * without it. `surveySubmitSchema` (below) still requires it for the standalone
 * survey workflow.
 */
export const surveyInfoSubmitSchema = surveyFormSchema.superRefine((values, ctx) => {
  if (!values.state.trim()) {
    ctx.addIssue({ code: 'custom', path: ['state'], message: 'State is required' });
  }
  if (!values.district.trim()) {
    ctx.addIssue({ code: 'custom', path: ['district'], message: 'District is required' });
  }
  if (!values.village.trim()) {
    ctx.addIssue({ code: 'custom', path: ['village'], message: 'Village is required' });
  }
  values.crops.forEach((row, index) => {
    if (!row.cropName.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['crops', index, 'cropName'],
        message: 'Crop name is required for every crop row',
      });
    }
  });

  values.livestocks.forEach((row, index) => {
    if (!row.animalType.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['livestocks', index, 'animalType'],
        message: 'Animal type is required for every livestock row',
      });
    }
  });

  values.alliedActivities.forEach((row, index) => {
    if (!row.activityName.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['alliedActivities', index, 'activityName'],
        message: 'Activity name is required for every allied activity row',
      });
    }
  });

  values.licenses.forEach((row, index) => {
    if (!row.licenseType.trim() || !row.licenseNumber.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['licenses', index, 'licenseType'],
        message: 'License type and number are required for every license row',
      });
    }
  });

  values.farmEquipments.forEach((row, index) => {
    if (!row.equipmentName.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['farmEquipments', index, 'equipmentName'],
        message: 'Equipment name is required for every equipment row',
      });
    }
  });
});

/**
 * Full survey submission rules: the survey content above plus the farmer declaration.
 * Used by the standalone `/fpc/surveys` workspace, whose own sign-off requires it.
 */
export const surveySubmitSchema = surveyInfoSubmitSchema.superRefine((values, ctx) => {
  if (!values.consentAccepted) {
    ctx.addIssue({
      code: 'custom',
      path: ['consentAccepted'],
      message: 'Farmer declaration and consent must be accepted before submission.',
    });
  }
});
