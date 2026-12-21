import type { QuantityUnit } from '../../../shared/utils/units';

export type PaymentMethod = 'FarmerWallet' | 'Cash' | 'BankTransfer';
export type SettlementStatus = 'Pending' | 'Settled' | 'NotApplicable';
export type LedgerEntryType = 'Credit' | 'Debit';
export type WithdrawalPaymentStatus = 'Pending' | 'Paid' | 'Rejected';

export interface PurchaseVoucherLineInput {
  commodityId: string;
  storeId: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  unitRate: number;
}

export interface SavePurchaseVoucherDraftRequest {
  voucherId?: string | null;
  farmerId: string;
  purchaseDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  lines: PurchaseVoucherLineInput[];
}

export interface PreviewPurchaseVoucherTaxRequest {
  farmerId: string;
  purchaseDate: string; // YYYY-MM-DD
  lines: PurchaseVoucherLineInput[];
}

export interface PurchaseVoucherTaxPreviewLineDto {
  lineNumber: number;
  commodityId: string;
  commodityName: string;
  storeId: string;
  storeCode: string;
  storeName: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  normalizedQuantityKg: number;
  unitRate: number;
  taxableAmount: number;
  gstRatePercent: number;
  gstRateConfigured: boolean;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

export interface PurchaseVoucherTaxPreviewDto {
  supplyType: 'IntraState' | 'InterState';
  hasUnconfiguredTax: boolean;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  amountInWords: string;
  totalQuantityKg: number;
  lines: PurchaseVoucherTaxPreviewLineDto[];
}

export interface RejectPurchaseVoucherRequest {
  reason: string;
}

export interface SettlePurchaseVoucherRequest {
  settlementDate: string; // YYYY-MM-DD
  amount: number;
  farmerBankAccountId?: string | null;
  utrReferenceNumber?: string | null;
  proofStoragePublicId?: string | null;
  proofFileName?: string | null;
  proofContentType?: string | null;
}

import type { PaginationParams } from '../../../shared/types/pagination.types';

export interface PurchaseVoucherFilterParams extends Partial<PaginationParams> {
  status?: string;
  search?: string;
  farmerId?: string;
  settlementStatus?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface PurchaseVoucherLineDto {
  id: string;
  lineNumber: number;
  commodityId: string;
  commodityName: string;
  storeId: string;
  storeCode: string;
  storeName: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  normalizedQuantityKg: number;
  unitRate: number;
  taxableAmount: number;
  gstRatePercent: number;
  gstRateConfigured: boolean;
  gstAmount: number;
  lineTotalAmount: number;
  commodityCategory?: string | null;
  cgstRatePercent?: number;
  cgstAmount?: number;
  sgstRatePercent?: number;
  sgstAmount?: number;
  igstRatePercent?: number;
  igstAmount?: number;
}

export interface PurchaseSettlementDto {
  id: string;
  paymentMethod: PaymentMethod;
  amount: number;
  settlementDate: string;
  farmerBankAccountId?: string | null;
  utrReferenceNumber?: string | null;
  proofFileName?: string | null;
  settledAtUtc: string;
}

export interface PurchaseVoucherListItemDto {
  id: string;
  voucherNumber: string;
  financialYear: string;
  farmerId: string;
  farmerName: string;
  farmerMemberCode: string;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  totalQuantityKg: number;
  grandTotalAmount: number;
  status: string;
  settlementStatus: SettlementStatus;
  hasUnconfiguredTax: boolean;
  createdAtUtc: string;
}

export interface PurchaseVoucherDetailDto {
  id: string;
  fpcId: string;
  voucherNumber: string;
  financialYear: string;
  farmerId: string;
  farmerName: string;
  farmerMemberCode: string;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  amountInWords: string;
  totalQuantityKg: number;
  status: string;
  settlementStatus: SettlementStatus;
  hasUnconfiguredTax: boolean;
  rejectionRemarks?: string | null;
  submittedAtUtc?: string | null;
  approvedAtUtc?: string | null;
  createdAtUtc: string;
  lines: PurchaseVoucherLineDto[];
  settlement?: PurchaseSettlementDto | null;
  farmerAddress?: string | null;
  farmerMobile?: string | null;
  farmerBankName?: string | null;
  farmerMaskedAccount?: string | null;
  farmerIfsc?: string | null;
  fpcName?: string | null;
  fpcCin?: string | null;
  fpcGstin?: string | null;
  fpcPan?: string | null;
  fpcAddress?: string | null;
  fpcEmail?: string | null;
  fpcPhone?: string | null;
  supplyType?: 'IntraState' | 'InterState' | null;
}

export interface EligibleFarmerOptionDto {
  id: string;
  memberCode: string;
  fullName: string;
  village: string;
}

export interface EligibleWarehouseOptionDto {
  id: string;
  storeCode: string;
  storeName: string;
}

export interface CommodityTaxOptionDto {
  commodityId: string;
  gstRatePercent: number;
  isConfigured: boolean;
}

export interface FarmerWalletBalanceDto {
  farmerId: string;
  farmerMemberCode: string;
  farmerFullName: string;
  postedBalance: number;
  activeHolds: number;
  availableBalance: number;
  approvedPurchasesCount: number;
  pendingSettlementsCount: number;
}

export interface FarmerLedgerEntryDto {
  id: string;
  entryDate: string;
  referenceType: string;
  referenceId: string;
  entryType: LedgerEntryType;
  description: string;
  creditAmount: number;
  debitAmount: number;
  runningBalance: number;
  postedAtUtc: string;
}

export interface WithdrawalRequestDto {
  id: string;
  requestNumber: string;
  farmerId: string;
  farmerBankAccountId: string;
  maskedBankAccount: string;
  bankName: string;
  amount: number;
  approvalStatus: string;
  paymentStatus: WithdrawalPaymentStatus;
  utrReferenceNumber?: string | null;
  requestedAtUtc: string;
  paidAtUtc?: string | null;
  rejectionRemarks?: string | null;
}

export interface CreateWithdrawalRequest {
  farmerId: string;
  farmerBankAccountId: string;
  amount: number;
}

export interface FarmerBankAccountSummaryDto {
  id: string;
  accountHolderName: string;
  maskedAccountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName?: string | null;
  accountType?: string | null;
  isPrimary: boolean;
  isVerified?: boolean;
  verifiedAtUtc?: string | null;
}

export interface FeedbackState {
  tone: 'danger' | 'success';
  message: string;
}

export interface SettlementProofUploadResultDto {
  proofStoragePublicId: string;
  proofFileName: string;
  proofContentType: string;
  sizeBytes: number;
}
