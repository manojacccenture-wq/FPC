import type { FieldGuidance } from '../../../shared/types/fieldGuidance.types';

export const farmerFieldGuidance: Record<string, FieldGuidance> = {
  fullName: {
    title: 'Farmer Full Name',
    description: 'Enter the full legal name of the farmer as printed on their official government identification document (Aadhaar / Voter ID).',
    expectedFormat: 'Minimum 2 characters, letters and spaces only',
    example: 'Ramesh Chandra Patel',
    isRequired: true,
  },
  gender: {
    title: 'Gender',
    description: 'Select the legal gender of the farmer member for cooperative census and demographic representation.',
    expectedFormat: 'Male, Female, Other, or Prefer not to say',
  },
  socialCategory: {
    title: 'Social Category',
    description: 'Select the government recognized social category for statutory reporting and subsidy qualification.',
    expectedFormat: 'General, OBC, SC, ST, or Minority',
  },
  mobileNumber: {
    title: 'Mobile Number',
    description: 'Primary 10-digit mobile number used for farmer SMS notifications, procurement updates, and OTP verification.',
    expectedFormat: '10 digits starting with 6, 7, 8, or 9',
    example: '9876543210',
    isRequired: true,
  },
  aadhaarNumber: {
    title: 'Aadhaar Number',
    description: '12-digit Unique Identification Number used for identity deduplication across cooperatives. Masked and encrypted immediately upon saving.',
    expectedFormat: '12 numeric digits (cannot start with 0 or 1)',
    example: '2341 2341 2346',
    isRequired: true,
  },
  dateOfBirth: {
    title: 'Date of Birth',
    description: 'Date of birth of the farmer member in DD-MM-YYYY format. Future dates are prohibited.',
    expectedFormat: 'DD-MM-YYYY',
    example: '15-08-1985',
  },
  memberCode: {
    title: 'Member Code',
    description: 'Unique identifier for the farmer within this FPC. When left empty, a unique identifier is automatically generated upon saving.',
    expectedFormat: 'Alphanumeric identifier, e.g. FRM-XXXXXXXX',
    example: 'FRM-001',
  },
  fatherOrSpouseName: {
    title: 'Father / Spouse Name',
    description: 'Legal father or spouse name of the farmer member as documented in revenue or identity records.',
    expectedFormat: 'Letters and spaces',
    example: 'Suresh Patel',
  },
  occupation: {
    title: 'Primary Occupation',
    description: 'Primary economic livelihood activity of the farmer.',
    expectedFormat: 'Free text, e.g. Agriculture, Dairy, Horticulture',
    example: 'Agriculture & Dairy',
  },
  bankName: {
    title: 'Bank Name',
    description: 'Name of the bank where the farmer holds their payout account. Auto-populated when a valid IFSC code is entered.',
    expectedFormat: 'Official bank name',
    example: 'State Bank of India',
    isRequired: true,
  },
  accountNumber: {
    title: 'Bank Account Number',
    description: 'Farmer bank account number used for procurement payouts and dividend transfers. Encrypted before storage and displayed masked.',
    expectedFormat: '9 to 18 numeric digits',
    example: '123456789012',
    isRequired: true,
  },
  ifscCode: {
    title: 'IFSC Code',
    description: '11-character Indian Financial System Code identifying the bank branch. Entering a valid IFSC auto-fills bank and branch details.',
    expectedFormat: '4 letters, 0, and 6 alphanumeric characters',
    example: 'SBIN0002054',
    isRequired: true,
  },
  branchName: {
    title: 'Branch Name',
    description: 'Bank branch name corresponding to the IFSC code.',
    expectedFormat: 'Branch name (optional)',
    example: 'MG Road Branch',
  },
  accountType: {
    title: 'Account Type',
    description: 'Account classification used for farmer payouts within the FPC.',
    expectedFormat: 'Fixed to Current / Payout Account',
  },
  accountHolderName: {
    title: 'Account Holder Name',
    description: 'Full name of the account holder exactly as printed in the bank passbook.',
    expectedFormat: 'Letters and spaces matching bank records',
    example: 'Ramesh Chandra Patel',
    isRequired: true,
  },
};
