import type { ShareholderSummaryDto } from '../api/shareholdersApi';

export interface ShareholderFilters {
  search: string;
  statusFilter: string;
  paymentStatusFilter: string;
}

export interface ShareholderPolicyState {
  showPolicyModal: boolean;
  policyFaceValue: string;
  policyMaxShares: string;
}

export interface ShareholderActionTargets {
  verifyTarget: ShareholderSummaryDto | null;
  optionATarget: ShareholderSummaryDto | null;
  optionBTarget: ShareholderSummaryDto | null;
}

export type ShareholderBanner = {
  tone: 'success' | 'danger';
  text: string;
} | null;
