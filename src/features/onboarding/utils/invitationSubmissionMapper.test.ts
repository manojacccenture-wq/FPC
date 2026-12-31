import { describe, expect, it } from 'vitest';
import {
  applyInvitationStepOneDefaults,
  buildCompleteInvitationPayload,
  buildInvitationSubmittedDocuments,
  buildInvitationSummary,
  DEFAULT_INVITATION_COMPANY_CATEGORY,
  DEFAULT_INVITATION_REGISTRATION_NUMBER,
  type InvitationRegistrationDrafts,
} from './invitationSubmissionMapper';

const emptyDrafts: InvitationRegistrationDrafts = {
  step1: null,
  step2: null,
  step3: null,
  step4: null,
  step5: null,
  step6: null,
  step7: null,
};

describe('invitationSubmissionMapper', () => {
  it('applies invitation fallback metadata and step 1 defaults without overwriting user edits', () => {
    const result = applyInvitationStepOneDefaults(
      {
        ...emptyDrafts,
        step1: {
          legalName: 'Edited Name FPC',
          cin: 'U01100JH2025PTC000123',
        },
      },
      {
        isValid: true,
        companyName: 'Invited Name FPC',
        email: 'admin@invited.in',
        phoneNumber: '9876543210',
      }
    );

    expect(result.step1).toMatchObject({
      legalName: 'Edited Name FPC',
      cin: 'U01100JH2025PTC000123',
      registrationNumber: DEFAULT_INVITATION_REGISTRATION_NUMBER,
      companyCategory: DEFAULT_INVITATION_COMPANY_CATEGORY,
      contactEmail: 'admin@invited.in',
      contactMobile: '9876543210',
    });
  });

  it('builds FpcInvitation summary from validation response', () => {
    const summary = buildInvitationSummary('tok-123', {
      isValid: true,
      companyName: 'Green Valley FPC',
      nominatedAdmin: 'Manoj Kumar',
      email: 'manoj@fpc.in',
      phoneNumber: '9988776655',
      expiresAtUtc: '2027-01-01T00:00:00Z',
    });

    expect(summary).toEqual({
      token: 'tok-123',
      companyName: 'Green Valley FPC',
      nominatedAdmin: 'Manoj Kumar',
      email: 'manoj@fpc.in',
      phoneNumber: '9988776655',
      createdAt: '',
      expiresAt: '2027-01-01T00:00:00Z',
      status: 'pending',
    });
  });

  it('collects step 5 docs (with ISO expiry dates), premises photo, and director docs keyed by directorKey', () => {
    const docs = buildInvitationSubmittedDocuments({
      step4: {
        directors: [
          {
            id: 'd1',
            directorKey: 'dir-key-1',
            fullName: 'Asha Devi',
            din: '12345678',
            designation: 'Director',
            gender: 'Female',
            appointmentDate: '2024-01-01',
            mobileNumber: '9876543210',
            pan: 'ABCDE1234F',
            activeStatus: 'Active',
            aadhaarDocName: 'aadhaar.pdf',
            aadhaarDocumentId: 'doc-aadhaar-1',
            panDocName: 'pan.pdf',
            panDocumentId: 'doc-pan-1',
          },
          {
            id: 'd2',
            directorKey: '',
            fullName: 'Missing Key Director',
            din: '87654321',
            designation: 'Director',
            gender: 'Male',
            appointmentDate: '2024-01-01',
            mobileNumber: '9876543211',
            pan: 'ABCDE1234G',
            activeStatus: 'Active',
            aadhaarDocName: 'ignored.pdf',
            aadhaarDocumentId: 'doc-ignored',
          },
        ],
      },
      step5: {
        incorporationCertName: 'coi.pdf',
        fssaiLicenseName: 'fssai.pdf',
        fssaiExpiryDate: '2028-05-10',
        documentIds: {
          incorporationCertName: 'doc-coi-1',
          fssaiLicenseName: 'doc-fssai-1',
        },
      },
      step6: {
        premisesPhotoName: 'office.jpg',
        premisesPhotoId: 'doc-photo-1',
      },
    });

    expect(docs).toEqual([
      {
        documentType: 'CertificateOfIncorporation',
        fileName: 'coi.pdf',
        documentId: 'doc-coi-1',
      },
      {
        documentType: 'FssaiLicense',
        fileName: 'fssai.pdf',
        documentId: 'doc-fssai-1',
        expiryDate: '2028-05-10',
      },
      {
        documentType: 'BusinessLocationPhoto',
        fileName: 'office.jpg',
        documentId: 'doc-photo-1',
      },
      {
        documentType: 'DirectorAadhaarCard',
        fileName: 'aadhaar.pdf',
        documentId: 'doc-aadhaar-1',
        directorKey: 'dir-key-1',
      },
      {
        documentType: 'DirectorPanCard',
        fileName: 'pan.pdf',
        documentId: 'doc-pan-1',
        directorKey: 'dir-key-1',
      },
    ]);
  });

  it('builds complete invitation API payload with primary bank, addressLine2, and numeric shares', () => {
    const payload = buildCompleteInvitationPayload({
      token: 'tok-99',
      step1: {
        legalName: 'Sunrise FPC',
        cin: 'U01100OD2025PTC000777',
        dateOfIncorporation: '2025-02-15',
        contactEmail: 'hello@sunrise.in',
        contactMobile: '9876543210',
      },
      step2: {
        companyPan: 'AABCS1234D',
        companyTan: 'BBBS12345E',
        gstin: '21AABCS1234D1Z5',
      },
      step3: {
        totalEquitySharesAllotted: '5000',
        bankAccounts: [
          {
            id: 'b1',
            bankName: 'SBI',
            accountNumber: '12345678901',
            ifscCode: 'SBIN0001234',
            branchName: 'Main',
            bankAddress: 'Jajpur',
            accountType: 'Current',
          },
        ],
      },
      step4: null,
      step5: null,
      step6: {
        streetAddress: 'Plot 12',
        block: 'Danagadi',
        village: 'Kalinga',
        pinCode: '755026',
        district: 'Jajpur',
        state: 'Odisha',
      },
      step7: null,
    });

    expect(payload).toMatchObject({
      token: 'tok-99',
      legalName: 'Sunrise FPC',
      cin: 'U01100OD2025PTC000777',
      registrationDate: '2025-02-15',
      officialEmail: 'hello@sunrise.in',
      officialMobile: '9876543210',
      pan: 'AABCS1234D',
      tan: 'BBBS12345E',
      gstin: '21AABCS1234D1Z5',
      bankName: 'SBI',
      bankAccountNumber: '12345678901',
      bankIfsc: 'SBIN0001234',
      addressLine1: 'Plot 12',
      addressLine2: 'Danagadi, Kalinga',
      pincode: '755026',
      district: 'Jajpur',
      state: 'Odisha',
      totalEquitySharesAllotted: 5000,
      documents: undefined,
    });
    expect(JSON.parse(payload.registrationDataJson ?? '{}').step1.legalName).toBe('Sunrise FPC');
  });
});
