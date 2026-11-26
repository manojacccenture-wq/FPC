import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ProgressBar } from '../components/ProgressBar';

export interface GlobalLoadingOverlayProps {
  isOpen: boolean;
  message: string;
  progress?: number | null;
}

export const GlobalLoadingOverlay: React.FC<GlobalLoadingOverlayProps> = ({
  isOpen,
  message,
  progress,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    containerRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocusedRef.current?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const hasProgress = typeof progress === 'number' && Number.isFinite(progress);
  const clampedProgress = hasProgress ? Math.min(100, Math.max(0, Math.round(progress))) : 0;

  return createPortal(
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={message}
      tabIndex={-1}
      data-testid="global-loading-overlay"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0E1B16]/45 backdrop-blur-[2px] px-4 outline-none"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        // The overlay has no interactive controls, so Tab must not reach the page behind it.
        if (event.key === 'Tab') event.preventDefault();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-neutral-200/80 shadow-xl p-6 sm:p-7 flex flex-col items-center text-center">
        <div
          aria-hidden="true"
          className="w-10 h-10 rounded-full border-4 border-brand/20 border-t-brand animate-spin"
        />
        <p className="mt-4 text-sm font-semibold text-primary">{message}</p>
        {hasProgress ? (
          <div className="w-full mt-4 space-y-2">
            <ProgressBar percent={clampedProgress} size="sm" />
            <span className="text-xs font-medium text-secondary tabular-nums" aria-hidden="true">
              {clampedProgress}%
            </span>
          </div>
        ) : (
          <p className="mt-1 text-xs text-secondary">This may take a few moments.</p>
        )}
      </div>
    </div>,
    document.body
  );
};
