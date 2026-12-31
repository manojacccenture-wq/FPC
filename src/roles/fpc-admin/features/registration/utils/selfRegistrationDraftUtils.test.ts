import { describe, expect, it } from 'vitest';
import type { FpcDetailsDto } from '../../../../../features/fpc/api/fpcApi';
import type { RegistrationStepDrafts } from '../../../../../features/onboarding/utils/fpcFormMapper';
import {
  applyActiveStepCapture,
  isFpcRegistrationLocked,
  mergeSelfRegistrationDrafts,
  mergeServerStepErrors,
} from './selfRegistrationDraftUtils';

const baseServerDrafts: RegistrationStepDrafts = {
  step1: { legalName: 'Server FPC' },
  step2: { companyPan: 'AABCS1234D' },
  step3: null,
  step4: null,
  step5: {
    incorporationCertName: 'server-coi.pdf',
    documentIds: { incorporationCertName: 'doc-server-1' },
  },
  step6: null,
  step7: null,
};

describe('selfRegistrationDraftUtils', () => {
  it('merges unsaved edits over server drafts while preserving server Step 5 documentIds', () => {
    const merged = mergeSelfRegistrationDrafts(baseServerDrafts, {
      step1: { legalName: 'Edited FPC' },
      step5: {
        panCertName: 'local-pan.pdf',
        documentIds: { panCertName: 'doc-local-2' },
      },
    });

    expect(merged.step1?.legalName).toBe('Edited FPC');
    expect(merged.step2?.companyPan).toBe('AABCS1234D');
    expect(merged.step5?.documentIds).toEqual({
      incorporationCertName: 'doc-server-1',
      panCertName: 'doc-local-2',
    });
  });

  it('captures active step 5 values, existing documentIds, and pending files cleanly', () => {
    const mockFile = new File(['%PDF'], 'new-pan.pdf', { type: 'application/pdf' });
    const result = applyActiveStepCapture({
      currentStep: 5,
      activeData: {
        values: { panCertName: 'new-pan.pdf' },
        files: { panCertName: mockFile },
      },
      unsavedStepDrafts: {},
      pendingFiles: {},
      currentStepFiveDocumentIds: { incorporationCertName: 'doc-server-1' },
    });

    expect(result.didCapture).toBe(true);
    expect(result.nextUnsaved.step5).toEqual({
      panCertName: 'new-pan.pdf',
      documentIds: { incorporationCertName: 'doc-server-1' },
    });
    expect(result.nextPendingFiles.step5?.panCertName).toBe(mockFile);
  });

  it('ignores active step capture for Step 8 Final Review or missing active data', () => {
    const result = applyActiveStepCapture({
      currentStep: 8,
      activeData: { values: {} },
      unsavedStepDrafts: { step1: { legalName: 'Kept' } },
      pendingFiles: {},
    });

    expect(result.didCapture).toBe(false);
    expect(result.nextUnsaved).toEqual({ step1: { legalName: 'Kept' } });
  });

  it('merges server step validation errors over client errors only for affected steps', () => {
    const clientErrors = {
      1: [
        {
          step: 1,
          stepTitle: 'Basic Details',
          field: 'cin',
          message: 'Client CIN msg',
          selector: '#fpc-cin',
        },
      ],
      2: [
        {
          step: 2,
          stepTitle: 'Legal & Registration',
          field: 'companyPan',
          message: 'Client PAN msg',
          selector: '#fpc-company-pan',
        },
      ],
    };

    const merged = mergeServerStepErrors(clientErrors, [
      {
        step: 1,
        stepTitle: 'Basic Details',
        field: 'cin',
        message: 'Server CIN conflict',
        selector: '#fpc-cin',
      },
    ]);

    expect(merged[1]).toHaveLength(1);
    expect(merged[1][0].message).toBe('Server CIN conflict');
    expect(merged[2]).toEqual(clientErrors[2]);
  });

  it('detects submitted or approved FPC status accurately', () => {
    expect(isFpcRegistrationLocked(undefined)).toBe(false);
    expect(isFpcRegistrationLocked({ status: 'Onboarding', statusLabel: 'Draft' } as FpcDetailsDto)).toBe(false);
    expect(isFpcRegistrationLocked({ status: 'Onboarding', statusLabel: 'Pending Review' } as FpcDetailsDto)).toBe(true);
    expect(isFpcRegistrationLocked({ status: 'Active', statusLabel: 'Draft' } as FpcDetailsDto)).toBe(true);
    expect(isFpcRegistrationLocked({ status: 'Onboarding', statusLabel: 'Active' } as FpcDetailsDto)).toBe(true);
  });
});
