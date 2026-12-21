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

describe('mapFpcToRegistrationDrafts faceValuePerShare', () => {
  it('defaults to 10 for a new registration with no saved value', () => {
    expect(mapFpcToRegistrationDrafts(null, null, null).step3?.faceValuePerShare).toBe('10');
  });

  it('defaults to 10 when saved JSON and local draft are empty or blank', () => {
    const fpcDetails = {
      registrationDataJson: JSON.stringify({
        step3: { faceValuePerShare: '   ' },
      }),
    } as unknown as FpcDetailsDto;

    expect(
      mapFpcToRegistrationDrafts(fpcDetails, null, {
        step3: { faceValuePerShare: '' },
      }).step3?.faceValuePerShare
    ).toBe('10');
  });

  it('preserves the saved value from registration JSON over local draft and entity field', () => {
    const fpcDetails = {
      faceValuePerShare: 50,
      registrationDataJson: JSON.stringify({
        step3: { faceValuePerShare: '25' },
      }),
    } as unknown as FpcDetailsDto;

    expect(
      mapFpcToRegistrationDrafts(fpcDetails, null, {
        step3: { faceValuePerShare: '100' },
      }).step3?.faceValuePerShare
    ).toBe('25');
  });

  it('uses a non-empty local draft value when registration JSON has no face value', () => {
    expect(
      mapFpcToRegistrationDrafts(null, null, {
        step3: { faceValuePerShare: '100' },
      }).step3?.faceValuePerShare
    ).toBe('100');
  });

  it('falls back to fpcDetails.faceValuePerShare when JSON and draft have no value', () => {
    const fpcDetails = { faceValuePerShare: 20 } as unknown as FpcDetailsDto;

    expect(mapFpcToRegistrationDrafts(fpcDetails).step3?.faceValuePerShare).toBe('20');
  });
});
