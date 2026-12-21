import type { CartItemState } from '../types/supplierProcurement.types';
import { isDemoModeActive } from '../../home-tour/demo/demoMode';

const CART_STORAGE_PREFIX = 'sp_cart:v1:';

interface PersistedCartPayload {
  version: 1;
  fpcId: string;
  userId: string;
  updatedAtUtc: string;
  items: CartItemState[];
}

function buildCartStorageKey(fpcId?: string | null, userId?: string | null): string | null {
  if (!fpcId || !userId) return null;
  return `${CART_STORAGE_PREFIX}${fpcId}:${userId}`;
}

export function readScopedCart(
  fpcId?: string | null,
  userId?: string | null
): CartItemState[] {
  if (isDemoModeActive() || typeof window === 'undefined') return [];
  const key = buildCartStorageKey(fpcId, userId);
  if (!key) return [];
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<PersistedCartPayload> | null;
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
      (item): item is CartItemState =>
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

export function writeScopedCart(
  fpcId: string | null | undefined,
  userId: string | null | undefined,
  items: ReadonlyArray<CartItemState>
): void {
  if (isDemoModeActive() || typeof window === 'undefined') return;
  const key = buildCartStorageKey(fpcId, userId);
  if (!key) return;
  try {
    if (items.length === 0) {
      window.sessionStorage.removeItem(key);
      return;
    }
    const payload: PersistedCartPayload = {
      version: 1,
      fpcId: fpcId!,
      userId: userId!,
      updatedAtUtc: new Date().toISOString(),
      items: items.map((item) => ({ ...item })),
    };
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearScopedCart(
  fpcId?: string | null,
  userId?: string | null
): void {
  if (isDemoModeActive() || typeof window === 'undefined') return;
  try {
    if (fpcId && userId) {
      const key = buildCartStorageKey(fpcId, userId);
      if (key) window.sessionStorage.removeItem(key);
      return;
    }
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const storageKey = window.sessionStorage.key(i);
      if (storageKey && storageKey.startsWith(CART_STORAGE_PREFIX)) {
        keysToDelete.push(storageKey);
      }
    }
    keysToDelete.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}
