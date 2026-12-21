import type { FpcDetailsDto, FpcSharePolicyDto, FpcSummaryDto, FpcDocumentDto } from '../../fpc/api/fpcApi';
import type { FarmerDetailDto, FarmerDto } from '../../../shared/api/endpoints/farmers.endpoints';
import type { FarmerSurveyDetailDto, FarmerSurveySummaryDto } from '../../farmer-surveys/api/farmerSurveysApi';
import type {
  ShareCapitalSubscriptionDto,
  ShareholderDetailDto,
  ShareholderNomineeDto,
  ShareholderSummaryDto,
} from '../../shareholders/api/shareholdersApi';
import type { StoreDetailsDto } from '../../stores/types/store.types';
import type {
  BusinessPartnerSummaryDto,
  BuyerPaymentReceiptDto,
  BuyerProfileDto,
  PartnerBankAccountDto,
  SupplierProfileDto,
} from '../../business-partners/types/businessPartner.types';
import type {
  FarmerBankAccountSummaryDto,
  FarmerLedgerEntryDto,
  FarmerWalletBalanceDto,
  PurchaseVoucherDetailDto,
  WithdrawalRequestDto,
} from '../../procurement/types/procurement.types';
import type { SalesOrderDetailDto } from '../../sales/types/sales.types';
import type {
  InputProductDto,
  PurchaseOrderDetailDto,
} from '../../supplier-procurement/types/supplierProcurement.types';
import type {
  FarmerPurchaseDetailDto,
  FarmerSellingPriceConfigDto,
  StoreInputBatchDto,
} from '../../farmer-purchases/types/farmerPurchase.types';
import type {
  CatalogBusinessActivityDto,
  CatalogCommodityDto,
  CatalogSectorDto,
  CommodityTaxConfigDetailDto,
  FpcBusinessCatalogDto,
} from '../../onboarding/api/businessCatalogApi';
import type { OnboardRecordDto } from '../../onboarding/api/fpcInvitationApi';
import type { MemberDocumentDto } from '../../identity/api/identityApi';
import type { LgdLocationOptionDto } from '../../locations/api/locationsApi';

export const DEMO_FPC_ID = 'fpc-demo-1';
export const DEMO_FARMER_ID = 'demo-farmer-1';
export const DEMO_SURVEY_ID = 'demo-survey-1';
export const DEMO_SHAREHOLDER_ID = 'demo-shareholder-1';
export const DEMO_STORE_ID = 'demo-store-1';
export const DEMO_BUYER_ID = 'demo-buyer-1';
export const DEMO_SUPPLIER_ID = 'demo-supplier-1';
export const DEMO_VOUCHER_ID = 'demo-voucher-1';
export const DEMO_SALES_ORDER_ID = 'demo-sales-order-1';
export const DEMO_PO_ID = 'demo-po-1';
export const DEMO_FARMER_PURCHASE_ID = 'demo-farmer-purchase-1';
export const DEMO_INVITATION_ID = '11111111-1111-1111-1111-111111111111';
export const DEMO_FPC_PENDING_ID = '22222222-2222-2222-2222-222222222222';

export const DEMO_TS = '2026-12-19T09:00:00.000Z';

export interface DemoState {
  fpc: FpcDetailsDto;
  pendingFpcDetails: FpcDetailsDto;
  fpcSummaries: FpcSummaryDto[];
  sharePolicy: FpcSharePolicyDto;
  farmers: FarmerDetailDto[];
  surveys: FarmerSurveyDetailDto[];
  shareholders: ShareholderDetailDto[];
  stores: StoreDetailsDto[];
  partnerBanks: PartnerBankAccountDto[];
  buyers: BuyerProfileDto[];
  buyerPaymentsTotal: Record<string, number>;
  buyerReceipts: Record<string, BuyerPaymentReceiptDto[]>;
  suppliers: SupplierProfileDto[];
  vouchers: PurchaseVoucherDetailDto[];
  farmerBalances: Record<string, FarmerWalletBalanceDto>;
  farmerLedgers: Record<string, FarmerLedgerEntryDto[]>;
  farmerWithdrawals: Record<string, WithdrawalRequestDto[]>;
  farmerBankAccounts: Record<string, FarmerBankAccountSummaryDto[]>;
  salesOrders: SalesOrderDetailDto[];
  purchaseOrders: PurchaseOrderDetailDto[];
  inputProducts: InputProductDto[];
  inputProductApprovals: Record<string, string>;
  farmerPricing: FarmerSellingPriceConfigDto[];
  storeBatches: StoreInputBatchDto[];
  farmerPurchases: FarmerPurchaseDetailDto[];
  catalogue: FpcBusinessCatalogDto;
  taxConfigs: CommodityTaxConfigDetailDto[];
  onboardRecords: OnboardRecordDto[];
  invitations: Array<{
    id: string;
    token: string;
    companyName: string;
    nominatedAdmin: string;
    email: string;
    phoneNumber: string;
    status: 'Pending' | 'InProgress' | 'Completed' | 'Expired' | 'Revoked';
    expiresAtUtc: string;
    registrationUrl: string;
    createdAtUtc: string;
  }>;
  memberDocuments: Record<string, MemberDocumentDto[]>;
  states: LgdLocationOptionDto[];
  districts: Record<number, LgdLocationOptionDto[]>;
  villages: Record<number, LgdLocationOptionDto[]>;
}

const sampleDate = '2026-04-01';
const fyStart = '2026-04-01';
const fyEnd = '2027-03-31';

const bankAccounts = (partnerId: string): PartnerBankAccountDto[] => [
  {
    id: `demo-bank-${partnerId}`,
    businessPartnerId: partnerId,
    accountHolderName: 'Sample Business (Demo)',
    bankName: 'Demo State Bank (Sample)',
    ifscCode: 'DEMO0000001',
    branchName: 'Sample Branch',
    accountType: 'Current',
    maskedAccountNumber: 'XXXXXXXX0001',
    accountNumberLastFour: '0001',
    isPrimary: true,
    createdAtUtc: DEMO_TS,
  },
];

const buildPartnerSummary = (
  id: string,
  partnerCode: string,
  businessName: string,
  gstin: string,
  pan: string,
  contactPerson: string,
  roles: Array<'BUYER' | 'SUPPLIER'>
): BusinessPartnerSummaryDto => ({
  id,
  fpcId: DEMO_FPC_ID,
  partnerCode,
  businessName,
  gstin,
  pan,
  contactPerson,
  maskedMobileNumber: 'XXXXXX0001',
  landlineNumber: null,
  email: 'demo.partner@example.invalid',
  address: 'Plot 00, Sample Market Yard',
  stateCode: 21,
  districtCode: 2101,
  state: 'Odisha',
  district: 'Sample District',
  pinCode: '750001',
  status: 'Active',
  roles,
  bankAccounts: bankAccounts(id),
  documents: [],
  createdAtUtc: DEMO_TS,
  lastModifiedAtUtc: DEMO_TS,
});

const farmerBase = (n: number, overrides: Partial<FarmerDetailDto> = {}): FarmerDetailDto => {
  const codes = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  const villages = ['Sample Village A', 'Sample Village B', 'Sample Village A', 'Sample Village C', 'Sample Village B', 'Sample Village A'];
  const id = `demo-farmer-${n}`;
  return {
    id,
    personId: `demo-person-f${n}`,
    memberCode: `DEMO-FRM-000${n}`,
    serialNo: `SER-000${n}`,
    fullName: `Sample Farmer ${codes[n - 1] ?? n}`,
    fatherOrSpouseName: `Sample Guardian ${codes[n - 1] ?? n}`,
    mobileNumber: '0000000000',
    maskedMobileNumber: 'XXXXXX0000',
    maskedAadhaar: 'XXXXXXXX0000',
    aadhaarLastFour: '0000',
    alternateMobileNumber: null,
    dateOfBirth: '1985-01-01',
    gender: 'Male',
    socialCategory: 'General',
    occupation: 'Agriculture',
    state: 'Odisha',
    district: 'Sample District',
    stateCode: 21,
    districtCode: 2101,
    unitName: 'Sample Block',
    blockName: 'Sample Block',
    gramPanchayat: 'Sample Gram Panchayat',
    village: villages[n - 1] ?? 'Sample Village A',
    pinCode: '750001',
    postalAddress: 'Plot 00, Sample Village',
    typeOfFarmer: 'Small Farmer',
    latitude: 20.2961,
    longitude: 85.8245,
    totalLandAcres: 2.5 + n * 0.25,
    shareCount: 10 * n,
    primaryBankAccountId: `demo-farmer-bank-${n}`,
    initialBaselineSurveyId: n === 1 ? DEMO_SURVEY_ID : null,
    consentAccepted: true,
    consentCapturedAtUtc: DEMO_TS,
    status: n === 4 ? 'Draft' : 'Approved',
    isActive: true,
    syncVersion: 1,
    createdAtUtc: DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
    approvedByUserId: n === 4 ? null : 'demo-user-1',
    approvedAtUtc: n === 4 ? null : DEMO_TS,
    rejectionRemarks: null,
    ...overrides,
  };
};

const toFarmerDto = (f: FarmerDetailDto): FarmerDto => ({
  id: f.id,
  personId: f.personId,
  memberCode: f.memberCode,
  fullName: f.fullName,
  fatherOrSpouseName: f.fatherOrSpouseName,
  maskedMobileNumber: f.maskedMobileNumber,
  maskedAadhaar: f.maskedAadhaar,
  aadhaarLastFour: f.aadhaarLastFour,
  village: f.village,
  totalLandAcres: f.totalLandAcres,
  shareCount: f.shareCount,
  status: f.status,
  syncVersion: f.syncVersion,
  createdAtUtc: f.createdAtUtc,
});

const surveyBase = (
  id: string,
  farmer: FarmerDetailDto,
  overrides: Partial<FarmerSurveyDetailDto> = {}
): FarmerSurveyDetailDto => ({
  id,
  fpcId: DEMO_FPC_ID,
  farmerId: farmer.id,
  farmerMemberCode: farmer.memberCode,
  farmerFullName: farmer.fullName,
  maskedAadhaar: farmer.maskedAadhaar,
  surveyKind: 'INITIAL_BASELINE',
  surveyYear: 2026,
  versionNumber: 1,
  isLatestApproved: true,
  sourceSurveyId: null,
  serialNo: farmer.serialNo ?? 'SER-0001',
  state: farmer.state ?? 'Odisha',
  district: farmer.district ?? 'Sample District',
  stateCode: 21,
  districtCode: 2101,
  unitName: farmer.unitName ?? 'Sample Block',
  blockName: farmer.blockName ?? 'Sample Block',
  gramPanchayat: farmer.gramPanchayat ?? 'Sample Gram Panchayat',
  village: farmer.village,
  pinCode: farmer.pinCode ?? '750001',
  farmerType: farmer.typeOfFarmer ?? 'Small Farmer',
  latitude: 20.2961,
  longitude: 85.8245,
  totalLandAcres: farmer.totalLandAcres,
  surveyDate: sampleDate,
  consentAccepted: true,
  consentCapturedAtUtc: DEMO_TS,
  status: 'Approved',
  isLocked: true,
  submittedAtUtc: DEMO_TS,
  approvedAtUtc: DEMO_TS,
  approvedByUserId: 'demo-user-1',
  rejectionRemarks: null,
  landIrrigation: {
    ownLandAcres: farmer.totalLandAcres,
    leasedInAcres: 0.5,
    leasedOutAcres: 0,
    irrigatedAcres: 1.5,
    rainfedAcres: 1.5,
    primaryIrrigationSource: 'Canal',
    secondaryIrrigationSource: 'Borewell',
    soilType: 'Loamy',
    remarks: 'Sample irrigation details (Demo only).',
  },
  crops: [
    {
      season: 'Kharif',
      cropName: 'Sample Paddy',
      variety: 'Demo Variety 1',
      areaAcres: 1.5,
      estimatedYieldQuintals: 30,
      marketableSurplusQuintals: 24,
      remarks: 'Sample crop row.',
    },
  ],
  livestocks: [
    {
      animalType: 'Cattle',
      breed: 'Sample Breed',
      count: 2,
      shedType: 'Cattle shed',
      purpose: 'Dairy',
      isVaccinated: true,
      annualIncomeInr: 24000,
    },
  ],
  plantation: {
    plantationAcres: 0.5,
    primarySpecies: 'Sample Mango',
    treesCount: 25,
    isDripIrrigated: true,
    remarks: 'Sample orchard.',
  },
  aquaculturePond: {
    pondCount: 1,
    waterSurfaceAcres: 0.25,
    fishSpecies: 'Sample Rohu',
    ownershipType: 'Owned',
    annualYieldKg: 150,
    remarks: 'Sample pond.',
  },
  alliedActivities: [
    {
      activityName: 'Sample Poultry',
      involvementLevel: 'Part-time',
      annualIncomeInr: 12000,
      remarks: 'Sample allied activity.',
    },
  ],
  licenses: [
    {
      licenseType: 'Sample Farmer ID',
      licenseNumber: 'DEMO-LIC-0001',
      issuingAuthority: 'Sample Authority',
      issueDate: '2024-04-01',
      expiryDate: '2029-03-31',
      remarks: 'Sample license.',
    },
  ],
  farmEquipments: [
    {
      equipmentName: 'Sample Power Tiller',
      ownershipType: 'Owned',
      quantity: 1,
      purchaseYear: 2023,
      remarks: 'Sample equipment.',
    },
  ],
  produceDetails: [
    {
      produceCriteria: 'Primary',
      produceName: 'Sample Paddy',
      estimatedQuantity: 24,
      quantityUnit: 'Kg',
      saleRate: 22,
      marketBuyerName: 'Sample Buyer One (Demo)',
      treesPlantsCount: null,
    },
  ],
  extensions: [
    {
      extensionType: 'AGROFORESTRY_NTFP',
      payloadJson: JSON.stringify({ treeSpecies: 'Sample Neem', ntfpActivities: 'Sample Mahua collection' }),
      notes: 'Sample agroforestry notes',
    },
    {
      extensionType: 'DAIRY_MILK',
      payloadJson: JSON.stringify({ dairyDetails: 'Two sample milch cattle', estimatedDailyOutput: '8 litres' }),
      notes: 'Sample dairy notes',
    },
  ],
  ...overrides,
});

const surveySummary = (s: FarmerSurveyDetailDto): FarmerSurveySummaryDto => ({
  id: s.id,
  fpcId: s.fpcId,
  farmerId: s.farmerId,
  surveyKind: s.surveyKind,
  surveyYear: s.surveyYear,
  versionNumber: s.versionNumber,
  isLatestApproved: s.isLatestApproved,
  sourceSurveyId: s.sourceSurveyId,
  status: s.status,
  isLocked: s.isLocked,
  totalLandAcres: s.totalLandAcres,
  surveyDate: s.surveyDate,
  approvedAtUtc: s.approvedAtUtc,
  approvedByUserId: s.approvedByUserId,
  farmerMemberCode: s.farmerMemberCode,
  farmerFullName: s.farmerFullName,
  village: s.village,
  createdAtUtc: s.submittedAtUtc ?? DEMO_TS,
});

const buildShareholder = (
  n: number,
  overrides: Partial<ShareholderDetailDto> = {}
): ShareholderDetailDto => {
  const names = ['One', 'Two', 'Three'];
  const shares = 10 * n;
  const face = 100;
  const subscriptionId = `demo-sh-sub-${n}`;
  const paymentStatus = n === 2 ? 'PendingVerification' : 'Verified';
  const status = n === 2 ? 'PendingVerification' : 'Approved';
  const payment = {
    id: `demo-sh-pay-${n}`,
    fpcId: DEMO_FPC_ID,
    shareholderId: `demo-shareholder-${n}`,
    subscriptionId,
    paymentSequence: 1,
    paymentMode: n === 2 ? 'CASH' : 'UPI',
    amount: shares * face,
    upiTransactionRef: n === 2 ? null : `DEMO-UPI-000${n}`,
    cashReceiptNo: n === 2 ? 'DEMO-CASH-0002' : null,
    cashCollectedAtUtc: n === 2 ? DEMO_TS : null,
    collectedByUserId: 'demo-user-1',
    verificationStatus: paymentStatus,
    verifiedByUserId: n === 2 ? null : 'demo-user-1',
    verifiedAtUtc: n === 2 ? null : DEMO_TS,
    verificationRemarks: null,
    subscriptionPaidAmount: shares * face,
    subscriptionTotalAmount: shares * face,
    subscriptionStatus: 'Allotted',
    shareholderIsActive: true,
  };
  const subscription: ShareCapitalSubscriptionDto = {
    id: subscriptionId,
    subscriptionSequence: 1,
    subscriptionType: 'Initial',
    sharesCount: shares,
    appliedMaxShareLimit: 100,
    appliedFaceValuePerShare: face,
    totalSubscriptionAmount: shares * face,
    paidAmount: shares * face,
    status: 'Allotted',
    isLocked: true,
    allottedAtUtc: DEMO_TS,
    payments: [payment],
  };
  const nominee: ShareholderNomineeDto = {
    id: `demo-sh-nom-${n}`,
    fullName: `Sample Nominee ${names[n - 1] ?? n}`,
    relationship: 'Spouse',
    maskedMobileNumber: 'XXXXXX0000',
    dateOfBirth: '1988-01-01',
    gender: 'Female',
    occupation: 'Homemaker',
    maskedAadhaar: 'XXXXXXXX0000',
    aadhaarLastFour: '0000',
    isPrimary: true,
  };
  return {
    id: `demo-shareholder-${n}`,
    fpcId: DEMO_FPC_ID,
    personId: `demo-person-sh${n}`,
    farmerId: n === 1 ? DEMO_FARMER_ID : null,
    farmerCode: n === 1 ? 'DEMO-FRM-0001' : null,
    shareholderCode: `DEMO-SH-000${n}`,
    fullName: `Sample Shareholder ${names[n - 1] ?? n}`,
    fatherOrSpouseName: `Sample Guardian ${names[n - 1] ?? n}`,
    mobileNumber: '0000000000',
    maskedMobileNumber: 'XXXXXX0000',
    maskedAadhaar: 'XXXXXXXX0000',
    aadhaarLastFour: '0000',
    socialCategory: 'General',
    dateOfBirth: '1980-01-01',
    gender: 'Male',
    occupation: 'Agriculture',
    state: 'Odisha',
    district: 'Sample District',
    stateCode: 21,
    districtCode: 2101,
    villageCode: 2101001,
    blockName: 'Sample Block',
    gramPanchayat: 'Sample Gram Panchayat',
    village: 'Sample Village A',
    pinCode: '750001',
    postalAddress: 'Plot 00, Sample Village',
    selectedBankAccountId: `demo-sh-bank-${n}`,
    maskedBankAccountNumber: 'XXXXXXXX0001',
    bankName: 'Demo State Bank (Sample)',
    bankIfsc: 'DEMO0000001',
    totalShares: shares,
    totalShareCapital: shares * face,
    configuredFaceValuePerShare: face,
    configuredMaxSharesPerShareholder: 100,
    consentAccepted: true,
    consentCapturedAtUtc: DEMO_TS,
    status,
    isActive: true,
    submittedAtUtc: DEMO_TS,
    approvedAtUtc: n === 2 ? null : DEMO_TS,
    approvedByUserId: n === 2 ? null : 'demo-user-1',
    rejectionRemarks: null,
    nominees: [nominee],
    subscriptions: [subscription],
    ...overrides,
  };
};

const toShareholderSummary = (s: ShareholderDetailDto): ShareholderSummaryDto => {
  const latestSub = s.subscriptions[0];
  const latestPayment = latestSub?.payments[0];
  return {
    id: s.id,
    fpcId: s.fpcId,
    personId: s.personId,
    farmerId: s.farmerId,
    shareholderCode: s.shareholderCode,
    fullName: s.fullName,
    maskedMobileNumber: s.maskedMobileNumber,
    maskedAadhaar: s.maskedAadhaar,
    village: s.village,
    totalShares: s.totalShares,
    totalShareCapital: s.totalShareCapital,
    status: s.status,
    isActive: s.isActive,
    latestPaymentMode: latestPayment?.paymentMode ?? 'UPI',
    latestPaymentVerificationStatus: latestPayment?.verificationStatus ?? 'PendingVerification',
    latestSubscriptionId: latestSub?.id ?? null,
    createdAtUtc: DEMO_TS,
  };
};

const buildStore = (n: number, overrides: Partial<StoreDetailsDto> = {}): StoreDetailsDto => {
  const names = ['Sample Central Godown (Demo)', 'Sample Retail Outlet (Demo)', 'Sample Collection Centre (Demo)'];
  const types: StoreDetailsDto['storeType'][] = ['Warehouse', 'Retail', 'CollectionCentre'];
  return {
    id: `demo-store-${n}`,
    fpcId: DEMO_FPC_ID,
    fpcName: 'Sample Producer Company Ltd (Demo)',
    fpcCode: 'DEMO-FPC-001',
    storeName: names[n - 1] ?? `Sample Store ${n} (Demo)`,
    storeCode: `DEMO-STR-0${n}`,
    storeType: types[n - 1] ?? 'Warehouse',
    addressLine: `Plot 0${n}, Sample Warehouse Complex`,
    stateCode: 21,
    districtCode: 2101,
    state: 'Odisha',
    district: 'Sample District',
    pinCode: '750001',
    managerName: `Sample Storekeeper ${n}`,
    contactNumber: '0000000000',
    email: `store${n}.demo@example.invalid`,
    openingDate: sampleDate,
    capacityValue: 500 * n,
    capacityUnit: 'MT',
    premisesType: 'Owned',
    status: n === 3 ? 'Inactive' : 'Active',
    totalSales: 125000 * n,
    inventoryItems: 12 * n,
    bankAndKyc: {
      accountHolder: 'Sample Producer Company Ltd (Demo)',
      bankName: 'Demo State Bank (Sample)',
      maskedAccountNumber: 'XXXXXXXX0001',
      ifscCode: 'DEMO0000001',
      maskedIdentityNumber: 'XXXXXXXX0000',
      kycStatus: 'Verified',
    },
    createdAtUtc: DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
    ...overrides,
  };
};

export function createInitialDemoState(): DemoState {
  const fpcDocuments: FpcDocumentDto[] = [
    {
      id: 'demo-doc-inc',
      documentType: 'CertificateOfIncorporation',
      fileName: 'sample-certificate-of-incorporation.pdf',
      expiryDate: null,
      uploadStatus: 'Attached',
      documentSlotKey: 'CertificateOfIncorporation',
      versionNumber: 1,
      isLatest: true,
      uploadedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-doc-pan',
      documentType: 'PanCard',
      fileName: 'sample-company-pan.pdf',
      expiryDate: null,
      uploadStatus: 'Attached',
      documentSlotKey: 'PanCard',
      versionNumber: 1,
      isLatest: true,
      uploadedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-doc-moa',
      documentType: 'MoaAoa',
      fileName: 'sample-moa-aoa.pdf',
      expiryDate: null,
      uploadStatus: 'Attached',
      documentSlotKey: 'MoaAoa',
      versionNumber: 1,
      isLatest: true,
      uploadedAtUtc: DEMO_TS,
    },
  ];

  const registrationDataJson = JSON.stringify({
    step1: {
      legalName: 'Sample Producer Company Ltd (Demo)',
      cin: 'U01100OD2024PTC000001',
      registrationNumber: 'DEMO-FPC-001',
      rocOffice: 'Sample ROC, Odisha',
      dateOfIncorporation: '2024-04-01',
      companyCategory: 'Producer Company under Section 378A of CA 2013',
      farmers: '6',
      employees: '4',
      contactEmail: 'demo.fpc@example.invalid',
      contactMobile: '0000000000',
      website: 'https://demo.example.invalid',
    },
    step2: {
      companyPan: 'DEMOP1234A',
      companyTan: 'DEMO00000A',
      gstin: '21DEMOP1234A1Z0',
      fssaiLicense: 'DEMO-FSSAI-0001',
      seedLicense: 'DEMO-SEED-0001',
      fertilizerLicense: 'DEMO-FERT-0001',
      additionalLicenses: [],
    },
    step3: {
      authorizedCapital: '1000000',
      paidUpCapital: '500000',
      faceValuePerShare: '100',
      annualTurnover: '2500000',
      financialYear: '2025-26',
      shareholders: '3',
      totalEquitySharesAllotted: '300',
      bankAccounts: [
        {
          id: 'bank-1',
          bankName: 'Demo State Bank (Sample)',
          accountNumber: '000000000000',
          ifscCode: 'DEMO0000001',
          branchName: 'Sample Branch',
          bankAddress: 'Sample Bank Road, Demo District',
          accountType: 'Current',
        },
      ],
      otherIncomeSources: ['Sample custom hiring income'],
    },
    step4: {
      directors: [
        {
          id: 'demo-director-1',
          directorKey: 'demo-director-1',
          fullName: 'Sample Director One',
          din: '00000001',
          designation: 'Managing Director',
          gender: 'Male',
          appointmentDate: '2024-04-01',
          dateOfBirth: '1980-01-01',
          mobileNumber: '0000000000',
          email: 'director.demo@example.invalid',
          pan: 'DEMOP0001A',
          socialCategory: 'General',
          activeStatus: 'Active',
        },
        {
          id: 'demo-director-2',
          directorKey: 'demo-director-2',
          fullName: 'Sample Director Two',
          din: '00000002',
          designation: 'Director',
          gender: 'Female',
          appointmentDate: '2024-04-01',
          dateOfBirth: '1985-01-01',
          mobileNumber: '0000000000',
          email: 'director2.demo@example.invalid',
          pan: 'DEMOP0002B',
          socialCategory: 'General',
          activeStatus: 'Active',
        },
      ],
    },
    step5: {
      documentIds: {
        incorporationCertName: 'demo-doc-inc',
        panCertName: 'demo-doc-pan',
        moaAoaDocName: 'demo-doc-moa',
      },
    },
    step6: {
      streetAddress: 'Plot 00, Demo Industrial Park',
      state: 'Odisha',
      district: 'Sample District',
      stateCode: 21,
      districtCode: 2101,
      villageCode: 2101001,
      block: 'Sample Block',
      gramPanchayat: 'Sample Gram Panchayat',
      village: 'Sample Village A',
      pinCode: '750001',
      officeMobile: '0000000000',
      officialEmail: 'demo.fpc@example.invalid',
      latitude: '20.296100',
      longitude: '85.824500',
      coordinateSource: 'Manual',
      coordinatesConfirmed: true,
    },
    step7: {
      sectorIds: ['sector-agri'],
      primaryActivityIds: ['activity-farming'],
      otherActivityIds: ['activity-inputs'],
      commodityIds: ['commodity-paddy', 'commodity-maize'],
      focusedCommodityIds: ['commodity-paddy'],
      commencementDate: '2024-04-01',
      targetFarmers: '100',
      villagesCovered: '5',
      activityScope: 'Sample produce aggregation and input supply.',
    },
  });

  const fpc: FpcDetailsDto = {
    id: DEMO_FPC_ID,
    code: 'DEMO-FPC-001',
    cin: 'U01100OD2024PTC000001',
    name: 'Sample Producer Company Ltd (Demo)',
    pan: 'DEMOP1234A',
    tan: 'DEMO00000A',
    gstin: '21DEMOP1234A1Z0',
    registrationDate: '2024-04-01',
    state: 'Odisha',
    district: 'Sample District',
    stateCode: 21,
    districtCode: 2101,
    villageCode: 2101001,
    pincode: '750001',
    addressLine1: 'Plot 00, Demo Industrial Park',
    addressLine2: 'Sample Block',
    primaryEmail: 'demo.fpc@example.invalid',
    primaryMobile: '0000000000',
    bankName: 'Demo State Bank (Sample)',
    bankAccountNumber: '000000000000',
    bankIfsc: 'DEMO0000001',
    location: 'Sample District, Odisha',
    farmersCount: 4,
    shareholdersCount: 3,
    totalEquitySharesAllotted: 300,
    faceValuePerShare: 100,
    maxSharesPerShareholder: 100,
    status: 'Active',
    statusLabel: 'Active',
    isActive: true,
    createdAtUtc: '2024-04-01T00:00:00.000Z',
    lastModifiedAtUtc: DEMO_TS,
    documents: fpcDocuments,
    registrationDataJson,
    registrationProgressPercentage: 100,
    completedStepsCount: 7,
    canApprove: false,
    canReject: false,
    approvalEligibilityReason: null,
    rejectionEligibilityReason: null,
  };

  const pendingFpcSummary: FpcSummaryDto = {
    id: DEMO_FPC_PENDING_ID,
    code: 'DEMO-FPC-002',
    cin: 'U01100OD2025PTC000002',
    name: 'Sample Valley Producer Company (Demo)',
    district: 'Sample District',
    state: 'Odisha',
    location: 'Sample District, Odisha',
    farmersCount: 2,
    shareholdersCount: 2,
    status: 'Onboarding',
    statusLabel: 'Pending Review',
    isActive: false,
    createdAtUtc: '2025-06-15T00:00:00.000Z',
    registrationProgressPercentage: 100,
    completedStepsCount: 7,
    canApprove: true,
    canReject: true,
    approvalEligibilityReason: null,
    rejectionEligibilityReason: null,
  };

  const fpcSummaries: FpcSummaryDto[] = [
    {
      id: DEMO_FPC_ID,
      code: fpc.code,
      cin: fpc.cin,
      name: fpc.name,
      district: fpc.district,
      state: fpc.state,
      location: fpc.location,
      farmersCount: fpc.farmersCount,
      shareholdersCount: fpc.shareholdersCount,
      status: 'Active',
      statusLabel: 'Active',
      isActive: true,
      createdAtUtc: fpc.createdAtUtc,
      registrationProgressPercentage: 100,
      completedStepsCount: 7,
    },
    pendingFpcSummary,
    {
      id: '33333333-3333-3333-3333-333333333333',
      code: 'DEMO-FPC-003',
      cin: 'U01100JH2025PTC000003',
      name: 'Sample Hills Producer Company (Demo)',
      district: 'Sample East District',
      state: 'Jharkhand',
      location: 'Sample East District, Jharkhand',
      farmersCount: 5,
      shareholdersCount: 2,
      status: 'Active',
      statusLabel: 'Active',
      isActive: true,
      createdAtUtc: '2025-02-10T00:00:00.000Z',
      registrationProgressPercentage: 100,
      completedStepsCount: 7,
    },
  ];

  const pendingFpcDetails: FpcDetailsDto = {
    ...fpc,
    id: DEMO_FPC_PENDING_ID,
    code: pendingFpcSummary.code,
    cin: pendingFpcSummary.cin,
    name: pendingFpcSummary.name,
    primaryEmail: 'pending.fpc@example.invalid',
    status: 'Onboarding',
    statusLabel: 'Pending Review',
    isActive: false,
    canApprove: true,
    canReject: true,
    documents: fpcDocuments.map((d) => ({ ...d, id: `${d.id}-pending` })),
    createdAtUtc: pendingFpcSummary.createdAtUtc,
  };

  const farmers: FarmerDetailDto[] = [
    farmerBase(1),
    farmerBase(2),
    farmerBase(3),
    farmerBase(4, { status: 'Draft', isActive: false, approvedAtUtc: null, approvedByUserId: null }),
  ];

  const surveys: FarmerSurveyDetailDto[] = [
    surveyBase(DEMO_SURVEY_ID, farmers[0]),
    surveyBase('demo-survey-2', farmers[1], {
      surveyKind: 'ANNUAL_SURVEY',
      surveyYear: 2026,
      status: 'Draft',
      isLocked: false,
      isLatestApproved: false,
      approvedAtUtc: null,
      approvedByUserId: null,
      consentAccepted: false,
    }),
  ];

  const shareholders = [buildShareholder(1), buildShareholder(2), buildShareholder(3)];

  const stores = [buildStore(1), buildStore(2), buildStore(3)];

  const buyerPartner = buildPartnerSummary(
    'demo-partner-b1',
    'DEMO-PTR-0001',
    'Sample Buyer One (Demo)',
    '21DEMOB0001A1Z0',
    'DEMOB0001A',
    'Sample Buyer Contact',
    ['BUYER']
  );
  const buyerPartner2 = buildPartnerSummary(
    'demo-partner-b2',
    'DEMO-PTR-0002',
    'Sample Processor Two (Demo)',
    '20DEMOB0002B1Z0',
    'DEMOB0002B',
    'Sample Processor Contact',
    ['BUYER']
  );

  const buyers: BuyerProfileDto[] = [
    {
      id: DEMO_BUYER_ID,
      businessPartnerId: buyerPartner.id,
      fpcId: DEMO_FPC_ID,
      buyerCode: 'DEMO-BUY-0001',
      buyerType: 'Wholesaler',
      creditLimit: 200000,
      paymentTermsDays: 30,
      status: 'Active',
      partner: buyerPartner,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-buyer-2',
      businessPartnerId: buyerPartner2.id,
      fpcId: DEMO_FPC_ID,
      buyerCode: 'DEMO-BUY-0002',
      buyerType: 'Processor',
      creditLimit: 150000,
      paymentTermsDays: 15,
      status: 'Active',
      partner: buyerPartner2,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
  ];

  const supplierPartner = buildPartnerSummary(
    'demo-partner-s1',
    'DEMO-PTR-0101',
    'Sample Agro Seeds Co. (Demo)',
    '21DEMOS0001A1Z0',
    'DEMOS0001A',
    'Sample Vendor A',
    ['SUPPLIER']
  );
  const supplierPartner2 = buildPartnerSummary(
    'demo-partner-s2',
    'DEMO-PTR-0102',
    'Sample Crop Nutrients (Demo)',
    '20DEMOS0002B1Z0',
    'DEMOS0002B',
    'Sample Vendor B',
    ['SUPPLIER']
  );

  const suppliers: SupplierProfileDto[] = [
    {
      id: DEMO_SUPPLIER_ID,
      businessPartnerId: supplierPartner.id,
      fpcId: DEMO_FPC_ID,
      supplierCode: 'DEMO-SUP-0001',
      supplierCategory: 'Seed',
      paymentTermsDays: 15,
      status: 'Active',
      partner: supplierPartner,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-supplier-2',
      businessPartnerId: supplierPartner2.id,
      fpcId: DEMO_FPC_ID,
      supplierCode: 'DEMO-SUP-0002',
      supplierCategory: 'Fertiliser',
      paymentTermsDays: 30,
      status: 'Active',
      partner: supplierPartner2,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
  ];

  const farmerBalances: Record<string, FarmerWalletBalanceDto> = {};
  const farmerLedgers: Record<string, FarmerLedgerEntryDto[]> = {};
  const farmerWithdrawals: Record<string, WithdrawalRequestDto[]> = {};
  const farmerBankAccounts: Record<string, FarmerBankAccountSummaryDto[]> = {};
  for (const f of farmers) {
    farmerBalances[f.id] = {
      farmerId: f.id,
      farmerMemberCode: f.memberCode,
      farmerFullName: f.fullName,
      postedBalance: 18500,
      activeHolds: 2000,
      availableBalance: 16500,
      approvedPurchasesCount: 2,
      pendingSettlementsCount: 0,
    };
    farmerLedgers[f.id] = [
      {
        id: `demo-ledger-${f.id}-1`,
        entryDate: '2026-04-05',
        referenceType: 'PurchaseVoucher',
        referenceId: DEMO_VOUCHER_ID,
        entryType: 'Credit',
        description: 'Sample paddy purchase voucher (Demo)',
        creditAmount: 18500,
        debitAmount: 0,
        runningBalance: 18500,
        postedAtUtc: DEMO_TS,
      },
    ];
    farmerWithdrawals[f.id] = [
      {
        id: `demo-withdrawal-${f.id}-1`,
        requestNumber: 'DEMO-WD-0001',
        farmerId: f.id,
        farmerBankAccountId: f.primaryBankAccountId ?? `demo-farmer-bank-${f.id}`,
        maskedBankAccount: 'XXXXXXXX0001',
        bankName: 'Demo State Bank (Sample)',
        amount: 2000,
        approvalStatus: 'Pending',
        paymentStatus: 'Pending',
        utrReferenceNumber: null,
        requestedAtUtc: DEMO_TS,
        paidAtUtc: null,
        rejectionRemarks: null,
      },
    ];
    farmerBankAccounts[f.id] = [
      {
        id: f.primaryBankAccountId ?? `demo-farmer-bank-${f.id}`,
        accountHolderName: f.fullName,
        maskedAccountNumber: 'XXXXXXXX0001',
        ifscCode: 'DEMO0000001',
        bankName: 'Demo State Bank (Sample)',
        branchName: 'Sample Branch',
        accountType: 'Savings',
        isPrimary: true,
        isVerified: true,
        verifiedAtUtc: DEMO_TS,
      },
    ];
  }

  const vouchers: PurchaseVoucherDetailDto[] = [
    {
      id: DEMO_VOUCHER_ID,
      fpcId: DEMO_FPC_ID,
      voucherNumber: 'DEMO-PV-2026-0001',
      financialYear: '2026-27',
      farmerId: farmers[0].id,
      farmerName: farmers[0].fullName,
      farmerMemberCode: farmers[0].memberCode,
      purchaseDate: sampleDate,
      paymentMethod: 'FarmerWallet',
      subtotalAmount: 17500,
      totalGstAmount: 0,
      grandTotalAmount: 17500,
      amountInWords: 'Rupees Seventeen Thousand Five Hundred Only (Sample)',
      totalQuantityKg: 500,
      status: 'PendingApproval',
      settlementStatus: 'Pending',
      hasUnconfiguredTax: false,
      rejectionRemarks: null,
      submittedAtUtc: DEMO_TS,
      approvedAtUtc: null,
      createdAtUtc: DEMO_TS,
      lines: [
        {
          id: 'demo-voucher-line-1',
          lineNumber: 1,
          commodityId: 'commodity-paddy',
          commodityName: 'Sample Paddy',
          storeId: DEMO_STORE_ID,
          storeCode: 'DEMO-STR-01',
          storeName: stores[0].storeName,
          enteredQuantity: 500,
          enteredUnit: 'Kg',
          normalizedQuantityKg: 500,
          unitRate: 35,
          taxableAmount: 17500,
          gstRatePercent: 0,
          gstRateConfigured: true,
          gstAmount: 0,
          lineTotalAmount: 17500,
          commodityCategory: 'Cereals',
        },
      ],
      settlement: null,
      farmerAddress: 'Plot 00, Sample Village, Sample District, Odisha',
      farmerMobile: '0000000000',
      farmerBankName: 'Demo State Bank (Sample)',
      farmerMaskedAccount: 'XXXXXXXX0001',
      farmerIfsc: 'DEMO0000001',
      fpcName: fpc.name,
      fpcCin: fpc.cin,
      fpcGstin: fpc.gstin,
      fpcPan: fpc.pan,
      fpcAddress: 'Plot 00, Demo Industrial Park, Sample District, Odisha - 750001',
      fpcEmail: fpc.primaryEmail,
      fpcPhone: fpc.primaryMobile,
    },
  ];

  const product1: InputProductDto = {
    id: 'demo-input-1',
    commodityId: 'commodity-paddy',
    name: 'Sample Hybrid Paddy Seed',
    category: 'Seeds',
    packDescription: '25 kg bag',
    unit: 'bag',
    sku: 'DEMO-INP-0001',
    isActive: true,
    supplierLinks: [
      {
        id: 'demo-link-1',
        supplierId: DEMO_SUPPLIER_ID,
        supplierCode: 'DEMO-SUP-0001',
        supplierName: 'Sample Agro Seeds Co. (Demo)',
        supplierSku: 'DEMO-SKU-001',
        unitPrice: 1200,
        isPreferred: true,
      },
    ],
    batches: [
      {
        id: 'demo-batch-1',
        batchNumber: 'DEMO-BATCH-001',
        expiryDate: '2027-06-30',
        availableQuantity: 40,
        supplierId: DEMO_SUPPLIER_ID,
        supplierName: 'Sample Agro Seeds Co. (Demo)',
        reservedQuantity: 0,
        availableToOrderQuantity: 40,
      },
    ],
    createdAtUtc: DEMO_TS,
    commodityCode: 'DEMO-COMM-PADDY',
    commodityName: 'Sample Paddy',
    commodityItemKind: 'PRODUCE',
    gstConfigured: true,
    cgstRatePercent: 0,
    sgstRatePercent: 0,
    igstRatePercent: 0,
    isBatchTracked: true,
    isExpiryTracked: true,
    isManufacturingDateTracked: false,
  };

  const product2: InputProductDto = {
    id: 'demo-input-2',
    commodityId: 'commodity-dap',
    name: 'Sample DAP Fertiliser',
    category: 'Fertiliser',
    packDescription: '50 kg bag',
    unit: 'bag',
    sku: 'DEMO-INP-0002',
    isActive: true,
    supplierLinks: [
      {
        id: 'demo-link-2',
        supplierId: 'demo-supplier-2',
        supplierCode: 'DEMO-SUP-0002',
        supplierName: 'Sample Crop Nutrients (Demo)',
        supplierSku: 'DEMO-SKU-002',
        unitPrice: 1350,
        isPreferred: true,
      },
    ],
    batches: [
      {
        id: 'demo-batch-2',
        batchNumber: 'DEMO-BATCH-002',
        expiryDate: '2028-03-31',
        availableQuantity: 60,
        supplierId: 'demo-supplier-2',
        supplierName: 'Sample Crop Nutrients (Demo)',
        reservedQuantity: 0,
        availableToOrderQuantity: 60,
      },
    ],
    createdAtUtc: DEMO_TS,
    commodityCode: 'DEMO-COMM-DAP',
    commodityName: 'Sample DAP',
    commodityItemKind: 'INPUT_SUPPLY',
    gstConfigured: true,
    cgstRatePercent: 2.5,
    sgstRatePercent: 2.5,
    igstRatePercent: 5,
    isBatchTracked: true,
    isExpiryTracked: true,
    isManufacturingDateTracked: false,
  };

  const inputProducts = [product1, product2];

  const purchaseOrders: PurchaseOrderDetailDto[] = [
    {
      id: DEMO_PO_ID,
      poNumber: 'DEMO-PO-2026-0001',
      financialYear: '2026-27',
      status: 'PendingDelivery',
      orderDate: sampleDate,
      expectedDeliveryDate: '2026-04-20',
      subtotalAmount: 12000,
      gstAmount: 600,
      grandTotalAmount: 12600,
      grandTotalInWords: 'Rupees Twelve Thousand Six Hundred Only (Sample)',
      remarks: 'Sample demo purchase order.',
      hasUnconfiguredTaxWarning: false,
      supplier: {
        id: DEMO_SUPPLIER_ID,
        code: 'DEMO-SUP-0001',
        name: 'Sample Agro Seeds Co. (Demo)',
        gstin: '21DEMOS0001A1Z0',
        contactPerson: 'Sample Vendor A',
        phone: '0000000000',
        address: 'Plot 00, Sample Market Yard, Odisha',
        paymentTermsDays: 15,
      },
      store: {
        id: DEMO_STORE_ID,
        code: 'DEMO-STR-01',
        name: stores[0].storeName,
        location: 'Sample District, Odisha',
        address: 'Plot 01, Sample Warehouse Complex',
        managerName: 'Sample Storekeeper 1',
        contactPhone: '0000000000',
      },
      lines: [
        {
          id: 'demo-po-line-1',
          inputProductId: 'demo-input-1',
          productName: 'Sample Hybrid Paddy Seed',
          category: 'Seeds',
          packDescription: '25 kg bag',
          quantity: 10,
          unit: 'bag',
          unitPrice: 1200,
          gstPercentage: 5,
          taxableAmount: 12000,
          gstAmount: 600,
          lineTotalAmount: 12600,
          receivedQuantity: 0,
          remainingQuantity: 10,
          displayOrder: 1,
          cgstRatePercent: 2.5,
          cgstAmount: 300,
          sgstRatePercent: 2.5,
          sgstAmount: 300,
          igstRatePercent: 5,
          igstAmount: 0,
          acceptedQuantity: 0,
          rejectedQuantity: 0,
        },
      ],
      receipts: [],
      createdAtUtc: DEMO_TS,
      createdByUserId: 'demo-user-1',
      supplyType: 'IntraState',
      supplierStateCode: 21,
      placeOfSupplyStateCode: 21,
      cancelledAtUtc: null,
      cancelledByUserId: null,
      cancellationReason: null,
    },
  ];

  const salesOrder: SalesOrderDetailDto = {
    id: DEMO_SALES_ORDER_ID,
    orderNumber: 'DEMO-SO-2026-0001',
    financialYear: '2026-27',
    buyerId: DEMO_BUYER_ID,
    buyerNameSnapshot: buyerPartner.businessName,
    buyerCodeSnapshot: 'DEMO-BUY-0001',
    buyerGstinSnapshot: buyerPartner.gstin,
    buyerAddressSnapshot: 'Plot 00, Sample Market Yard, Sample District, Odisha',
    buyerBusinessTypeSnapshot: 'Wholesaler',
    buyerContactPersonSnapshot: 'Sample Buyer Contact',
    buyerMobileSnapshot: '0000000000',
    buyerCreditLimitSnapshot: 200000,
    buyerReference: 'DEMO-BUY-REF-0001',
    dispatchStoreId: DEMO_STORE_ID,
    dispatchStoreCodeSnapshot: 'DEMO-STR-01',
    dispatchStoreNameSnapshot: stores[0].storeName,
    orderDate: sampleDate,
    paymentTermsDays: 30,
    dueDate: '2026-05-01',
    remarks: 'Sample demo sales order.',
    status: 'Draft',
    subtotalAmount: 17500,
    totalGstAmount: 0,
    grandTotalAmount: 17500,
    grandTotalInWords: 'Rupees Seventeen Thousand Five Hundred Only (Sample)',
    creditLimitExceededWarning: false,
    creditExposureAmount: 17500,
    creditExcessAmount: 0,
    duplicateBuyerRefWarning: false,
    hasUnconfiguredTaxWarning: false,
    submittedAtUtc: null,
    createdAtUtc: DEMO_TS,
    lines: [
      {
        id: 'demo-so-line-1',
        commodityId: 'commodity-paddy',
        salesProductSkuId: 'demo-sku-1',
        productNameSnapshot: 'Sample Paddy',
        skuSnapshot: 'DEMO-SKU-PADDY',
        gradeLabelSnapshot: 'Grade A',
        baseRateUnitSnapshot: 'Kg',
        baseSellingRateSnapshot: 35,
        enteredQuantity: 500,
        enteredUnit: 'Kg',
        baseQuantityKg: 500,
        unitRate: 35,
        taxableAmount: 17500,
        gstRatePercent: 0,
        gstAmount: 0,
        lineTotalAmount: 17500,
        lineStatus: 'Confirmed',
        displayOrder: 1,
      },
    ],
  };

  const storeBatches: StoreInputBatchDto[] = [
    {
      id: 'demo-store-batch-1',
      storeId: DEMO_STORE_ID,
      storeName: stores[0].storeName,
      inputProductId: 'demo-input-1',
      productName: product1.name,
      sku: product1.sku,
      commodityId: product1.commodityId,
      unit: product1.unit,
      batchNumber: 'DEMO-BATCH-001',
      expiryDate: '2027-06-30',
      sourceInputProductBatchId: 'demo-batch-1',
      sourceGoodsReceiptId: null,
      receivedQuantity: 50,
      issuedQuantity: 10,
      returnedSaleableQuantity: 0,
      remainingQuantity: 40,
      isActive: true,
      isExpired: false,
      createdAtUtc: DEMO_TS,
    },
    {
      id: 'demo-store-batch-2',
      storeId: DEMO_STORE_ID,
      storeName: stores[0].storeName,
      inputProductId: 'demo-input-2',
      productName: product2.name,
      sku: product2.sku,
      commodityId: product2.commodityId,
      unit: product2.unit,
      batchNumber: 'DEMO-BATCH-002',
      expiryDate: '2027-01-31',
      sourceInputProductBatchId: 'demo-batch-2',
      sourceGoodsReceiptId: null,
      receivedQuantity: 60,
      issuedQuantity: 0,
      returnedSaleableQuantity: 0,
      remainingQuantity: 60,
      isActive: true,
      isExpired: false,
      createdAtUtc: DEMO_TS,
    },
  ];

  const farmerPricing: FarmerSellingPriceConfigDto[] = [
    {
      id: 'demo-price-1',
      inputProductId: 'demo-input-1',
      productName: product1.name,
      sku: product1.sku,
      category: product1.category,
      unit: product1.unit,
      storeId: null,
      storeName: null,
      pricingMethod: 'Manual',
      manualInclusivePrice: 1260,
      benchmarkCostPrice: null,
      costBasisSource: null,
      marginPercent: null,
      effectiveInclusivePrice: 1260,
      effectiveFromDate: fyStart,
      effectiveToDate: null,
      isActive: true,
      updatedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-price-2',
      inputProductId: 'demo-input-2',
      productName: product2.name,
      sku: product2.sku,
      category: product2.category,
      unit: product2.unit,
      storeId: DEMO_STORE_ID,
      storeName: stores[0].storeName,
      pricingMethod: 'MarginPercentage',
      manualInclusivePrice: null,
      benchmarkCostPrice: 1350,
      costBasisSource: 'Supplier invoice (Sample)',
      marginPercent: 10,
      effectiveInclusivePrice: 1485,
      effectiveFromDate: fyStart,
      effectiveToDate: null,
      isActive: true,
      updatedAtUtc: DEMO_TS,
    },
  ];

  const inputProductApprovals: Record<string, string> = {
    'demo-input-1': 'Approved',
    'demo-input-2': 'Approved',
  };

  const farmerPurchase: FarmerPurchaseDetailDto = {
    id: DEMO_FARMER_PURCHASE_ID,
    transactionNumber: 'DEMO-FP-2026-0001',
    receiptNumber: 'DEMO-FP-RCPT-0001',
    financialYear: '2026-27',
    transactionDate: sampleDate,
    issuedAtUtc: DEMO_TS,
    status: 'Issued',
    paymentStatus: 'Paid',
    paymentMethod: 'Cash',
    paymentReference: null,
    subtotalAmount: 1260,
    gstAmount: 0,
    grandTotalAmount: 1260,
    grandTotalInWords: 'Rupees One Thousand Two Hundred Sixty Only (Sample)',
    remarks: 'Sample farmer input purchase.',
    hasUnconfiguredTaxWarning: false,
    supplyType: 'IntraState',
    farmer: {
      id: farmers[0].id,
      memberCode: farmers[0].memberCode,
      fullName: farmers[0].fullName,
      mobileNumber: '0000000000',
      village: farmers[0].village,
      district: 'Sample District',
      state: 'Odisha',
      address: 'Plot 00, Sample Village, Sample District, Odisha',
    },
    store: {
      id: DEMO_STORE_ID,
      code: 'DEMO-STR-01',
      name: stores[0].storeName,
      address: 'Plot 01, Sample Warehouse Complex',
      managerName: 'Sample Storekeeper 1',
      contactPhone: '0000000000',
    },
    issuedBy: { userId: 'demo-user-1', displayName: 'Sample FPC Admin (Demo)' },
    lines: [
      {
        id: 'demo-fp-line-1',
        inputProductId: 'demo-input-1',
        productName: product1.name,
        sku: product1.sku,
        category: product1.category,
        packDescription: product1.packDescription,
        quantity: 1,
        unit: product1.unit,
        unitPrice: 1260,
        gstRatePercent: 0,
        gstConfigured: true,
        cgstRatePercent: 0,
        cgstAmount: 0,
        sgstRatePercent: 0,
        sgstAmount: 0,
        igstRatePercent: 0,
        igstAmount: 0,
        taxableAmount: 1260,
        gstAmount: 0,
        lineTotalAmount: 1260,
        displayOrder: 1,
        inclusiveUnitPrice: 1260,
        returnedQuantity: 0,
        batchAllocations: [
          {
            id: 'demo-fp-batch-alloc-1',
            storeInputBatchId: 'demo-store-batch-1',
            batchNumber: 'DEMO-BATCH-001',
            expiryDate: '2027-06-30',
            allocatedQuantity: 1,
            returnedQuantity: 0,
            remainingReturnableQuantity: 1,
          },
        ],
      },
    ],
    payment: {
      id: 'demo-fp-payment-1',
      method: 'Cash',
      amount: 1260,
      reference: null,
      collectedAtUtc: DEMO_TS,
      collectedByUserId: 'demo-user-1',
    },
    walletOpeningBalance: 18500,
    walletDebitAmount: 0,
    walletClosingBalance: 18500,
    reversedSubtotalAmount: 0,
    reversedGstAmount: 0,
    reversedTotalAmount: 0,
    cancelledAtUtc: null,
    lastReversedAtUtc: null,
    cancellationWindowEndsAtUtc: '2026-04-02T09:00:00.000Z',
    canCancel: true,
    reversals: [],
  };

  const sectors: CatalogSectorDto[] = [
    {
      id: 'sector-agri',
      code: 'DEMO-SEC-AGRI',
      name: 'Sample Agriculture & Allied',
      description: 'Sample sector for demo (fictional).',
      isCoreSector: true,
      displayOrder: 1,
      isActive: true,
      commodityIds: ['commodity-paddy', 'commodity-maize'],
    },
  ];
  const activities: CatalogBusinessActivityDto[] = [
    {
      id: 'activity-farming',
      code: 'DEMO-ACT-FARM',
      name: 'Sample Crop Farming',
      categoryGroup: 'Crop & Horticulture',
      defaultSectorId: 'sector-agri',
      defaultSectorName: 'Sample Agriculture & Allied',
      canBePrimary: true,
      canBeOther: false,
      isServiceActivity: false,
      legacyAliases: ['Sample farming'],
      recommendedCommodityIds: ['commodity-paddy'],
      otherCommodityIds: [],
      displayOrder: 1,
      isActive: true,
    },
    {
      id: 'activity-inputs',
      code: 'DEMO-ACT-INPUT',
      name: 'Sample Input Supply',
      categoryGroup: 'Agri Services',
      defaultSectorId: 'sector-agri',
      defaultSectorName: 'Sample Agriculture & Allied',
      canBePrimary: false,
      canBeOther: true,
      isServiceActivity: true,
      legacyAliases: ['Sample input supply'],
      recommendedCommodityIds: ['commodity-dap'],
      otherCommodityIds: [],
      displayOrder: 2,
      isActive: true,
    },
  ];
  const commodities: CatalogCommodityDto[] = [
    {
      id: 'commodity-paddy',
      code: 'DEMO-COMM-PADDY',
      exactName: 'Sample Paddy',
      displayName: 'Sample Paddy (Demo)',
      normalizedName: 'sample paddy',
      primarySectorId: 'sector-agri',
      primarySectorName: 'Sample Agriculture & Allied',
      sectorIds: ['sector-agri'],
      businessActivityIds: ['activity-farming'],
      itemKind: 'PRODUCE',
      legacyAliases: ['Sample Dhan'],
      displayOrder: 1,
      isActive: true,
    },
    {
      id: 'commodity-maize',
      code: 'DEMO-COMM-MAIZE',
      exactName: 'Sample Maize',
      displayName: 'Sample Maize (Demo)',
      normalizedName: 'sample maize',
      primarySectorId: 'sector-agri',
      primarySectorName: 'Sample Agriculture & Allied',
      sectorIds: ['sector-agri'],
      businessActivityIds: ['activity-farming'],
      itemKind: 'PRODUCE',
      legacyAliases: ['Sample Makka'],
      displayOrder: 2,
      isActive: true,
    },
    {
      id: 'commodity-dap',
      code: 'DEMO-COMM-DAP',
      exactName: 'Sample DAP',
      displayName: 'Sample DAP (Demo)',
      normalizedName: 'sample dap',
      primarySectorId: 'sector-agri',
      primarySectorName: 'Sample Agriculture & Allied',
      sectorIds: ['sector-agri'],
      businessActivityIds: ['activity-inputs'],
      itemKind: 'INPUT_SUPPLY',
      legacyAliases: ['Sample DAP fertiliser'],
      displayOrder: 3,
      isActive: true,
    },
  ];
  const catalogue: FpcBusinessCatalogDto = {
    catalogVersion: 'demo-v1',
    sectors,
    activities,
    commodities,
  };

  const taxConfigs: CommodityTaxConfigDetailDto[] = [
    {
      id: 'demo-tax-1',
      commodityId: 'commodity-paddy',
      commodityCode: 'DEMO-COMM-PADDY',
      commodityName: 'Sample Paddy (Demo)',
      itemKind: 'PRODUCE',
      cgstRatePercent: 0,
      sgstRatePercent: 0,
      igstRatePercent: 0,
      combinedIntraRatePercent: 0,
      effectiveFromDate: fyStart,
      effectiveToDate: null,
      isActive: true,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
    {
      id: 'demo-tax-2',
      commodityId: 'commodity-dap',
      commodityCode: 'DEMO-COMM-DAP',
      commodityName: 'Sample DAP (Demo)',
      itemKind: 'INPUT_SUPPLY',
      cgstRatePercent: 2.5,
      sgstRatePercent: 2.5,
      igstRatePercent: 5,
      combinedIntraRatePercent: 5,
      effectiveFromDate: fyStart,
      effectiveToDate: fyEnd,
      isActive: true,
      createdAtUtc: DEMO_TS,
      lastModifiedAtUtc: DEMO_TS,
    },
  ];

  const onboardRecords: OnboardRecordDto[] = [
    {
      id: DEMO_FPC_ID,
      recordType: 'fpc',
      fpcId: DEMO_FPC_ID,
      invitationId: null,
      cin: fpc.cin,
      token: null,
      name: fpc.name,
      location: fpc.location,
      state: fpc.state,
      district: fpc.district,
      farmers: fpc.farmersCount,
      shareholders: fpc.shareholdersCount,
      status: 'Active',
      statusLabel: 'Active',
      createdAtUtc: fpc.createdAtUtc,
    },
    {
      id: DEMO_FPC_PENDING_ID,
      recordType: 'fpc',
      fpcId: DEMO_FPC_PENDING_ID,
      invitationId: null,
      cin: pendingFpcSummary.cin,
      token: null,
      name: pendingFpcSummary.name,
      location: pendingFpcSummary.location,
      state: pendingFpcSummary.state,
      district: pendingFpcSummary.district,
      farmers: pendingFpcSummary.farmersCount,
      shareholders: pendingFpcSummary.shareholdersCount,
      status: 'Onboarding',
      statusLabel: 'Pending Review',
      createdAtUtc: pendingFpcSummary.createdAtUtc,
    },
    {
      id: DEMO_INVITATION_ID,
      recordType: 'invitation',
      fpcId: null,
      invitationId: DEMO_INVITATION_ID,
      cin: null,
      token: 'DEMO-INVITE-TOKEN-0001',
      name: 'Sample Invited FPC (Demo)',
      location: 'Sample Block, Odisha',
      state: 'Odisha',
      district: 'Sample District',
      farmers: 0,
      shareholders: 0,
      status: 'Pending',
      statusLabel: 'Invitation Pending',
      createdAtUtc: DEMO_TS,
    },
  ];

  const invitations = [
    {
      id: DEMO_INVITATION_ID,
      token: 'DEMO-INVITE-TOKEN-0001',
      companyName: 'Sample Invited FPC (Demo)',
      nominatedAdmin: 'Sample Nominated Admin',
      email: 'invited.admin@example.invalid',
      phoneNumber: '0000000000',
      status: 'Pending' as const,
      expiresAtUtc: '2027-01-31T00:00:00.000Z',
      registrationUrl: 'https://demo.example.invalid/register/sample-token',
      createdAtUtc: DEMO_TS,
    },
  ];

  return {
    fpc: { ...fpc, documents: fpcDocuments },
    pendingFpcDetails,
    fpcSummaries,
    sharePolicy: {
      fpcId: DEMO_FPC_ID,
      faceValuePerShare: 100,
      maxSharesPerShareholder: 100,
      isConfigured: true,
      lastModifiedAtUtc: DEMO_TS,
    },
    farmers,
    surveys,
    shareholders,
    stores,
    partnerBanks: [...buyerPartner.bankAccounts, ...supplierPartner.bankAccounts],
    buyers,
    buyerPaymentsTotal: {},
    buyerReceipts: {},
    suppliers,
    vouchers,
    farmerBalances,
    farmerLedgers,
    farmerWithdrawals,
    farmerBankAccounts,
    salesOrders: [salesOrder],
    purchaseOrders,
    inputProducts,
    inputProductApprovals,
    farmerPricing,
    storeBatches,
    farmerPurchases: [farmerPurchase],
    catalogue,
    taxConfigs,
    onboardRecords,
    invitations,
    memberDocuments: {},
    states: [
      { code: 21, name: 'Odisha' },
      { code: 20, name: 'Jharkhand' },
      { code: 27, name: 'Maharashtra' },
      { code: 19, name: 'West Bengal' },
      { code: 10, name: 'Bihar' },
    ],
    districts: {
      21: [
        { code: 2101, name: 'Sample District' },
        { code: 2102, name: 'Sample East District' },
      ],
      20: [{ code: 2001, name: 'Sample East District' }],
      27: [{ code: 2701, name: 'Sample West District' }],
      19: [{ code: 1901, name: 'Sample North District' }],
      10: [{ code: 1001, name: 'Sample South District' }],
    },
    villages: {
      2101: [
        { code: 2101001, name: 'Sample Village A' },
        { code: 2101002, name: 'Sample Village B' },
        { code: 2101003, name: 'Sample Village C' },
      ],
      2102: [{ code: 2102001, name: 'Sample Village D' }],
    },
  };
}

export { toFarmerDto, surveySummary, toShareholderSummary, buildStore, bankAccounts, farmerBase, surveyBase, buildShareholder };
