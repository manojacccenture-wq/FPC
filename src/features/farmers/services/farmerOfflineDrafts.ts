import { offlineDb } from '../../../shared/offline/db';

const FORBIDDEN_OFFLINE_PII_KEYS = new Set([
  'aadhaarNumber',
  'aadhaarEncrypted',
  'accountNumber',
  'accountNumberEncrypted',
  'unmaskedValue',
]);

/**
 * Recursively strips sensitive plaintext Aadhaar / Bank Account fields before persisting
 * any non-PII offline form draft or mutation payload into Dexie IndexedDB.
 */
export function stripPiiForOfflineStorage<T extends Record<string, unknown>>(payload: T): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (FORBIDDEN_OFFLINE_PII_KEYS.has(key)) {
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = stripPiiForOfflineStorage(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? stripPiiForOfflineStorage(item as Record<string, unknown>)
          : item
      );
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export async function saveSafeOfflineFormDraft(
  fpcId: string,
  userId: string,
  formKey: string,
  payload: Record<string, unknown>
): Promise<void> {
  try {
    await offlineDb.initialize();
    const sanitized = stripPiiForOfflineStorage(payload);
    await offlineDb.formDrafts.put({
      id: `${fpcId}:${userId}:${formKey}`,
      fpcId,
      userId,
      formKey,
      dataJson: JSON.stringify(sanitized),
      lastSavedAtUtc: new Date().toISOString(),
    });
  } catch {
    // Non-blocking fallback when IndexedDB is restricted in tests/private browsing
  }
}

export async function loadSafeOfflineFormDraft(
  fpcId: string,
  userId: string,
  formKey: string
): Promise<Record<string, unknown> | null> {
  try {
    await offlineDb.initialize();
    const entry = await offlineDb.formDrafts.get(`${fpcId}:${userId}:${formKey}`);
    if (!entry) return null;
    return JSON.parse(entry.dataJson) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function queueSafeOfflineMutation(params: {
  fpcId: string;
  userId: string;
  entityType: 'farmer' | 'shareholder' | 'baseline';
  entityId: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: Record<string, unknown>;
}): Promise<void> {
  try {
    await offlineDb.initialize();
    const sanitized = stripPiiForOfflineStorage(params.payload);
    const id = `${params.entityType}:${params.entityId}:${Date.now()}`;
    await offlineDb.mutationsQueue.put({
      id,
      fpcId: params.fpcId,
      userId: params.userId,
      clientMutationId: id,
      entityType: params.entityType,
      entityId: params.entityId,
      operation: params.operation,
      baseSyncVersion: 1,
      payloadJson: JSON.stringify(sanitized),
      createdAtUtc: new Date().toISOString(),
      retryCount: 0,
    });
  } catch {
    // Non-blocking fallback in headless/test browsers
  }
}
