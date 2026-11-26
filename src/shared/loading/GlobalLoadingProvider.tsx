import React, { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { GlobalLoadingOverlay } from './GlobalLoadingOverlay';

export interface PageLoadingOptions {
  /** Message announced and shown inside the overlay. */
  message?: string;
  /** Optional genuine progress (0-100). Omit for indeterminate work. */
  progress?: number | null;
}

interface LoadingState {
  activeCount: number;
  message: string;
  progress: number | null;
}

export interface GlobalLoadingContextValue {
  isPageLoading: boolean;
  message: string;
  progress: number | null;
  /**
   * Shows the page overlay and returns an idempotent release function.
   * Nested calls are reference-counted, so a short child task cannot hide
   * the overlay while a parent task is still running.
   */
  showPageLoading: (options?: PageLoadingOptions) => () => void;
  /** Runs a task with the overlay visible, always releasing it afterwards. */
  withPageLoading: <T>(task: () => Promise<T>, options?: PageLoadingOptions) => Promise<T>;
}

const DEFAULT_MESSAGE = 'Please wait…';

const GlobalLoadingContext = createContext<GlobalLoadingContextValue | undefined>(undefined);

export const GlobalLoadingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<LoadingState>({
    activeCount: 0,
    message: DEFAULT_MESSAGE,
    progress: null,
  });

  const showPageLoading = useCallback((options?: PageLoadingOptions): (() => void) => {
    let released = false;

    setState((prev) => ({
      activeCount: prev.activeCount + 1,
      message: options?.message ?? prev.message ?? DEFAULT_MESSAGE,
      progress: options?.progress !== undefined ? options.progress : prev.progress,
    }));

    return () => {
      if (released) return;
      released = true;
      setState((prev) => {
        const activeCount = Math.max(0, prev.activeCount - 1);
        return activeCount === 0
          ? { activeCount: 0, message: DEFAULT_MESSAGE, progress: null }
          : { ...prev, activeCount };
      });
    };
  }, []);

  const withPageLoading = useCallback(
    async <T,>(task: () => Promise<T>, options?: PageLoadingOptions): Promise<T> => {
      const release = showPageLoading(options);
      try {
        return await task();
      } finally {
        release();
      }
    },
    [showPageLoading]
  );

  const value = useMemo<GlobalLoadingContextValue>(
    () => ({
      isPageLoading: state.activeCount > 0,
      message: state.message,
      progress: state.progress,
      showPageLoading,
      withPageLoading,
    }),
    [state, showPageLoading, withPageLoading]
  );

  return (
    <GlobalLoadingContext.Provider value={value}>
      {children}
      <GlobalLoadingOverlay
        isOpen={state.activeCount > 0}
        message={state.message}
        progress={state.progress}
      />
    </GlobalLoadingContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const usePageLoading = (): GlobalLoadingContextValue => {
  const context = useContext(GlobalLoadingContext);
  if (!context) {
    throw new Error('usePageLoading must be used within a GlobalLoadingProvider');
  }
  return context;
};
