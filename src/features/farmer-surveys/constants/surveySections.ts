import type { WizardSubSectionDefinition } from '../../../shared/forms/wizard/types';

/**
 * The single source of truth for the nine Farmer Survey sub-sections.
 *
 * Both hosts (Farmer registration Step 2 and the standalone `/fpc/surveys` workspace)
 * render this exact list, so section numbering, titles and ordering can never drift
 * between the two entry points.
 */
export const SURVEY_SECTION_IDS = {
  PROFILE: 'sec-1',
  LAND: 'sec-2',
  CROPS: 'sec-3',
  LIVESTOCK: 'sec-4',
  PLANTATION: 'sec-5',
  AQUACULTURE: 'sec-6',
  ALLIED: 'sec-7',
  AGROFORESTRY: 'sec-8',
  DAIRY: 'sec-9',
} as const;

export type SurveySectionId = (typeof SURVEY_SECTION_IDS)[keyof typeof SURVEY_SECTION_IDS];

/** Nine sub-sections, numbered 01–09. No ad-hoc field counts are surfaced anywhere. */
export const SURVEY_SECTIONS: readonly WizardSubSectionDefinition[] = [
  {
    number: 1,
    id: SURVEY_SECTION_IDS.PROFILE,
    title: 'Profile & Geography',
    subtitle: 'Register serial, unit and location details',
  },
  {
    number: 2,
    id: SURVEY_SECTION_IDS.LAND,
    title: 'Land Holding & Irrigation',
    subtitle: 'Owned, irrigated and rainfed area',
  },
  {
    number: 3,
    id: SURVEY_SECTION_IDS.CROPS,
    title: 'Crop Cultivation',
    subtitle: 'Season-wise crops and yield',
  },
  {
    number: 4,
    id: SURVEY_SECTION_IDS.LIVESTOCK,
    title: 'Livestock & Poultry',
    subtitle: 'Animals, purpose and annual income',
  },
  {
    number: 5,
    id: SURVEY_SECTION_IDS.PLANTATION,
    title: 'Plantation & Horticulture',
    subtitle: 'Orchard area, species and drip irrigation',
  },
  {
    number: 6,
    id: SURVEY_SECTION_IDS.AQUACULTURE,
    title: 'Pond & Fish Farming',
    subtitle: 'Pond area, species and annual yield',
  },
  {
    number: 7,
    id: SURVEY_SECTION_IDS.ALLIED,
    title: 'Allied Activities',
    subtitle: 'Mushroom, apiculture and non-farm income',
  },
  {
    number: 8,
    id: SURVEY_SECTION_IDS.AGROFORESTRY,
    title: 'Agroforestry & Forest Produce NTFP',
    subtitle: 'Tree species and forest produce collection',
  },
  {
    number: 9,
    id: SURVEY_SECTION_IDS.DAIRY,
    title: 'Dairy & Milk Production',
    subtitle: 'Dairy details, daily output and sign-off',
  },
];

export const DEFAULT_SURVEY_SECTION_ID: SurveySectionId = SURVEY_SECTION_IDS.PROFILE;

/** Maps a validation/form path to the section that renders it (used to reveal submit-time errors). */
export const sectionIdForFieldPath = (path: string): SurveySectionId => {
  if (path.startsWith('crops')) return SURVEY_SECTION_IDS.CROPS;
  if (path.startsWith('livestocks')) return SURVEY_SECTION_IDS.LIVESTOCK;
  if (path.startsWith('alliedActivities')) return SURVEY_SECTION_IDS.ALLIED;
  if (path.startsWith('licenses') || path.startsWith('farmEquipments')) return SURVEY_SECTION_IDS.PROFILE;
  if (path.startsWith('landIrrigation') || path === 'totalLandAcres') return SURVEY_SECTION_IDS.LAND;
  if (path.startsWith('plantation') || path === 'hasPlantation') return SURVEY_SECTION_IDS.PLANTATION;
  if (path.startsWith('aquaculturePond') || path === 'hasAquaculture') return SURVEY_SECTION_IDS.AQUACULTURE;
  if (path.startsWith('agroforestry') || path.startsWith('extensions.0')) return SURVEY_SECTION_IDS.AGROFORESTRY;
  if (path.startsWith('dairy') || path === 'consentAccepted' || path.startsWith('extensions.1')) return SURVEY_SECTION_IDS.DAIRY;
  if (path.startsWith('extensions')) return SURVEY_SECTION_IDS.AGROFORESTRY;
  return DEFAULT_SURVEY_SECTION_ID;
};

export const SEASON_OPTIONS = [
  { value: 'Kharif', label: 'Kharif' },
  { value: 'Rabi', label: 'Rabi' },
  { value: 'Zaid', label: 'Zaid' },
  { value: 'Perennial', label: 'Perennial' },
] as const;

export const YES_NO_OPTIONS = [
  { value: 'YES', label: 'Yes' },
  { value: 'NO', label: 'No' },
] as const;

/** Reserved extension rows: never dropped by the UI, only edited through their section. */
export const SURVEY_EXTENSION_TYPES = {
  AGROFORESTRY_NTFP: 'AGROFORESTRY_NTFP',
  DAIRY_MILK: 'DAIRY_MILK',
} as const;

export const DEFERRED_EXTENSION_PAYLOAD = '{"status":"DEFERRED"}';

/** Placeholder extension rows sent when a draft has never stored extensions yet. */
export const DEFAULT_SURVEY_EXTENSIONS = [
  {
    extensionType: SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP,
    payloadJson: DEFERRED_EXTENSION_PAYLOAD,
    notes: 'Deferred Subsection 08',
  },
  {
    extensionType: SURVEY_EXTENSION_TYPES.DAIRY_MILK,
    payloadJson: DEFERRED_EXTENSION_PAYLOAD,
    notes: 'Deferred Subsection 09',
  },
] as const;

export const SURVEY_KIND_FILTER_OPTIONS = [
  { value: 'All', label: 'All Survey Kinds' },
  { value: 'INITIAL_BASELINE', label: 'Initial Baseline' },
  { value: 'ANNUAL_SURVEY', label: 'Annual Survey' },
];

export const SURVEY_STATUS_FILTER_OPTIONS = [
  { value: 'All', label: 'All Statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Approved', label: 'Approved' },
];

export const CREATE_SURVEY_KIND_OPTIONS = [
  { value: 'ANNUAL_SURVEY', label: 'Annual Survey' },
  { value: 'INITIAL_BASELINE', label: 'Initial Baseline' },
];
