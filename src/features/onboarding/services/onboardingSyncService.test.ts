import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../app/store', () => ({ store: { dispatch: vi.fn() } }));
vi.mock('../api/invitation.api', () => ({
  invitationApi: { clearOnboardingDraft: vi.fn(async () => undefined) },
}));

const queue = new Map<string, { id: string; entityType: string; payloadJson: string; retryCount: number }>();

vi.mock('../../../shared/offline/db', () => ({
  offlineDb: {
    mutationsQueue: {
      toArray: async () => Array.from(queue.values()),
      count: async () => queue.size,
      put: async (record: { id: string }) => {
        queue.set(record.id, record as never);
      },
      delete: async (id: string) => {
        queue.delete(id);
      },
    },
  },
}));

const { onboardingSyncService } = await import('./onboardingSyncService');

describe('onboardingSyncService queue routing', () => {
  beforeEach(() => {
    queue.clear();
    vi.clearAllMocks();
  });

  it('replays only onboarding records and never a farmer or baseline draft', async () => {
    queue.set('farmer-record', {
      id: 'farmer-record',
      entityType: 'farmer',
      payloadJson: JSON.stringify({ fullName: 'Sita Devi' }),
      retryCount: 0,
    });
    queue.set('onboarding-record', {
      id: 'onboarding-record',
      entityType: 'onboarding',
      payloadJson: JSON.stringify({ token: 'invite-token', fullName: 'Sita Devi' }),
      retryCount: 0,
    });

    const executeMutation = vi.fn(async () => undefined);
    await onboardingSyncService.processPendingSubmissions(executeMutation);

    expect(executeMutation).toHaveBeenCalledTimes(1);
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'invite-token' })
    );
    expect(queue.has('onboarding-record')).toBe(false);
    // The un-replayable farmer draft stays queued until it is resumed in the wizard.
    expect(queue.has('farmer-record')).toBe(true);
  });
});
