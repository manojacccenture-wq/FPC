import { useEffect } from 'react';

/**
 * Registers a native `beforeunload` confirmation prompt while `isDirty` is true,
 * protecting unsaved wizard changes against accidental tab closes or reloads.
 */
export function useUnsavedChangesWarning(isDirty: boolean, message?: string): void {
  useEffect(() => {
    if (!isDirty) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message ?? '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty, message]);
}
