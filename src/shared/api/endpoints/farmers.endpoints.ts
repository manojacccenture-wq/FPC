import { buildUrl, encodeSegment } from '../utils/urlBuilder';

export interface FarmerDto {
  id: string;
  personId?: string | null;
  memberCode: string;
  fullName: string;
  fatherOrSpouseName: string;
  maskedMobileNumber: string;
  maskedAadhaar: string;
  aadhaarLastFour: string;
  village: string;
  totalLandAcres: number;
  shareCount: number;
  status: string;
  syncVersion: number;
  createdAtUtc: string;
}

export interface CreateFarmerRequestDto {
  memberCode: string;
  fullName: string;
  fatherOrSpouseName?: string | null;
  mobileNumber: string;
  aadhaarNumber?: string | null;
  aadhaarLastFour?: string | null;
  village: string;
  totalLandAcres: number;
  shareCount: number;
}

export interface RevealAadhaarRequestDto {
  reason: string;
}

export interface RevealAadhaarResponseDto {
  farmerId: string;
  personId: string;
  aadhaarNumber: string;
  maskedAadhaar: string;
  revealedAtUtc: string;
}

export interface FarmerDetailDto {
  id: string;
  personId?: string | null;
  memberCode: string;
  serialNo?: string | null;
  fullName: string;
  fatherOrSpouseName: string;
  mobileNumber: string;
  maskedMobileNumber: string;
  maskedAadhaar: string;
  aadhaarLastFour: string;
  alternateMobileNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  socialCategory?: string | null;
  occupation?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  unitName?: string | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village: string;
  pinCode?: string | null;
  postalAddress?: string | null;
  typeOfFarmer?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalLandAcres: number;
  shareCount: number;
  primaryBankAccountId?: string | null;
  initialBaselineSurveyId?: string | null;
  consentAccepted: boolean;
  consentCapturedAtUtc?: string | null;
  status: string;
  isActive: boolean;
  syncVersion: number;
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
  approvedByUserId?: string | null;
  approvedAtUtc?: string | null;
  rejectionRemarks?: string | null;
}

export interface SaveFarmerDraftRequestDto {
  personId?: string | null;
  memberCode?: string | null;
  serialNo?: string | null;
  fullName: string;
  fatherOrSpouseName?: string | null;
  mobileNumber: string;
  alternateMobileNumber?: string | null;
  aadhaarNumber?: string | null;
  aadhaarLastFour?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  socialCategory?: string | null;
  occupation?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  unitName?: string | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village: string;
  pinCode?: string | null;
  postalAddress?: string | null;
  typeOfFarmer?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalLandAcres: number;
  shareCount: number;
  primaryBankAccountId?: string | null;
  consentAccepted: boolean;
  confirmation?: {
    selectedCandidatePersonId?: string | null;
    decision: string;
    confirmationRemarks: string;
  } | null;
}

export interface AmendApprovedFarmerRequestDto {
  amendmentReason: string;
  serialNo?: string | null;
  fullName: string;
  fatherOrSpouseName?: string | null;
  mobileNumber: string;
  alternateMobileNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  socialCategory?: string | null;
  occupation?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  unitName?: string | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village: string;
  pinCode?: string | null;
  postalAddress?: string | null;
  typeOfFarmer?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalLandAcres: number;
  shareCount: number;
  primaryBankAccountId?: string | null;
}

export interface FarmerLookupItemDto {
  id: string;
  memberCode: string;
  fullName: string;
  village: string;
  status: string;
}

/**
 * Farmers API Endpoints.
 * Aligned with ASP.NET Core FarmersController (api/v1/farmers).
 */
export const FARMER_ENDPOINTS = {
  ROOT: '/farmers',
  LOOKUP: '/farmers/lookup',
  BY_ID: (id: string) => `/farmers/${encodeSegment(id)}`,
  DETAILS: (id: string) => `/farmers/${encodeSegment(id)}/details`,
  DRAFTS: '/farmers/drafts',
  DRAFT_BY_ID: (id: string) => `/farmers/${encodeSegment(id)}/draft`,
  SUBMIT: (id: string) => `/farmers/${encodeSegment(id)}/submit`,
  REVEAL_AADHAAR: (id: string) => `/farmers/${encodeSegment(id)}/reveal-aadhaar`,
  DOCUMENTS: (id: string) => `/farmers/${encodeSegment(id)}/documents`,
  DOCUMENT_CONTENT: (id: string, documentId: string, download?: boolean) =>
    buildUrl(`/farmers/${encodeSegment(id)}/documents/${encodeSegment(documentId)}/content`, download ? { download: true } : undefined),
} as const;
