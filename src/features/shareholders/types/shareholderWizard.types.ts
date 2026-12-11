export interface ShareholderNomineeFormValue {
  id?: string;
  fullName: string;
  relationship: string;
  mobileNumber?: string;
  dateOfBirth?: string;
  gender?: string;
  occupation?: string;
  aadhaarNumber?: string;
  aadhaarLastFour?: string;
  maskedAadhaar?: string;
  isPrimary: boolean;
}

export interface ShareholderFormValues {
  // Step 1: Personal Data & Nominee
  farmerMemberCode?: string;
  isFarmerLinked?: boolean;
  farmerId?: string | null;
  personId?: string | null;
  fullName: string;
  socialCategory: string;
  mobileNumber: string;
  maskedMobileNumber?: string;
  aadhaarNumber?: string;
  aadhaarLastFour?: string;
  maskedAadhaar?: string;
  dateOfBirth?: string;
  occupation?: string;
  gender: string;
  nominees: ShareholderNomineeFormValue[];

  // Step 2: Address & Geography
  state: string;
  district: string;
  stateCode?: number | null;
  districtCode?: number | null;
  blockName?: string;
  gramPanchayat?: string;
  village: string;
  pinCode: string;
  postalAddress?: string;

  // Step 3: Bank Details
  selectedBankAccountId?: string | null;
  bankName?: string;
  accountNumber?: string;
  maskedAccountNumber?: string;
  ifscCode?: string;

  // Step 4: Share Capital & Payment
  sharesCount: number;
  faceValuePerShare: number;
  paymentMode: 'UPI' | 'CASH';
  upiTransactionRef?: string;
  consentAccepted: boolean;
}

export const DEFAULT_SHAREHOLDER_FORM_VALUES: ShareholderFormValues = {
  farmerMemberCode: '',
  isFarmerLinked: false,
  farmerId: null,
  personId: null,
  fullName: '',
  socialCategory: '',
  mobileNumber: '',
  maskedMobileNumber: '',
  aadhaarNumber: '',
  aadhaarLastFour: '',
  maskedAadhaar: '',
  dateOfBirth: '',
  occupation: '',
  gender: '',
  nominees: [
    {
      fullName: '',
      relationship: '',
      mobileNumber: '',
      dateOfBirth: '',
      gender: '',
      occupation: '',
      aadhaarNumber: '',
      isPrimary: true,
    },
  ],

  state: '',
  district: '',
  stateCode: null,
  districtCode: null,
  blockName: '',
  gramPanchayat: '',
  village: '',
  pinCode: '',
  postalAddress: '',

  selectedBankAccountId: null,
  bankName: '',
  accountNumber: '',
  maskedAccountNumber: '',
  ifscCode: '',

  sharesCount: 1,
  faceValuePerShare: 100,
  paymentMode: 'UPI',
  upiTransactionRef: '',
  consentAccepted: false,
};
