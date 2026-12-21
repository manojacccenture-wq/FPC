import { useSyncExternalStore } from 'react';

/**
 * Module-level flag that switches the application into route-based DEMO MODE.
 *
 * While active, `baseQueryWithReauth` intercepts every business API request and
 * answers it from the in-memory demo backend. Auth and user-tour endpoints stay
 * untouched. Demo business data is never persisted anywhere.
 */
export interface DemoModeSnapshot {
  active: boolean;
  tourId: string | null;
}

let snapshot: DemoModeSnapshot = { active: false, tourId: null };
const listeners = new Set<() => void>();

function emit(next: DemoModeSnapshot): void {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function setDemoModeActive(tourId: string): void {
  if (snapshot.active && snapshot.tourId === tourId) return;
  emit({ active: true, tourId });
}

export function clearDemoMode(): void {
  if (!snapshot.active && snapshot.tourId === null) return;
  emit({ active: false, tourId: null });
}

export function isDemoModeActive(): boolean {
  return snapshot.active;
}

export function getDemoModeTourId(): string | null {
  return snapshot.tourId;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): DemoModeSnapshot {
  return snapshot;
}

/** React hook that re-renders when DEMO MODE turns on or off. */
export function useDemoMode(): DemoModeSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
