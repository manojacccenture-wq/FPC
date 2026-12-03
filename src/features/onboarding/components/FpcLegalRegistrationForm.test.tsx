import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { FpcLegalRegistrationForm } from './FpcLegalRegistrationForm';
import { evaluateStepStatuses } from '../services/registrationValidationService';
import { mapFpcToRegistrationDrafts } from '../utils/fpcFormMapper';

describe('FpcLegalRegistrationForm & Step 2 validation', () => {
  it('passes validation when all required Step 2 fields including additional license are valid', async () => {
    const onSubmit = vi.fn();
    render(
      <FpcLegalRegistrationForm
        initialData={{
          companyPan: 'AABCK6958C',
          companyTan: 'BBSK01233D',
          gstin: '21AABCK6958C1Z5',
          fssaiLicense: '12345678901234',
          seedLicense: 'SEED-001',
          fertilizerLicense: 'FERT-001',
          additionalLicenses: [
            {
              id: 'license-1',
              licenseType: 'Mandi License',
              licenseNumber: 'MND-100',
              issuingAuthority: 'APMC Board',
            },
          ],
        }}
        onSubmit={onSubmit}
        onPreviousStep={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Save and Continue/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        companyPan: 'AABCK6958C',
        additionalLicenses: [
          expect.objectContaining({
            id: 'license-1',
            licenseType: 'Mandi License',
            licenseNumber: 'MND-100',
            issuingAuthority: 'APMC Board',
          }),
        ],
      })
    );
  });

  it('normalizes legacy additionalLicenses missing id during draft mapping and passes Step 2 summary validation', () => {
    const drafts = mapFpcToRegistrationDrafts(
      {
        id: 'fpc-1',
        name: 'Test FPC',
        registrationDataJson: JSON.stringify({
          step2: {
            companyPan: 'AABCK6958C',
            companyTan: 'BBSK01233D',
            gstin: '21AABCK6958C1Z5',
            fssaiLicense: '12345678901234',
            seedLicense: 'SEED-001',
            fertilizerLicense: 'FERT-001',
            additionalLicenses: [
              {
                licenseType: 'Mandi License',
                licenseNumber: 'MND-100',
                issuingAuthority: 'APMC Board',
              },
            ],
          },
        }),
      } as unknown as Parameters<typeof mapFpcToRegistrationDrafts>[0],
      null,
      null
    );

    expect(drafts.step2?.additionalLicenses?.[0]?.id).toBe('license-1');
    const summary = evaluateStepStatuses(drafts);
    expect(summary.errorsByStep[2]).toEqual([]);
    expect(summary.stepStatuses[2]).toBe('completed');
  });

  it('reports only missing fields when partial data is entered and calls onLiveDraftChange on blur', () => {
    const onLiveDraftChange = vi.fn();
    render(
      <FpcLegalRegistrationForm
        initialData={{
          companyPan: 'AABCK6958C',
          companyTan: 'BBSK01233D',
          gstin: '21AABCK6958C1Z5',
          fssaiLicense: '12345678901234',
          seedLicense: 'SEED-001',
          fertilizerLicense: 'FERT-001',
          additionalLicenses: [
            {
              id: 'license-1',
              licenseType: 'Mandi License',
              licenseNumber: '',
              issuingAuthority: '',
            },
          ],
        }}
        onSubmit={vi.fn()}
        onLiveDraftChange={onLiveDraftChange}
        onPreviousStep={vi.fn()}
      />
    );

    const numInput = document.getElementById('license-number-0') as HTMLInputElement;
    fireEvent.change(numInput, { target: { value: 'MND-999' } });
    fireEvent.blur(numInput);

    expect(onLiveDraftChange).toHaveBeenCalled();

    const partialSummary = evaluateStepStatuses({
      step1: null,
      step2: {
        companyPan: 'AABCK6958C',
        companyTan: 'BBSK01233D',
        gstin: '21AABCK6958C1Z5',
        fssaiLicense: '12345678901234',
        seedLicense: 'SEED-001',
        fertilizerLicense: 'FERT-001',
        additionalLicenses: [
          {
            id: 'license-1',
            licenseType: 'Mandi License',
            licenseNumber: 'MND-999',
            issuingAuthority: '',
          },
        ],
      },
      step3: null,
      step4: null,
      step5: null,
      step6: null,
      step7: null,
    });
    expect(partialSummary.errorsByStep[2]?.map((e) => e.message)).toEqual(['Issuing authority is required']);
  });

  it('excludes completely untouched empty additional-license row from validation and normalizes missing legacy keys', () => {
    const untouchedSummary = evaluateStepStatuses({
      step1: null,
      step2: {
        companyPan: 'AABCK6958C',
        companyTan: 'BBSK01233D',
        gstin: '21AABCK6958C1Z5',
        fssaiLicense: '12345678901234',
        seedLicense: 'SEED-001',
        fertilizerLicense: 'FERT-001',
        additionalLicenses: [
          {
            id: 'license-1',
            licenseType: '',
            licenseNumber: '',
            issuingAuthority: '',
          },
        ],
      },
      step3: null,
      step4: null,
      step5: null,
      step6: null,
      step7: null,
    });
    expect(untouchedSummary.errorsByStep[2]).toEqual([]);
    expect(untouchedSummary.stepStatuses[2]).toBe('completed');

    const legacySummary = evaluateStepStatuses({
      step1: null,
      step2: { companyPan: 'AABCK6958C' },
      step3: null,
      step4: null,
      step5: null,
      step6: null,
      step7: null,
    });
    const messages = legacySummary.errorsByStep[2]?.map((e) => e.message) ?? [];
    expect(messages.some((m) => m.includes('received undefined'))).toBe(false);
    expect(messages).toContain('Seed license number is required');
    expect(messages).toContain('Fertilizer license number is required');
  });
});
