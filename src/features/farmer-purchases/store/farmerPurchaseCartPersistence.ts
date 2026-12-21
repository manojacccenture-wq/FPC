import type { FarmerCartItemState } from '../types/farmerPurchase.types';
import { isDemoModeActive } from '../../home-tour/demo/demoMode';

const STORAGE_PREFIX = 'farmer_purchase_cart:v1:';

interface PersistedFarmerCartPayload {
  version: 1;
  fpcId: string;
  userId: string;
  updatedAtUtc: string;
  items: FarmerCartItemState[];
}

function buildStorageKey(fpcId?: string | null, userId?: string | null): string | null {
  if (!fpcId || !userId) return null;
  return `${STORAGE_PREFIX}${fpcId}:${userId}`;
}

export function readFarmerScopedCart(fpcId?: string | null, userId?: string | null): FarmerCartItemState[] {
  if (isDemoModeActive() || typeof window === 'undefined') return [];
  const key = buildStorageKey(fpcId, userId);
  if (!key) return [];
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<PersistedFarmerCartPayload> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      parsed.fpcId !== fpcId ||
      parsed.userId !== userId ||
      !Array.isArray(parsed.items)
    ) {
      return [];
    }
    return parsed.items.filter(
      (item): item is FarmerCartItemState =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function writeFarmerScopedCart(
  fpcId: string | null | undefined,
  userId: string | null | undefined,
  items: ReadonlyArray<FarmerCartItemState>
): void {
  if (isDemoModeActive() || typeof window === 'undefined') return;
  const key = buildStorageKey(fpcId, userId);
  if (!key) return;
  try {
    if (items.length === 0) {
      window.sessionStorage.removeItem(key);
      return;
    }
    const payload: PersistedFarmerCartPayload = {
      version: 1,
      fpcId: fpcId!,
      userId: userId!,
      updatedAtUtc: new Date().toISOString(),
      items: items.map((item) => ({ ...item })),
    };
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function clearFarmerScopedCart(fpcId?: string | null, userId?: string | null): void {
  if (isDemoModeActive() || typeof window === 'undefined') return;
  try {
    if (fpcId && userId) {
      const key = buildStorageKey(fpcId, userId);
      if (key) window.sessionStorage.removeItem(key);
      return;
    }
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const storageKey = window.sessionStorage.key(i);
      if (storageKey && storageKey.startsWith(STORAGE_PREFIX)) keysToDelete.push(storageKey);
    }
    keysToDelete.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Ignore storage errors.
  }
}
