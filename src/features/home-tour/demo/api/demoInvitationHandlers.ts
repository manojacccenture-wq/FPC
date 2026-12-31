import { DEMO_TS } from '../demoFixtures';
import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { direct, fail, ok, pageResult } from './demoResponse';
import { fileUploadInfo, includesText, queryText, toStringValue } from './demoRequest';

export function handleInvitations(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/fpc-invitations') {
    return ok(state.invitations);
  }
  if (method === 'GET' && path === '/fpc-invitations/onboard-records') {
    const search = queryText(query, 'search');
    const statusFilter = queryText(query, 'status');
    let items = [...state.onboardRecords];
    if (search) {
      items = items.filter((r) =>
        [r.name, r.location, r.district, r.state, r.cin, r.token].some((v) => includesText(v, search))
      );
    }
    if (statusFilter && statusFilter !== 'All') {
      if (statusFilter === 'Active') items = items.filter((r) => r.status === 'Active');
      else if (statusFilter === 'Onboarding' || statusFilter === 'Pending') items = items.filter((r) => r.status !== 'Active');
      else items = items.filter((r) => r.status === statusFilter);
    }
    return ok(pageResult(items, query, 10));
  }
  if (method === 'GET' && path === '/fpc-invitations/validate') {
    const token = queryText(query, 'token');
    const inv = state.invitations.find((i) => i.token === token);
    if (!inv) return ok({ valid: false, message: 'Sample demo invitation token is not valid.' });
    return ok({
      valid: true,
      invitationId: inv.id,
      companyName: inv.companyName,
      nominatedAdmin: inv.nominatedAdmin,
      email: inv.email,
      phoneNumber: inv.phoneNumber,
      expiresAtUtc: inv.expiresAtUtc,
    });
  }
  if (method === 'POST' && path === '/fpc-invitations/complete') {
    return direct({ success: true, message: 'Sample demo onboarding completed (not posted).' });
  }
  if (method === 'POST' && path === '/fpc-invitations') {
    const count = state.invitations.length;
    const id = `44444444-4444-4444-4444-${String(count + 1).padStart(12, '0')}`;
    const token = `DEMO-INVITE-TOKEN-${String(count + 2).padStart(4, '0')}`;
    const companyName = toStringValue(body.companyName, 'Sample Invited FPC (Demo)');
    const invitation = {
      id,
      token,
      companyName,
      nominatedAdmin: toStringValue(body.nominatedAdmin, 'Sample Nominated Admin'),
      email: toStringValue(body.email, 'invited.admin@example.invalid'),
      phoneNumber: toStringValue(body.phoneNumber, '0000000000'),
      status: 'Pending' as const,
      expiresAtUtc: '2027-01-31T00:00:00.000Z',
      registrationUrl: `https://demo.example.invalid/register/${token}`,
      createdAtUtc: DEMO_TS,
    };
    state.invitations = [invitation, ...state.invitations];
    state.onboardRecords = [
      {
        id,
        recordType: 'invitation',
        fpcId: null,
        invitationId: id,
        cin: null,
        token,
        name: companyName,
        location: 'Sample Block, Odisha',
        state: 'Odisha',
        district: 'Sample District',
        farmers: 0,
        shareholders: 0,
        status: 'Pending',
        statusLabel: 'Invitation Pending',
        createdAtUtc: DEMO_TS,
      },
      ...state.onboardRecords,
    ];
    return ok(invitation, 'Sample demo invitation created (not sent).');
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)$/)) && method === 'GET') {
    const inv = state.invitations.find((i) => i.id === m![1]);
    if (!inv) return fail(404, 'Sample demo invitation not found.');
    return ok(inv);
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)$/)) && method === 'DELETE') {
    const id = m![1];
    state.invitations = state.invitations.map((i) => (i.id === id ? { ...i, status: 'Revoked' as const } : i));
    state.onboardRecords = state.onboardRecords.filter((r) => r.invitationId !== id);
    return direct({ success: true, message: 'Sample demo invitation revoked.' });
  }
  if ((m = path.match(/^\/fpc-invitations\/token\/([^/]+)\/documents$/)) && method === 'POST') {
    const info = fileUploadInfo(req.formData, body);
    return ok({ documentId: `demo-invite-doc-${Date.now()}`, fileName: info.fileName, uploadStatus: 'Attached' });
  }
  if ((m = path.match(/^\/fpc-invitations\/([^/]+)\/documents$/)) && method === 'POST') {
    const info = fileUploadInfo(req.formData, body);
    return ok({ documentId: `demo-invite-doc-${Date.now()}`, fileName: info.fileName, uploadStatus: 'Attached' });
  }
  return null;
}
