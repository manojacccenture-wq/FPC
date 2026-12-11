import type {
  UpdateFarmerSurveyDraftRequest,
  FarmerSurveyDetailDto,
} from '../api/farmerSurveysApi';
import { DEFAULT_SURVEY_EXTENSIONS, SURVEY_EXTENSION_TYPES } from '../constants/surveySections';
import type {
  SurveyAlliedRow,
  SurveyAquacultureSection,
  SurveyCropRow,
  SurveyEquipmentRow,
  SurveyExtensionRow,
  SurveyFormValues,
  SurveyLandSection,
  SurveyLicenseRow,
  SurveyLivestockRow,
  SurveyPlantationSection,
  SurveyProduceRow,
} from '../schemas/surveyForm.schema';
import { formatDateToDMY, formatDateToISO } from '../../../shared/utils/date';

const toNumber = (value: string): number => {
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const toInteger = (value: string): number => Math.trunc(toNumber(value));

const toNullableText = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

const toNullableNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const toNullableDate = (value: string): string | null => formatDateToISO(value) ?? null;

export const createEmptyCropRow = (): SurveyCropRow => ({
  season: 'Kharif',
  cropName: '',
  variety: '',
  areaAcres: '',
  estimatedYieldQuintals: '',
  marketableSurplusQuintals: '',
  remarks: '',
});

export const createEmptyLivestockRow = (): SurveyLivestockRow => ({
  animalType: '',
  breed: '',
  count: '',
  shedType: '',
  purpose: '',
  isVaccinated: false,
  annualIncomeInr: '',
});

export const createEmptyAlliedRow = (): SurveyAlliedRow => ({
  activityName: '',
  involvementLevel: '',
  annualIncomeInr: '',
  remarks: '',
});

export const createEmptyProduceRow = (): SurveyProduceRow => ({
  produceCriteria: '',
  produceName: '',
  estimatedQuantity: '',
  quantityUnit: 'Kg',
  saleRate: '',
  marketBuyerName: '',
  treesPlantsCount: '',
});

export const createEmptyLicenseRow = (): SurveyLicenseRow => ({
  licenseType: '',
  licenseNumber: '',
  issuingAuthority: '',
  issueDate: '',
  expiryDate: '',
  remarks: '',
});

export const createEmptyEquipmentRow = (): SurveyEquipmentRow => ({
  equipmentName: '',
  ownershipType: '',
  quantity: '1',
  purchaseYear: '',
  remarks: '',
});

const emptyLandSection = (): SurveyLandSection => ({
  ownLandAcres: '',
  leasedInAcres: '',
  leasedOutAcres: '',
  irrigatedAcres: '',
  rainfedAcres: '',
  primaryIrrigationSource: '',
  secondaryIrrigationSource: '',
  soilType: '',
  remarks: '',
});

const emptyPlantationSection = (): SurveyPlantationSection => ({
  plantationAcres: '',
  primarySpecies: '',
  treesCount: '',
  isDripIrrigated: false,
  remarks: '',
});

const emptyAquacultureSection = (): SurveyAquacultureSection => ({
  pondCount: '',
  waterSurfaceAcres: '',
  fishSpecies: '',
  ownershipType: '',
  annualYieldKg: '',
  remarks: '',
});

const parseAgroforestryExtension = (
  extensions?: { extensionType: string; payloadJson?: string | null }[]
): { treeSpecies: string; ntfpActivities: string } => {
  const ext = extensions?.find((e) => e.extensionType === SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP);
  if (!ext?.payloadJson) return { treeSpecies: '', ntfpActivities: '' };
  try {
    const parsed = JSON.parse(ext.payloadJson);
    return {
      treeSpecies: String(parsed.agroforestryTreeSpecies ?? parsed.treeSpecies ?? ''),
      ntfpActivities: String(parsed.ntfpCollectionActivities ?? parsed.ntfpActivities ?? ''),
    };
  } catch {
    return { treeSpecies: '', ntfpActivities: '' };
  }
};

const parseDairyExtension = (
  extensions?: { extensionType: string; payloadJson?: string | null }[]
): { dairyDetails: string; estimatedDailyOutput: string } => {
  const ext = extensions?.find((e) => e.extensionType === SURVEY_EXTENSION_TYPES.DAIRY_MILK);
  if (!ext?.payloadJson) return { dairyDetails: '', estimatedDailyOutput: '' };
  try {
    const parsed = JSON.parse(ext.payloadJson);
    return {
      dairyDetails: String(parsed.dairyDetails ?? parsed.dairyActivities ?? ''),
      estimatedDailyOutput: String(parsed.estimatedOutputsLitrePerDay ?? parsed.estimatedDailyOutput ?? ''),
    };
  } catch {
    return { dairyDetails: '', estimatedDailyOutput: '' };
  }
};

/**
 * Blank form, optionally seeded with the farmer record so a first-time registration
 * does not make the operator re-type geography the farmer already has.
 */
export const createEmptySurveyFormValues = (
  seed: Partial<
    Pick<
      SurveyFormValues,
      | 'serialNo'
      | 'state'
      | 'district'
      | 'stateCode'
      | 'districtCode'
      | 'unitName'
      | 'blockName'
      | 'gramPanchayat'
      | 'village'
      | 'pinCode'
      | 'farmerType'
      | 'totalLandAcres'
    >
  > = {}
): SurveyFormValues => ({
  serialNo: seed.serialNo ?? '',
  state: seed.state ?? '',
  district: seed.district ?? '',
  stateCode: seed.stateCode ?? null,
  districtCode: seed.districtCode ?? null,
  unitName: seed.unitName ?? '',
  blockName: seed.blockName ?? '',
  gramPanchayat: seed.gramPanchayat ?? '',
  village: seed.village ?? '',
  pinCode: seed.pinCode ?? '',
  farmerType: seed.farmerType ?? '',
  latitude: '',
  longitude: '',
  surveyDate: '',
  totalLandAcres: seed.totalLandAcres ?? '',
  landIrrigation: emptyLandSection(),
  crops: [],
  livestocks: [],
  hasPlantation: false,
  plantation: emptyPlantationSection(),
  hasAquaculture: false,
  aquaculturePond: emptyAquacultureSection(),
  alliedActivities: [],
  agroforestry: { treeSpecies: '', ntfpActivities: '' },
  produceDetails: [],
  dairy: { dairyDetails: '', estimatedDailyOutput: '' },
  licenses: [],
  farmEquipments: [],
  extensions: DEFAULT_SURVEY_EXTENSIONS.map((extension) => ({
    extensionType: extension.extensionType,
    payloadJson: extension.payloadJson,
    notes: extension.notes,
  })),
  consentAccepted: false,
});

/**
 * DTO → form. Every field the API returns is carried into the form, including the ones the
 * interactive sections do not display, so the reverse mapping can hand them back untouched.
 */
export const toSurveyFormValues = (survey: FarmerSurveyDetailDto): SurveyFormValues => ({
  serialNo: survey.serialNo ?? '',
  state: survey.state ?? '',
  district: survey.district ?? '',
  stateCode: survey.stateCode ?? null,
  districtCode: survey.districtCode ?? null,
  unitName: survey.unitName ?? '',
  blockName: survey.blockName ?? '',
  gramPanchayat: survey.gramPanchayat ?? '',
  village: survey.village ?? '',
  pinCode: survey.pinCode ?? '',
  farmerType: survey.farmerType ?? '',
  latitude: survey.latitude !== null && survey.latitude !== undefined ? String(survey.latitude) : '',
  longitude: survey.longitude !== null && survey.longitude !== undefined ? String(survey.longitude) : '',
  surveyDate: formatDateToDMY(survey.surveyDate),
  totalLandAcres: String(survey.totalLandAcres ?? 0),
  landIrrigation: survey.landIrrigation
    ? {
        ownLandAcres: String(survey.landIrrigation.ownLandAcres ?? 0),
        leasedInAcres: String(survey.landIrrigation.leasedInAcres ?? 0),
        leasedOutAcres: String(survey.landIrrigation.leasedOutAcres ?? 0),
        irrigatedAcres: String(survey.landIrrigation.irrigatedAcres ?? 0),
        rainfedAcres: String(survey.landIrrigation.rainfedAcres ?? 0),
        primaryIrrigationSource: survey.landIrrigation.primaryIrrigationSource ?? '',
        secondaryIrrigationSource: survey.landIrrigation.secondaryIrrigationSource ?? '',
        soilType: survey.landIrrigation.soilType ?? '',
        remarks: survey.landIrrigation.remarks ?? '',
      }
    : emptyLandSection(),
  crops: (survey.crops ?? []).map((crop) => ({
    season: crop.season ?? '',
    cropName: crop.cropName ?? '',
    variety: crop.variety ?? '',
    areaAcres: String(crop.areaAcres ?? 0),
    estimatedYieldQuintals: String(crop.estimatedYieldQuintals ?? 0),
    marketableSurplusQuintals: String(crop.marketableSurplusQuintals ?? 0),
    remarks: crop.remarks ?? '',
  })),
  livestocks: (survey.livestocks ?? []).map((livestock) => ({
    animalType: livestock.animalType ?? '',
    breed: livestock.breed ?? '',
    count: String(livestock.count ?? 0),
    shedType: livestock.shedType ?? '',
    purpose: livestock.purpose ?? '',
    isVaccinated: Boolean(livestock.isVaccinated),
    annualIncomeInr: String(livestock.annualIncomeInr ?? 0),
  })),
  hasPlantation: Boolean(survey.plantation),
  plantation: survey.plantation
    ? {
        plantationAcres: String(survey.plantation.plantationAcres ?? 0),
        primarySpecies: survey.plantation.primarySpecies ?? '',
        treesCount: String(survey.plantation.treesCount ?? 0),
        isDripIrrigated: Boolean(survey.plantation.isDripIrrigated),
        remarks: survey.plantation.remarks ?? '',
      }
    : emptyPlantationSection(),
  hasAquaculture: Boolean(survey.aquaculturePond),
  aquaculturePond: survey.aquaculturePond
    ? {
        pondCount: String(survey.aquaculturePond.pondCount ?? 0),
        waterSurfaceAcres: String(survey.aquaculturePond.waterSurfaceAcres ?? 0),
        fishSpecies: survey.aquaculturePond.fishSpecies ?? '',
        ownershipType: survey.aquaculturePond.ownershipType ?? '',
        annualYieldKg: String(survey.aquaculturePond.annualYieldKg ?? 0),
        remarks: survey.aquaculturePond.remarks ?? '',
      }
    : emptyAquacultureSection(),
  alliedActivities: (survey.alliedActivities ?? []).map((activity) => ({
    activityName: activity.activityName ?? '',
    involvementLevel: activity.involvementLevel ?? '',
    annualIncomeInr: String(activity.annualIncomeInr ?? 0),
    remarks: activity.remarks ?? '',
  })),
  licenses: (survey.licenses ?? []).map((license) => ({
    licenseType: license.licenseType ?? '',
    licenseNumber: license.licenseNumber ?? '',
    issuingAuthority: license.issuingAuthority ?? '',
    issueDate: license.issueDate ?? '',
    expiryDate: license.expiryDate ?? '',
    remarks: license.remarks ?? '',
  })),
  farmEquipments: (survey.farmEquipments ?? []).map((equipment) => ({
    equipmentName: equipment.equipmentName ?? '',
    ownershipType: equipment.ownershipType ?? '',
    quantity: String(equipment.quantity ?? 1),
    purchaseYear:
      equipment.purchaseYear !== null && equipment.purchaseYear !== undefined
        ? String(equipment.purchaseYear)
        : '',
    remarks: equipment.remarks ?? '',
  })),
  agroforestry: parseAgroforestryExtension(survey.extensions),
  produceDetails: (survey.produceDetails ?? []).map((p) => ({
    produceCriteria: p.produceCriteria ?? '',
    produceName: p.produceName ?? '',
    estimatedQuantity: String(p.estimatedQuantity ?? 0),
    quantityUnit: (p.quantityUnit === 'No.' || p.quantityUnit === 'Bundle' ? p.quantityUnit : 'Kg') as 'Kg' | 'No.' | 'Bundle',
    saleRate: String(p.saleRate ?? 0),
    marketBuyerName: p.marketBuyerName ?? '',
    treesPlantsCount:
      p.treesPlantsCount !== null && p.treesPlantsCount !== undefined ? String(p.treesPlantsCount) : '',
  })),
  dairy: parseDairyExtension(survey.extensions),
  extensions: ensureExtensionRows(survey),
  consentAccepted: Boolean(survey.consentAccepted),
});

/** Keeps every stored extension (including unknown types) and adds missing reserved rows. */
const ensureExtensionRows = (survey: FarmerSurveyDetailDto): SurveyExtensionRow[] => {
  const stored: SurveyExtensionRow[] = (survey.extensions ?? []).map((extension) => ({
    extensionType: extension.extensionType,
    payloadJson: extension.payloadJson ?? '',
    notes: extension.notes ?? '',
  }));

  for (const reserved of DEFAULT_SURVEY_EXTENSIONS) {
    if (!stored.some((row) => row.extensionType === reserved.extensionType)) {
      stored.push({
        extensionType: reserved.extensionType,
        payloadJson: reserved.payloadJson,
        notes: reserved.notes,
      });
    }
  }

  return stored;
};

/**
 * Form → DTO.
 *
 * Server semantics drive the shape (verified in `FarmerSurveyService.UpdateSurveyDraftAsync`):
 * - a `null` 0..1 section (`landIrrigation`, `plantation`, `aquaculturePond`) deletes the row,
 * - a `null` collection leaves stored rows untouched while `[]` wipes them.
 *
 * Therefore every collection is always sent in full, and the land section is always sent as a
 * complete object. `plantation`/`aquaculturePond` are `null` only when the operator explicitly
 * answered "No", which is exactly the intended delete.
 */
export const toSurveyDraftPayload = (values: SurveyFormValues): UpdateFarmerSurveyDraftRequest => ({
  serialNo: toNullableText(values.serialNo),
  state: toNullableText(values.state),
  district: toNullableText(values.district),
  stateCode: values.stateCode ?? null,
  districtCode: values.districtCode ?? null,
  unitName: toNullableText(values.unitName),
  blockName: toNullableText(values.blockName),
  gramPanchayat: toNullableText(values.gramPanchayat),
  village: toNullableText(values.village),
  pinCode: toNullableText(values.pinCode),
  farmerType: toNullableText(values.farmerType),
  latitude: toNullableNumber(values.latitude),
  longitude: toNullableNumber(values.longitude),
  totalLandAcres: toNumber(values.totalLandAcres),
  surveyDate: toNullableDate(values.surveyDate),
  consentAccepted: values.consentAccepted,
  landIrrigation: {
    ownLandAcres: toNumber(values.landIrrigation.ownLandAcres),
    leasedInAcres: toNumber(values.landIrrigation.leasedInAcres),
    leasedOutAcres: toNumber(values.landIrrigation.leasedOutAcres),
    irrigatedAcres: toNumber(values.landIrrigation.irrigatedAcres),
    rainfedAcres: toNumber(values.landIrrigation.rainfedAcres),
    primaryIrrigationSource: toNullableText(values.landIrrigation.primaryIrrigationSource),
    secondaryIrrigationSource: toNullableText(values.landIrrigation.secondaryIrrigationSource),
    soilType: toNullableText(values.landIrrigation.soilType),
    remarks: toNullableText(values.landIrrigation.remarks),
  },
  crops: values.crops.map((crop) => ({
    season: crop.season.trim() || 'Kharif',
    cropName: crop.cropName.trim(),
    variety: toNullableText(crop.variety),
    areaAcres: toNumber(crop.areaAcres),
    estimatedYieldQuintals: toNumber(crop.estimatedYieldQuintals),
    marketableSurplusQuintals: toNumber(crop.marketableSurplusQuintals),
    remarks: toNullableText(crop.remarks),
  })),
  livestocks: values.livestocks.map((livestock) => ({
    animalType: livestock.animalType.trim(),
    breed: toNullableText(livestock.breed),
    count: toInteger(livestock.count),
    shedType: toNullableText(livestock.shedType),
    purpose: toNullableText(livestock.purpose),
    isVaccinated: livestock.isVaccinated,
    annualIncomeInr: toNumber(livestock.annualIncomeInr),
  })),
  plantation: values.hasPlantation
    ? {
        plantationAcres: toNumber(values.plantation.plantationAcres),
        primarySpecies: toNullableText(values.plantation.primarySpecies),
        treesCount: toInteger(values.plantation.treesCount),
        isDripIrrigated: values.plantation.isDripIrrigated,
        remarks: toNullableText(values.plantation.remarks),
      }
    : null,
  aquaculturePond: values.hasAquaculture
    ? {
        pondCount: toInteger(values.aquaculturePond.pondCount),
        waterSurfaceAcres: toNumber(values.aquaculturePond.waterSurfaceAcres),
        fishSpecies: toNullableText(values.aquaculturePond.fishSpecies),
        ownershipType: toNullableText(values.aquaculturePond.ownershipType),
        annualYieldKg: toNumber(values.aquaculturePond.annualYieldKg),
        remarks: toNullableText(values.aquaculturePond.remarks),
      }
    : null,
  alliedActivities: values.alliedActivities.map((activity) => ({
    activityName: activity.activityName.trim(),
    involvementLevel: toNullableText(activity.involvementLevel),
    annualIncomeInr: toNumber(activity.annualIncomeInr),
    remarks: toNullableText(activity.remarks),
  })),
  licenses: values.licenses.map((license) => ({
    licenseType: license.licenseType.trim(),
    licenseNumber: license.licenseNumber.trim(),
    issuingAuthority: toNullableText(license.issuingAuthority),
    issueDate: license.issueDate ? license.issueDate : null,
    expiryDate: license.expiryDate ? license.expiryDate : null,
    remarks: toNullableText(license.remarks),
  })),
  farmEquipments: values.farmEquipments.map((equipment) => ({
    equipmentName: equipment.equipmentName.trim(),
    ownershipType: toNullableText(equipment.ownershipType),
    quantity: toInteger(equipment.quantity),
    purchaseYear: equipment.purchaseYear.trim() === '' ? null : Math.trunc(Number(equipment.purchaseYear)),
    remarks: toNullableText(equipment.remarks),
  })),
  produceDetails: (values.produceDetails ?? []).map((item) => ({
    produceCriteria: item.produceCriteria.trim(),
    produceName: item.produceName.trim(),
    estimatedQuantity: toNumber(item.estimatedQuantity),
    quantityUnit: item.quantityUnit || 'Kg',
    saleRate: toNumber(item.saleRate),
    marketBuyerName: toNullableText(item.marketBuyerName),
    treesPlantsCount:
      item.treesPlantsCount.trim() === '' ? null : toInteger(item.treesPlantsCount),
  })),
  // Step 8 & Step 9 serialized to extensions; any other extension rows preserved verbatim.
  extensions: [
    {
      extensionType: SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP,
      payloadJson: JSON.stringify({
        agroforestryTreeSpecies: values.agroforestry?.treeSpecies?.trim() ?? '',
        ntfpCollectionActivities: values.agroforestry?.ntfpActivities?.trim() ?? '',
      }),
      notes: 'Agroforestry & Forest Produce NTFP',
    },
    {
      extensionType: SURVEY_EXTENSION_TYPES.DAIRY_MILK,
      payloadJson: JSON.stringify({
        dairyDetails: values.dairy?.dairyDetails?.trim() ?? '',
        estimatedOutputsLitrePerDay: values.dairy?.estimatedDailyOutput?.trim() ?? '',
      }),
      notes: 'Dairy & Milk Production',
    },
    ...values.extensions
      .filter(
        (ext) =>
          ext.extensionType !== SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP &&
          ext.extensionType !== SURVEY_EXTENSION_TYPES.DAIRY_MILK
      )
      .map((extension) => ({
        extensionType: extension.extensionType,
        payloadJson: extension.payloadJson.trim() === '' ? JSON.stringify({}) : extension.payloadJson,
        notes: toNullableText(extension.notes),
      })),
  ],
});

/** Narrows the reserved agroforestry extension row for section 08 when it is eventually built. */
export const findExtension = (values: SurveyFormValues, extensionType: string): SurveyExtensionRow | undefined =>
  values.extensions.find((extension) => extension.extensionType === extensionType);

export const AGROFORESTRY_EXTENSION_TYPE = SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP;
