import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
  completedKey,
  registrationDraftStorage,
  stepDraftKey,
  tokenMapKey,
} from './registrationDraftStorage';

vi.mock('../../home-tour/demo/demoMode', () => ({
  isDemoModeActive: () => false,
}));

vi.mock('../../../shared/offline/db', () => ({
  offlineDb: {
    initialize: vi.fn().mockResolvedValue(undefined),
    formDrafts: {
      put: vi.fn().mockResolvedValue(undefined),
      get: vi.fn().mockResolvedValue(undefined),
      where: vi.fn(() => ({
        equals: vi.fn(() => ({
          toArray: vi.fn().mockResolvedValue([]),
          first: vi.fn().mockResolvedValue(undefined),
          delete: vi.fn().mockResolvedValue(undefined),
        })),
      })),
    },
  },
}));

describe('registrationDraftStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('resolves a direct draft token hit from localStorage', () => {
    localStorage.setItem(stepDraftKey(1, 'tok-direct'), JSON.stringify({ legalName: 'Green FPO' }));
    expect(registrationDraftStorage.resolveDraftKey('tok-direct')).toBe('tok-direct');
  });

  it('resolves an invitation UUID via cached token map', () => {
    localStorage.setItem(stepDraftKey(1, 'tok-real'), JSON.stringify({ legalName: 'Mapped FPO' }));
    localStorage.setItem(tokenMapKey('inv-uuid-1'), 'tok-real');

    expect(registrationDraftStorage.resolveDraftKey('inv-uuid-1')).toBe('tok-real');
  });

  it('scans step 1 drafts by companyName or email and caches the token mapping', () => {
    localStorage.setItem(
      stepDraftKey(1, 'tok-scan'),
      JSON.stringify({ legalName: 'Sahyadri Agro FPC', contactEmail: 'admin@sahyadri.in' })
    );

    const resolved = registrationDraftStorage.resolveDraftKey({
      tokenOrId: 'inv-uuid-2',
      companyName: 'Sahyadri Agro',
    });

    expect(resolved).toBe('tok-scan');
    expect(localStorage.getItem(tokenMapKey('inv-uuid-2'))).toBe('tok-scan');

    const resolvedByEmail = registrationDraftStorage.resolveDraftKey({
      email: 'ADMIN@SAHYADRI.IN',
    });
    expect(resolvedByEmail).toBe('tok-scan');
  });

  it('saves, reads all steps, marks completed, and clears onboarding drafts', async () => {
    registrationDraftStorage.saveStepDraft('tok-life', 1, { legalName: 'Valley FPC' });
    registrationDraftStorage.saveStepDraft('tok-life', 3, { bankName: 'SBI' });
    registrationDraftStorage.markCompleted('tok-life');

    expect(registrationDraftStorage.getStepDraft<{ legalName: string }>('tok-life', 1)).toEqual({
      legalName: 'Valley FPC',
    });

    const all = registrationDraftStorage.getAllDrafts('tok-life');
    expect(all.step1).toEqual({ legalName: 'Valley FPC' });
    expect(all.step2).toBeNull();
    expect(all.step3).toEqual({ bankName: 'SBI' });
    expect(localStorage.getItem(completedKey('tok-life'))).toBe('true');

    await registrationDraftStorage.clearOnboardingDraft('tok-life');
    expect(localStorage.getItem(stepDraftKey(1, 'tok-life'))).toBeNull();
    expect(localStorage.getItem(stepDraftKey(3, 'tok-life'))).toBeNull();
    expect(localStorage.getItem(completedKey('tok-life'))).toBeNull();
  });

  it('handles corrupt JSON gracefully without throwing', () => {
    localStorage.setItem(stepDraftKey(1, 'tok-bad'), '{not valid json');
    expect(registrationDraftStorage.getStepDraft('tok-bad', 1)).toBeNull();
  });

  it('caches token mappings and counts completed local steps', () => {
    registrationDraftStorage.saveTokenMapping('tok-mapped', 'inv-99', 'Green Fields FPC');
    registrationDraftStorage.saveStepDraft('tok-mapped', 1, { legalName: 'Green Fields FPC' });
    registrationDraftStorage.saveStepDraft('tok-mapped', 2, { pan: 'AABCG1234F' });

    expect(
      registrationDraftStorage.countCompletedLocalSteps({
        tokenOrId: 'inv-99',
        companyName: 'Green Fields FPC',
      })
    ).toBe(2);

    registrationDraftStorage.markCompleted('tok-mapped');
    expect(registrationDraftStorage.countCompletedLocalSteps('inv-99')).toBe(8);
  });
});
