import { describe, expect, it } from 'vitest';
import type { FpcDetailsDto } from '../../fpc/api/fpcApi';
import { mapFpcToRegistrationDrafts } from './fpcFormMapper';

describe('mapFpcToRegistrationDrafts ROC office', () => {
  it('restores the ROC office from saved registration JSON', () => {
    const fpcDetails = {
      registrationDataJson: JSON.stringify({
        step1: { rocOffice: 'ROC Bhubaneswar' },
      }),
    } as unknown as FpcDetailsDto;

    expect(mapFpcToRegistrationDrafts(fpcDetails).step1?.rocOffice).toBe('ROC Bhubaneswar');
  });

  it('uses a local draft value when registration JSON has no ROC office', () => {
    expect(
      mapFpcToRegistrationDrafts(null, null, {
        step1: { rocOffice: 'ROC Kolkata' },
      }).step1?.rocOffice
    ).toBe('ROC Kolkata');
  });

  it('does not fabricate a ROC office from the FPC state or invitation details', () => {
    const fpcDetails = { state: 'Odisha' } as unknown as FpcDetailsDto;

    expect(
      mapFpcToRegistrationDrafts(fpcDetails, { companyName: 'Test FPC' }).step1?.rocOffice
    ).toBe('');
  });
});
