import { describe, expect, it, beforeEach } from 'vitest';
import {
  calculateRegistrationProgress,
  getSavedWizardStepsCount,
} from './registrationProgress';

describe('registrationProgress', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns 100% for registered active FPCs and Completed invitations', () => {
    const active = calculateRegistrationProgress({ status: 'Active', isRegisteredFpc: true });
    expect(active.percentage).toBe(100);
    expect(active.badgeVariant).toBe('brand');

    const completed = calculateRegistrationProgress({ status: 'Completed' });
    expect(completed.percentage).toBe(100);
    expect(completed.completedStepsCount).toBe(8);
  });

  it('preserves Revoked and Expired lifecycle statuses at 0%', () => {
    expect(calculateRegistrationProgress({ status: 'Revoked' }).label).toBe('Invited (Revoked)');
    expect(calculateRegistrationProgress({ status: 'Expired' }).label).toBe('Invited (Expired)');
  });

  it('computes partial progress from saved localStorage draft steps', () => {
    localStorage.setItem('fpc_step1_tok-1', JSON.stringify({ legalName: 'Kisan FPC' }));
    localStorage.setItem('fpc_step2_tok-1', JSON.stringify({ cin: 'U12345' }));

    expect(getSavedWizardStepsCount('tok-1')).toBe(2);
    const progress = calculateRegistrationProgress({ status: 'InProgress', token: 'tok-1' });
    expect(progress.percentage).toBe(25);
    expect(progress.label).toBe('Registration started: 25%');

    localStorage.setItem('fpc_completed_tok-1', 'true');
    expect(getSavedWizardStepsCount('tok-1')).toBe(8);
  });
});
