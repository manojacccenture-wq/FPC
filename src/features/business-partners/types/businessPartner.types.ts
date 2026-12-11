export type BusinessPartnerStatus = 'Active' | 'Inactive';
export type BusinessPartnerRoleType = 'BUYER' | 'SUPPLIER';
export type BuyerType = 'Mill' | 'Trader' | 'Processor' | 'Wholesaler' | 'FPO' | 'Other';
export type SupplierCategory =
  | 'Fertiliser'
  | 'Seed'
  | 'Pesticide'
  | 'OrganicInputs'
  | 'Equipment'
  | 'Other';

export interface PartnerBankAccountDto {
  id: string;
  businessPartnerId: string;
  accountHolderName: string;
  bankName: string;
  ifscCode: string;
  branchName?: string | null;
  accountType?: string | null;
  maskedAccountNumber: string;
  accountNumberLastFour: string;
  isPrimary: boolean;
  createdAtUtc: string;
}

export interface PartnerDocumentDto {
  id: string;
  businessPartnerId: string;
  documentType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAtUtc: string;
}

export interface PartnerLookupDto {
  businessPartnerId: string;
  partnerCode: string;
  businessName: string;
  gstin: string;
  pan: string;
  contactPerson: string;
  maskedMobileNumber: string;
  email: string;
  address: string;
  stateCode: number;
  districtCode: number;
  state: string;
  district: string;
  pinCode: string;
  maskedPrimaryBankAccount?: string | null;
  roles: BusinessPartnerRoleType[];
}

export interface BusinessPartnerSummaryDto {
  id: string;
  fpcId: string;
  partnerCode: string;
  businessName: string;
  gstin: string;
  pan: string;
  contactPerson: string;
  maskedMobileNumber: string;
  landlineNumber?: string | null;
  email: string;
  address: string;
  stateCode: number;
  districtCode: number;
  state: string;
  district: string;
  pinCode: string;
  status: BusinessPartnerStatus;
  roles: BusinessPartnerRoleType[];
  bankAccounts: PartnerBankAccountDto[];
  documents: PartnerDocumentDto[];
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
}

export interface BuyerListItemDto {
  id: string;
  businessPartnerId: string;
  fpcId: string;
  buyerCode: string;
  partnerCode: string;
  businessName: string;
  buyerType: BuyerType;
  gstin: string;
  contactPerson: string;
  maskedMobileNumber: string;
  state: string;
  district: string;
  paymentTermsDays: number;
  creditLimit: number;
  maskedBankAccount: string;
  status: BusinessPartnerStatus;
  partnerRoles: BusinessPartnerRoleType[];
  createdAtUtc: string;
}

export interface BuyerProfileDto {
  id: string;
  businessPartnerId: string;
  fpcId: string;
  buyerCode: string;
  buyerType: BuyerType;
  creditLimit: number;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
  partner: BusinessPartnerSummaryDto;
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
}

export interface SupplierListItemDto {
  id: string;
  businessPartnerId: string;
  fpcId: string;
  supplierCode: string;
  partnerCode: string;
  businessName: string;
  supplierCategory: SupplierCategory;
  gstin: string;
  contactPerson: string;
  maskedMobileNumber: string;
  state: string;
  district: string;
  paymentTermsDays: number;
  maskedBankAccount: string;
  status: BusinessPartnerStatus;
  partnerRoles: BusinessPartnerRoleType[];
  createdAtUtc: string;
}

export interface SupplierProfileDto {
  id: string;
  businessPartnerId: string;
  fpcId: string;
  supplierCode: string;
  supplierCategory: SupplierCategory;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
  partner: BusinessPartnerSummaryDto;
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
}

export interface CommonPartnerInput {
  businessName: string;
  gstin: string;
  pan: string;
  contactPerson: string;
  mobileNumber: string;
  landlineNumber?: string | null;
  email: string;
  address: string;
  stateCode: number;
  districtCode: number;
  pinCode: string;
  status: BusinessPartnerStatus;
}

export interface PartnerBankAccountInput {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName?: string | null;
  accountType?: string | null;
}

export interface CreateBuyerRequest {
  existingBusinessPartnerId?: string | null;
  partner?: CommonPartnerInput;
  bankAccount?: PartnerBankAccountInput;
  buyerType: BuyerType;
  creditLimit: number;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
}

export interface UpdateBuyerRequest {
  partner: CommonPartnerInput;
  buyerType: BuyerType;
  creditLimit: number;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
}

export interface CreateSupplierRequest {
  existingBusinessPartnerId?: string | null;
  partner?: CommonPartnerInput;
  bankAccount?: PartnerBankAccountInput;
  supplierCategory: SupplierCategory;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
}

export interface UpdateSupplierRequest {
  partner: CommonPartnerInput;
  supplierCategory: SupplierCategory;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
}

export interface RevealBankResponseDto {
  bankAccountId: string;
  businessPartnerId: string;
  accountHolderName: string;
  bankName: string;
  ifscCode: string;
  accountNumber: string;
  maskedAccountNumber: string;
}

export interface RevealMobileResponseDto {
  businessPartnerId: string;
  mobileNumber: string;
}
