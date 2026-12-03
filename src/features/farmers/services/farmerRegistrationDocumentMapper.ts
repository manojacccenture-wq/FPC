import type { SurveyFormValues, SurveyExtensionRow } from '../../farmer-surveys/schemas/surveyForm.schema';
import { SURVEY_EXTENSION_TYPES } from '../../farmer-surveys/constants/surveySections';
import type {
  FarmerDocumentFieldsSection,
  FarmerDocumentLetterhead,
  FarmerDocumentSection,
  FarmerDocumentTableSection,
  FarmerRegistrationDocumentModel,
} from '../types/farmerRegistrationDocument.types';

/** Values shown on the printed form, already resolved by the caller. */
export interface FarmerDocumentIdentityInput {
  memberCode?: string | null;
  serialNo?: string | null;
  fullName?: string | null;
  fatherOrSpouseName?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  socialCategory?: string | null;
  mobileNumber?: string | null;
  maskedAadhaar?: string | null;
  farmerType?: string | null;
  occupation?: string | null;
  village?: string | null;
  postalAddress?: string | null;
  /** Persisted status, or "Draft — not submitted" before submission. */
  statusLabel: string;
  approvedByUserId?: string | null;
  consentAccepted: boolean;
  consentCapturedAtUtc?: string | null;
}

/**
 * A bank account as the document needs it. Rows that are already persisted
 * carry `maskedAccountNumber`; unsaved rows carry the raw `accountNumber` and
 * are masked here, so no full number ever reaches the document model.
 */
export interface FarmerDocumentAccountInput {
  id?: string | null;
  bankName?: string | null;
  branchName?: string | null;
  accountType?: string | null;
  accountHolderName?: string | null;
  maskedAccountNumber?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
}

export interface BuildFarmerRegistrationDocumentInput {
  letterhead: FarmerDocumentLetterhead;
  /** Optional portrait object URL (already fetched as a Blob by the caller). */
  photoUrl?: string | null;
  identity: FarmerDocumentIdentityInput;
  survey: SurveyFormValues;
  accounts?: FarmerDocumentAccountInput[];
  primaryBankAccountId?: string | null;
  /** Name of the staff member preparing the form (never fabricated). */
  staffName?: string | null;
}

const DOCUMENT_GRID_COLUMNS = 6;

const TITLE_LINES = ['Farmer Registration', 'Application Form'];

const INSTRUCTION_LINES = [
  'Complete in BLOCK LETTERS. Leave non-applicable fields blank.',
  'Land area in acres - Estimated yield in quintals (qti).',
];

export const DOCUMENT_DECLARATION_TEXT =
  'I declare that the information provided is true and correct. I have reviewed this information and consent to its use by the cooperative for registration and related services.';

const text = (value?: string | null): string => (value ?? '').trim();

/** `YYYY-MM-DD...` and `DD/MM/YYYY` both print as `DD/MM/YYYY`; anything else prints as entered. */
export const formatDocumentDate = (value?: string | null): string => {
  const trimmed = text(value);
  if (!trimmed) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return trimmed;
};

export const formatDocumentTimestamp = (value?: string | null): string => {
  const trimmed = text(value);
  if (!trimmed) return '';
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const todayForDocument = (): string => {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${now.getFullYear()}`;
};

/** Masks a raw account number to `XXXX XXXX 1234`; never returns the full value. */
export const maskDocumentAccountNumber = (value?: string | null): string => {
  const digits = text(value).replace(/\D/g, '');
  return digits.length >= 4 ? `XXXX XXXX ${digits.slice(-4)}` : 'XXXX XXXX XXXX';
};

const formatAcres = (value?: string | null): string => text(value);

const formatYesNo = (flag: boolean): string => (flag ? 'Yes' : 'No');

const deriveOwnershipType = (survey: SurveyFormValues): string => {
  const own = Number(survey.landIrrigation.ownLandAcres) || 0;
  const leasedIn = Number(survey.landIrrigation.leasedInAcres) || 0;
  const leasedOut = Number(survey.landIrrigation.leasedOutAcres) || 0;
  const parts: string[] = [];
  if (own > 0) parts.push('Owned');
  if (leasedIn > 0) parts.push('Leased-in');
  if (leasedOut > 0) parts.push('Leased-out');
  return parts.join(' + ');
};

const composeFullAddress = (identity: FarmerDocumentIdentityInput, survey: SurveyFormValues): string => {
  const postal = text(identity.postalAddress);
  if (postal) return postal;
  return [
    text(survey.village),
    text(survey.gramPanchayat),
    text(survey.blockName),
    text(survey.district),
    text(survey.state),
    text(survey.pinCode),
  ]
    .filter(Boolean)
    .join(', ');
};

/**
 * Reads human-readable values out of a reserved survey extension. Returns ''
 * when the extension only carries the deferred marker (the current state of
 * sections 08/09), so the printed cells stay blank instead of showing placeholders.
 */
const readExtensionValues = (
  extensions: SurveyExtensionRow[],
  extensionType: string,
  keys: string[],
): string => {
  const row = extensions.find((entry) => entry.extensionType === extensionType);
  if (!row) return '';
  try {
    const payload = JSON.parse(row.payloadJson) as Record<string, unknown>;
    return keys
      .map((key) => payload[key])
      .filter((value): value is string | number => typeof value === 'string' || typeof value === 'number')
      .map((value) => String(value).trim())
      .filter(Boolean)
      .join(' · ');
  } catch {
    return '';
  }
};

const buildSections = (
  identity: FarmerDocumentIdentityInput,
  survey: SurveyFormValues,
  accounts: FarmerDocumentAccountInput[],
  primaryBankAccountId?: string | null,
): FarmerDocumentSection[] => {
  const farmerType = text(survey.farmerType) || text(identity.occupation);
  const fullAddress = composeFullAddress(identity, survey);

  const personalSection: FarmerDocumentFieldsSection = {
    kind: 'fields',
    number: 1,
    title: 'Farmer personal details',
    columns: DOCUMENT_GRID_COLUMNS,
    rows: [
      [
        { label: 'Farmer Registration ID', value: text(identity.memberCode) },
        { label: 'Farmer Name', value: text(identity.fullName) },
        { label: "Father's / Spouse's Name", value: text(identity.fatherOrSpouseName) },
      ],
      [
        { label: 'Gender', value: text(identity.gender) },
        { label: 'Date of Birth', value: formatDocumentDate(identity.dateOfBirth) },
        { label: 'Category', value: text(identity.socialCategory) },
      ],
      [
        { label: 'Mobile Number', value: text(identity.mobileNumber) },
        { label: 'Aadhaar Number', value: text(identity.maskedAadhaar), mono: true },
        { label: 'Farmer Type', value: farmerType },
      ],
    ],
  };

  const addressSection: FarmerDocumentFieldsSection = {
    kind: 'fields',
    number: 2,
    title: 'Address details',
    columns: DOCUMENT_GRID_COLUMNS,
    rows: [
      [
        { label: 'State', value: text(survey.state) },
        { label: 'District', value: text(survey.district) },
        { label: 'Unit', value: text(survey.unitName) },
      ],
      [
        { label: 'Block', value: text(survey.blockName) },
        { label: 'Gram Panchayat', value: text(survey.gramPanchayat) },
        { label: 'Village', value: text(survey.village) },
      ],
      [
        { label: 'PIN Code', value: text(survey.pinCode) },
        { label: 'Full Address', value: fullAddress, valueSpan: 3 },
      ],
    ],
  };

  const landSection: FarmerDocumentFieldsSection = {
    kind: 'fields',
    number: 3,
    title: 'Landholding and irrigation details',
    columns: DOCUMENT_GRID_COLUMNS,
    rows: [
      [
        { label: 'Total Land Area', value: formatAcres(survey.totalLandAcres) },
        { label: 'Irrigated Land Area', value: formatAcres(survey.landIrrigation.irrigatedAcres) },
        { label: 'Non-Irrigated Land Area', value: formatAcres(survey.landIrrigation.rainfedAcres) },
      ],
      [
        {
          label: 'Irrigation Source',
          value: [text(survey.landIrrigation.primaryIrrigationSource), text(survey.landIrrigation.secondaryIrrigationSource)]
            .filter(Boolean)
            .join(', '),
        },
        // No survey/plot number is captured anywhere in the registration model.
        { label: 'Survey / Plot Number', value: '' },
        { label: 'Land Ownership Type', value: deriveOwnershipType(survey) },
      ],
    ],
  };

  const cropRows = survey.crops
    .filter((row) => text(row.cropName) !== '')
    .map((row, index) => [
      String(index + 1),
      text(row.cropName),
      text(row.season),
      formatAcres(row.areaAcres),
      formatAcres(row.estimatedYieldQuintals),
    ]);

  const cropSection: FarmerDocumentTableSection = {
    kind: 'table',
    number: 4,
    title: 'Crop details',
    headers: ['Sl. No.', 'Crop Name', 'Season', 'Area', 'Estimated Yield'],
    columnWidths: ['9%', '33%', '22%', '18%', '18%'],
    rows:
      cropRows.length > 0
        ? cropRows
        : [
            ['1', '', '', '', ''],
            ['2', '', '', '', ''],
          ],
  };

  const livestockRows = survey.livestocks
    .filter((row) => text(row.animalType) !== '')
    .map((row, index) => [String(index + 1), text(row.animalType), text(row.count), text(row.purpose)]);

  const livestockSection: FarmerDocumentTableSection = {
    kind: 'table',
    number: 5,
    title: 'Livestock details',
    headers: ['Sl. No.', 'Livestock Type', 'Number', 'Purpose'],
    columnWidths: ['9%', '39%', '18%', '34%'],
    rows:
      livestockRows.length > 0
        ? livestockRows
        : [
            ['1', '', '', ''],
            ['2', '', '', ''],
          ],
  };

  const plantationDetail = [
    formatAcres(survey.plantation.plantationAcres)
      ? `${formatAcres(survey.plantation.plantationAcres)} acres`
      : '',
    text(survey.plantation.primarySpecies),
  ]
    .filter(Boolean)
    .join(' · ');

  const pondDetail = [
    text(survey.aquaculturePond.pondCount) ? `${text(survey.aquaculturePond.pondCount)} pond(s)` : '',
    text(survey.aquaculturePond.fishSpecies),
  ]
    .filter(Boolean)
    .join(' · ');

  const alliedNames = survey.alliedActivities
    .map((row) => text(row.activityName))
    .filter(Boolean);

  const alliedDescription = survey.alliedActivities
    .filter((row) => text(row.activityName) !== '')
    .map((row) =>
      [text(row.activityName), text(row.involvementLevel), text(row.annualIncomeInr) ? `₹${text(row.annualIncomeInr)}` : '']
        .filter(Boolean)
        .join(' · '),
    )
    .join('; ');

  const extensions = survey.extensions;
  const agroforestrySpecies =
    text(survey.agroforestry?.treeSpecies) ||
    readExtensionValues(extensions, SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP, [
      'agroforestryTreeSpecies',
      'treeSpecies',
      'species',
      'agroforestry',
    ]);
  const ntfpActivities =
    text(survey.agroforestry?.ntfpActivities) ||
    readExtensionValues(extensions, SURVEY_EXTENSION_TYPES.AGROFORESTRY_NTFP, [
      'ntfpCollectionActivities',
      'collectionActivities',
      'ntfpActivities',
      'ntfp',
    ]);
  const dairyActivities =
    text(survey.dairy?.dairyDetails) ||
    readExtensionValues(extensions, SURVEY_EXTENSION_TYPES.DAIRY_MILK, [
      'dairyDetails',
      'dairyActivities',
      'dairyActivity',
      'activity',
      'activities',
    ]);
  const milkProduction =
    text(survey.dairy?.estimatedDailyOutput) ||
    readExtensionValues(extensions, SURVEY_EXTENSION_TYPES.DAIRY_MILK, [
      'estimatedOutputsLitrePerDay',
      'estimatedDailyOutput',
      'milkProductionLitresPerDay',
      'milkProduction',
      'milkLitresPerDay',
      'litresPerDay',
    ]);

  const activitiesSection: FarmerDocumentFieldsSection = {
    kind: 'fields',
    number: 6,
    title: 'Other farming and livelihood activities',
    columns: DOCUMENT_GRID_COLUMNS,
    rows: [
      [
        { label: 'Plantation (Yes / No)', value: formatYesNo(survey.hasPlantation) },
        { label: 'Plantation detail', value: plantationDetail, valueSpan: 2 },
      ],
      [
        { label: 'Pond (Yes / No)', value: formatYesNo(survey.hasAquaculture) },
        { label: 'Fish Farming (Yes / No)', value: formatYesNo(survey.hasAquaculture) },
        { label: 'Pond detail', value: pondDetail },
      ],
      [
        { label: 'Allied Livelihood Activities', value: alliedNames.join(', '), valueSpan: 2 },
        { label: 'Allied Activities Description', value: alliedDescription, valueSpan: 2 },
      ],
      [
        {
          label: 'Agroforestry / NTFP: Agroforestry Tree Species',
          value: agroforestrySpecies,
          labelSpan: 2,
        },
        { label: 'NTFP Collection Activities', value: ntfpActivities, valueSpan: 2 },
      ],
      [
        { label: 'Dairy / Milk Activities', value: dairyActivities, labelSpan: 2, valueSpan: 2 },
        { label: 'Milk production (litres/day)', value: milkProduction },
      ],
    ],
  };

  const primaryAccount =
    accounts.find((account) => account.id && account.id === primaryBankAccountId) ?? accounts[0];
  const extraAccountCount = primaryAccount ? accounts.length - 1 : 0;
  const maskedAccountNumber = primaryAccount
    ? text(primaryAccount.maskedAccountNumber) || maskDocumentAccountNumber(primaryAccount.accountNumber)
    : '';
  const accountNumberCell =
    maskedAccountNumber && extraAccountCount > 0
      ? `${maskedAccountNumber} (+${extraAccountCount} more on file)`
      : maskedAccountNumber;

  const bankSection: FarmerDocumentFieldsSection = {
    kind: 'fields',
    number: 7,
    title: 'Bank and KYC details',
    columns: DOCUMENT_GRID_COLUMNS,
    rows: [
      [
        { label: 'Bank Name', value: text(primaryAccount?.bankName) },
        { label: 'Branch Name', value: text(primaryAccount?.branchName) },
        { label: 'Account Type', value: text(primaryAccount?.accountType) },
      ],
      [
        { label: 'Account Holder Name', value: text(primaryAccount?.accountHolderName), valueSpan: 2 },
        { label: 'Account Number', value: accountNumberCell, valueSpan: 2, mono: true },
      ],
      [
        { label: 'IFSC Code', value: text(primaryAccount?.ifscCode).toUpperCase(), mono: true },
        { label: 'Aadhaar / KYC Status', value: '', valueSpan: 3 },
      ],
    ],
  };

  return [
    personalSection,
    addressSection,
    landSection,
    cropSection,
    livestockSection,
    activitiesSection,
    bankSection,
  ];
};

export const buildFarmerRegistrationDocument = ({
  letterhead,
  photoUrl,
  identity,
  survey,
  accounts = [],
  primaryBankAccountId,
  staffName,
}: BuildFarmerRegistrationDocumentInput): FarmerRegistrationDocumentModel => {
  const consentCapturedAt = formatDocumentTimestamp(identity.consentCapturedAtUtc);
  const consentStatus = identity.consentAccepted ? 'Accepted' : 'Not accepted';
  const consentLine = consentCapturedAt
    ? `Consent: ${consentStatus} · Captured ${consentCapturedAt}`
    : `Consent: ${consentStatus}`;

  return {
    letterhead,
    photoUrl: photoUrl ?? null,
    titleLines: TITLE_LINES,
    instructionLines: INSTRUCTION_LINES,
    sections: buildSections(identity, survey, accounts, primaryBankAccountId),
    consentLine,
    consentStatus,
    signatures: {
      farmer: '',
      fieldStaff: text(staffName),
      authorisedRepresentative: identity.approvedByUserId ? 'FPC Administrator' : '',
    },
    closing: {
      date: consentCapturedAt.slice(0, 11).trim() || todayForDocument(),
      place: text(survey.village) || text(identity.village),
      verificationStatus: text(identity.statusLabel),
      serialNumber: text(identity.serialNo),
      assignedFpc: letterhead.fpcName,
    },
  };
};

/** Falls back to an empty value rather than `undefined` when a section is missing. */
export const isDocumentFieldsSection = (
  section: FarmerDocumentSection,
): section is FarmerDocumentFieldsSection => section.kind === 'fields';
