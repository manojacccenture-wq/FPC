import { describe, expect, it } from 'vitest';
import type { OnboardRecordDto } from '../../../../../features/onboarding/api/fpcInvitationApi';
import {
  buildOnboardRecordsCsv,
  extractTokenFromRegistrationUrl,
  mapOnboardDtoToFpcRecord,
  resolveRegistrationUrl,
} from './onboardFpcRecords';

describe('onboardFpcRecords utilities', () => {
  it('maps backend OnboardRecordDto rows for both registered FPCs and invitations', () => {
    const fpcRow: OnboardRecordDto = {
      id: 'fpc-1',
      recordType: 'fpc',
      fpcId: 'fpc-1',
      invitationId: null,
      token: null,
      cin: 'U01100OD2025PTC000101',
      name: 'Green "Valley" FPC',
      location: 'Cuttack, Odisha',
      state: 'Odisha',
      district: 'Cuttack',
      farmers: 120,
      shareholders: 0,
      status: 'Active',
      statusLabel: 'Active',
      createdAtUtc: '2026-04-01T10:00:00Z',
    };

    const mappedFpc = mapOnboardDtoToFpcRecord(fpcRow);
    expect(mappedFpc.shareholders).toBe('-');
    expect(mappedFpc.progressPercentage).toBe(100);
    expect(mappedFpc.badgeVariant).toBe('brand');

    const inviteRow: OnboardRecordDto = {
      id: 'inv-1',
      recordType: 'invitation',
      fpcId: null,
      invitationId: 'inv-1',
      token: 'tok-abc',
      cin: null,
      name: 'Sunrise Producer Co.',
      location: 'Jajpur, Odisha',
      state: 'Odisha',
      district: 'Jajpur',
      farmers: 0,
      shareholders: 15,
      status: 'Pending',
      statusLabel: 'Invited',
      createdAtUtc: '2026-04-02T10:00:00Z',
    };

    const mappedInvite = mapOnboardDtoToFpcRecord(inviteRow);
    expect(mappedInvite.shareholders).toBe(15);
    expect(mappedInvite.progressPercentage).toBe(0);
  });

  it('resolves registration URLs and extracts token parameter safely', () => {
    expect(resolveRegistrationUrl(null)).toBe('');
    expect(resolveRegistrationUrl('https://portal.example.org/register?token=xyz')).toBe(
      'https://portal.example.org/register?token=xyz'
    );
    expect(resolveRegistrationUrl('register?token=abc')).toContain('/register?token=abc');

    expect(extractTokenFromRegistrationUrl('/register?token=tok-999')).toBe('tok-999');
    expect(extractTokenFromRegistrationUrl('/register')).toBeNull();
    expect(extractTokenFromRegistrationUrl(null)).toBeNull();
  });

  it('builds escaped CSV output for onboard records export', () => {
    const csv = buildOnboardRecordsCsv([
      {
        id: 'id-1',
        recordType: 'fpc',
        fpcId: 'id-1',
        name: 'Alpha "Agro" FPC',
        location: 'Puri, Odisha',
        state: 'Odisha',
        district: 'Puri',
        farmers: 45,
        shareholders: 10,
        status: 'Active',
        statusLabel: 'Active',
        createdAtUtc: '2026-04-01T10:00:00Z',
      },
    ]);

    const lines = csv.split('\n');
    expect(lines[0]).toBe('ID,Type,Name,Location,Farmers,Shareholders,Created At,Status');
    expect(lines[1]).toContain('"id-1","fpc","Alpha ""Agro"" FPC","Puri, Odisha",45,10,');
    expect(lines[1]).toContain('"Active"');
  });
});
