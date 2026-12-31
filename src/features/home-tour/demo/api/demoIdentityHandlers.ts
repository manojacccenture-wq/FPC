import { DEMO_TS } from '../demoFixtures';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok } from './demoResponse';
import { fileUploadInfo, queryText, toStringValue } from './demoRequest';

export function handleIdentity(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'POST' && (path === '/identity/resolve' || path === '/persons/confirm-identity')) {
    if (path === '/persons/confirm-identity') {
      return ok({ personId: `demo-person-${Date.now()}`, confirmationStatus: 'Confirmed' });
    }
    return ok({ status: 'NoMatch', exactMatch: null, candidates: [] });
  }
  if ((m = path.match(/^\/identity\/persons\/([^/]+)\/prefill$/)) && method === 'GET') {
    const farmer = state.farmers.find((f) => f.personId === m![1]);
    if (farmer) {
      return ok({
        personId: m![1],
        fullName: farmer.fullName,
        fatherOrSpouseName: farmer.fatherOrSpouseName,
        gender: farmer.gender,
        dateOfBirth: farmer.dateOfBirth,
        socialCategory: farmer.socialCategory,
        occupation: farmer.occupation,
        mobileNumber: farmer.mobileNumber,
        maskedMobileNumber: farmer.maskedMobileNumber,
        alternateMobileNumber: farmer.alternateMobileNumber,
        maskedAadhaar: farmer.maskedAadhaar,
        aadhaarLastFour: farmer.aadhaarLastFour,
        state: farmer.state,
        district: farmer.district,
        block: farmer.blockName,
        gramPanchayat: farmer.gramPanchayat,
        village: farmer.village,
        pinCode: farmer.pinCode,
        postalAddress: farmer.postalAddress,
        farmerId: farmer.id,
        farmerCode: farmer.memberCode,
      });
    }
    const shareholder = state.shareholders.find((s) => s.personId === m![1]);
    if (shareholder) {
      return ok({
        personId: m![1],
        fullName: shareholder.fullName,
        fatherOrSpouseName: shareholder.fatherOrSpouseName,
        gender: shareholder.gender,
        dateOfBirth: shareholder.dateOfBirth,
        socialCategory: shareholder.socialCategory,
        occupation: shareholder.occupation,
        mobileNumber: shareholder.mobileNumber,
        maskedMobileNumber: shareholder.maskedMobileNumber,
        maskedAadhaar: shareholder.maskedAadhaar,
        aadhaarLastFour: shareholder.aadhaarLastFour,
        state: shareholder.state,
        district: shareholder.district,
        block: shareholder.blockName,
        gramPanchayat: shareholder.gramPanchayat,
        village: shareholder.village,
        pinCode: shareholder.pinCode,
        postalAddress: shareholder.postalAddress,
        shareholderId: shareholder.id,
        shareholderCode: shareholder.shareholderCode,
      });
    }
    return fail(404, 'Sample demo person not found.');
  }
  if (method === 'POST' && path === '/identity/reveal-pii') {
    return ok({
      targetType: toStringValue(body.targetType, 'PersonAadhaar'),
      recordId: toStringValue(body.recordId, 'demo-record'),
      unmaskedValue: '000000000000',
      maskedValue: 'XXXXXXXX0000',
      expiresAfterSeconds: 60,
      revealedAtUtc: DEMO_TS,
    });
  }
  if ((m = path.match(/^\/bank-accounts\/person\/([^/]+)$/)) && method === 'GET') {
    const farmer = state.farmers.find((f) => f.personId === m![1]);
    if (farmer) {
      const accounts = (state.farmerBankAccounts[farmer.id] ?? []).map((a) => ({
        id: a.id,
        personId: m![1],
        accountHolderName: a.accountHolderName,
        maskedAccountNumber: a.maskedAccountNumber,
        accountNumberLastFour: '0001',
        ifscCode: a.ifscCode,
        bankName: a.bankName,
        branchName: a.branchName,
        accountType: a.accountType,
        isPrimary: a.isPrimary,
        isUpiLinked: false,
        createdAtUtc: DEMO_TS,
      }));
      return ok(accounts);
    }
    return ok([]);
  }
  if (method === 'POST' && path === '/bank-accounts') {
    const accountNumber = toStringValue(body.accountNumber, '000000000000');
    return ok({
      id: `demo-bank-${Date.now()}`,
      personId: toStringValue(body.personId, 'demo-person'),
      accountHolderName: toStringValue(body.accountHolderName, 'Sample Account Holder'),
      maskedAccountNumber: `XXXXXXXX${accountNumber.slice(-4)}`,
      accountNumberLastFour: accountNumber.slice(-4),
      ifscCode: toStringValue(body.ifscCode, 'DEMO0000001'),
      bankName: toStringValue(body.bankName, 'Demo State Bank (Sample)'),
      branchName: toStringValue(body.branchName, 'Sample Branch'),
      accountType: toStringValue(body.accountType, 'Savings'),
      isPrimary: Boolean(body.isPrimary),
      isUpiLinked: Boolean(body.isUpiLinked),
      createdAtUtc: DEMO_TS,
    });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)\/primary$/)) && (method === 'PATCH' || method === 'PUT' || method === 'POST')) {
    return ok({ id: m![1], isPrimary: true });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)\/reveal$/)) && method === 'POST') {
    return ok({
      bankAccountId: m![1],
      accountNumber: '000000000000',
      maskedAccountNumber: 'XXXXXXXX0001',
      bankName: 'Demo State Bank (Sample)',
      ifscCode: 'DEMO0000001',
    });
  }
  if ((m = path.match(/^\/bank-accounts\/([^/]+)$/)) && method === 'DELETE') {
    return direct({ success: true, message: 'Sample demo bank account removed.' });
  }
  if (method === 'GET' && path === '/member-documents') {
    const ownerScope = queryText(query, 'ownerScope').toUpperCase();
    const ownerId = queryText(query, 'ownerId');
    return ok(state.memberDocuments[`${ownerScope}:${ownerId}`] ?? []);
  }
  if (method === 'POST' && path === '/member-documents') {
    const info = fileUploadInfo(req.formData, body);
    const ownerScope = toStringValue(body.ownerScope, 'FARMER').toUpperCase();
    const ownerId = toStringValue(body.ownerId, 'demo-owner');
    const doc = {
      id: `demo-member-doc-${Date.now()}`,
      ownerScope,
      personId: toStringValue(body.personId, 'demo-person'),
      farmerId: toStringValue(body.farmerId, '') || null,
      farmerSurveyId: toStringValue(body.farmerSurveyId, '') || null,
      shareholderId: toStringValue(body.shareholderId, '') || null,
      documentType: toStringValue(body.documentType, 'MemberDocument'),
      documentSlotKey: toStringValue(body.documentSlotKey, '') || null,
      versionNumber: 1,
      isLatest: true,
      fileName: info.fileName,
      contentType: info.contentType,
      fileSizeBytes: info.sizeBytes,
      uploadStatus: 'Attached',
      amendmentNotes: null,
      effectiveDate: null,
      expiryDate: null,
      uploadedAtUtc: DEMO_TS,
    };
    const key = `${ownerScope}:${ownerId}`;
    state.memberDocuments[key] = [...(state.memberDocuments[key] ?? []), doc as never];
    return ok(doc, 'Sample demo document attached (not uploaded).');
  }
  if ((m = path.match(/^\/member-documents\/([^/]+)\/content$/)) && method === 'GET') {
    return direct(new Blob(['Sample demo document content (DEMO MODE).'], { type: 'application/pdf' }));
  }
  if ((m = path.match(/^\/member-documents\/([^/]+)$/)) && method === 'DELETE') {
    return direct({ success: true, message: 'Sample demo document removed.' });
  }
  return null;
}
