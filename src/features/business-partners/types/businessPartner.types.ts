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

export interface BuyerLookupItemDto {
  id: string;
  buyerCode: string;
  businessName: string;
  buyerType: string;
  district?: string | null;
  state?: string | null;
  status: string;
}

export interface SupplierLookupItemDto {
  id: string;
  supplierCode: string;
  businessName: string;
  supplierCategory: string;
  district?: string | null;
  state?: string | null;
  status: string;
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

export interface SupplierLatestPurchaseDto {
  purchaseOrderId: string;
  poNumber: string;
  orderDate: string;
  itemCount: number;
  grandTotalAmount: number;
  status: string;
}

export interface SupplierOverviewDto {
  supplierId: string;
  supplierCode: string;
  supplierCategory: SupplierCategory;
  paymentTermsDays: number;
  status: BusinessPartnerStatus;
  openPayable: number;
  totalPurchases: number;
  totalOrdersCount: number;
  totalItemsReceived: number;
  lastPurchaseDate?: string | null;
  lastPurchaseItemCount: number;
  latestPurchase?: SupplierLatestPurchaseDto | null;
  connectedProducts: string[];
  primaryBankAccountId?: string | null;
  primaryBankAccountLastFour?: string | null;
  primaryBankName?: string | null;
  hasContactValidationWarning: boolean;
  contactValidationWarningMessage?: string | null;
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

export type BuyerPaymentMethod = 'Cash' | 'Upi' | 'BankTransfer';

export interface RecordBuyerPaymentRequest {
  amount: number;
  paymentDate?: string;
  paymentMethod: BuyerPaymentMethod;
  referenceNumber?: string | null;
  notes?: string | null;
  salesOrderId?: string | null;
}

export interface BuyerRecentSaleDto {
  salesOrderId: string;
  orderNumber: string;
  orderDate: string;
  dueDate: string;
  status: string;
  grandTotalAmount: number;
  receivedAmount: number;
  outstandingAmount: number;
  isOverdue: boolean;
}

export interface BuyerLedgerEntryDto {
  id: string;
  entryDate: string;
  entryType: 'Debit' | 'Credit';
  referenceType: string;
  referenceId: string;
  referenceNumber: string;
  description: string;
  debitAmount: number;
  creditAmount: number;
  runningBalance: number;
}

export interface BuyerFinanceOverviewDto {
  buyerId: string;
  openBalance: number;
  overdueAmount: number;
  notYetDueAmount: number;
  creditLimit: number;
  creditUtilizationPercent: number;
  paymentTermsDays: number;
  totalInvoiced: number;
  totalPaid: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  lastPaymentDate?: string | null;
  lastPaymentAmount?: number | null;
  recentSale?: BuyerRecentSaleDto | null;
  recentActivity: BuyerLedgerEntryDto[];
}

export interface BuyerLedgerDto {
  buyerId: string;
  fromDate?: string | null;
  toDate?: string | null;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  entries: BuyerLedgerEntryDto[];
}

export interface BuyerOutstandingInvoiceDto {
  salesOrderId: string;
  orderNumber: string;
  orderDate: string;
  dueDate: string;
  status: string;
  grandTotalAmount: number;
  receivedAmount: number;
  outstandingAmount: number;
  daysOverdue: number;
  duesStatus: string;
}

export interface BuyerOutstandingDuesDto {
  buyerId: string;
  asOfDate: string;
  totalOutstanding: number;
  totalOverdue: number;
  totalNotYetDue: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  items: BuyerOutstandingInvoiceDto[];
}

export interface BuyerPaymentAllocationDto {
  salesOrderId: string;
  orderNumber: string;
  dueDate: string;
  allocatedAmount: number;
  outstandingAfter: number;
}

export interface BuyerPaymentReceiptDto {
  paymentId: string;
  buyerId: string;
  paymentNumber: string;
  paymentDate: string;
  amount: number;
  paymentMethod: BuyerPaymentMethod;
  referenceNumber?: string | null;
  notes?: string | null;
  openBalanceAfter: number;
  createdAtUtc: string;
  allocations: BuyerPaymentAllocationDto[];
}
