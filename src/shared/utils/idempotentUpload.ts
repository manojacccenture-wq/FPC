export interface IdempotentUploadEntry {
  key: string;
  file?: File | null;
}

export interface IdempotentUploadFailure {
  key: string;
  fileName: string;
  error: unknown;
}

export interface IdempotentUploadBatchResult<TResult> {
  uploaded: Map<string, TResult>;
  failedItem?: IdempotentUploadFailure;
}

/**
 * Returns the stable per-File idempotency key stored in `idempotencyCache`,
 * generating one on first upload attempt so retries never duplicate cloud files.
 */
export function getOrCreateFileIdempotencyKey(
  file: File,
  idempotencyCache: WeakMap<File, string>
): string {
  const existing = idempotencyCache.get(file);
  if (existing) {
    return existing;
  }

  const generated = crypto.randomUUID();
  idempotencyCache.set(file, generated);
  return generated;
}

/**
 * Uploads queued `File` entries sequentially with per-File `WeakMap` result deduplication
 * and stable `crypto.randomUUID()` idempotency keys. Halts at the first failure while
 * returning already-uploaded results so retries resume cleanly from the failed item.
 */
export async function runIdempotentFileUploads<TResult>(
  entries: readonly IdempotentUploadEntry[],
  uploadedCache: WeakMap<File, TResult>,
  idempotencyCache: WeakMap<File, string>,
  performUpload: (args: { key: string; file: File; idempotencyKey: string }) => Promise<TResult>
): Promise<IdempotentUploadBatchResult<TResult>> {
  const uploaded = new Map<string, TResult>();

  for (const entry of entries) {
    if (!entry.file) continue;

    const cached = uploadedCache.get(entry.file);
    if (cached !== undefined) {
      uploaded.set(entry.key, cached);
      continue;
    }

    const idempotencyKey = getOrCreateFileIdempotencyKey(entry.file, idempotencyCache);
    try {
      const result = await performUpload({
        key: entry.key,
        file: entry.file,
        idempotencyKey,
      });
      uploadedCache.set(entry.file, result);
      uploaded.set(entry.key, result);
    } catch (error) {
      return {
        uploaded,
        failedItem: {
          key: entry.key,
          fileName: entry.file.name,
          error,
        },
      };
    }
  }

  return { uploaded };
}
