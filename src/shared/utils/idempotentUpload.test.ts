import { describe, expect, it, vi } from 'vitest';
import { runIdempotentFileUploads } from './idempotentUpload';

describe('runIdempotentFileUploads', () => {
  it('reuses idempotency keys after failure and deduplicates completed uploads on retry', async () => {
    const fileA = new File(['a'], 'doc-a.pdf', { type: 'application/pdf' });
    const fileB = new File(['b'], 'doc-b.pdf', { type: 'application/pdf' });

    const uploadedCache = new WeakMap<File, { documentId: string }>();
    const idempotencyCache = new WeakMap<File, string>();
    const seenKeysForB: string[] = [];

    const performUpload = vi
      .fn()
      .mockImplementationOnce(async ({ key }: { key: string }) => {
        expect(key).toBe('slotA');
        return { documentId: 'doc-1' };
      })
      .mockImplementationOnce(async ({ idempotencyKey }: { idempotencyKey: string }) => {
        seenKeysForB.push(idempotencyKey);
        throw new Error('Network error');
      })
      .mockImplementationOnce(async ({ idempotencyKey }: { idempotencyKey: string }) => {
        seenKeysForB.push(idempotencyKey);
        return { documentId: 'doc-2' };
      });

    const firstAttempt = await runIdempotentFileUploads(
      [
        { key: 'slotA', file: fileA },
        { key: 'slotB', file: fileB },
      ],
      uploadedCache,
      idempotencyCache,
      performUpload
    );

    expect(firstAttempt.failedItem?.key).toBe('slotB');
    expect(firstAttempt.uploaded.get('slotA')).toEqual({ documentId: 'doc-1' });

    const retryAttempt = await runIdempotentFileUploads(
      [
        { key: 'slotA', file: fileA },
        { key: 'slotB', file: fileB },
      ],
      uploadedCache,
      idempotencyCache,
      performUpload
    );

    expect(retryAttempt.failedItem).toBeUndefined();
    expect(retryAttempt.uploaded.get('slotA')).toEqual({ documentId: 'doc-1' });
    expect(retryAttempt.uploaded.get('slotB')).toEqual({ documentId: 'doc-2' });
    expect(performUpload).toHaveBeenCalledTimes(3);
    expect(seenKeysForB).toHaveLength(2);
    expect(seenKeysForB[0]).toBe(seenKeysForB[1]);
  });
});
