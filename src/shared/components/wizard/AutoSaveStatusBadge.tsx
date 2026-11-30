import React from 'react';
import { AlertCircle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';

export type AutoSaveState = 'idle' | 'saving' | 'saved_local' | 'saved_server' | 'sync_pending' | 'error';

export interface AutoSaveStatusBadgeProps {
  saveState: AutoSaveState;
  lastSavedAt?: string;
  completionPercent?: number;
  errorMessage?: string;
  onRetry?: () => void;
  className?: string;
}

const STATE_LABELS: Record<AutoSaveState, string> = {
  idle: 'Draft auto-saves on this device',
  saving: 'Saving draft...',
  saved_local: 'Saved locally',
  saved_server: 'Saved',
  sync_pending: 'Queued for offline sync',
  error: 'Save failed',
};

/**
 * Compact status indicator showing local/server draft persistence, optional completion
 * percentage, last saved timestamp, and retry action on failure.
 */
export const AutoSaveStatusBadge: React.FC<AutoSaveStatusBadgeProps> = ({
  saveState,
  lastSavedAt,
  completionPercent,
  errorMessage,
  onRetry,
  className,
}) => {
  const parts: string[] = [];
  if (typeof completionPercent === 'number') {
    parts.push(`${Math.max(0, Math.min(100, Math.round(completionPercent)))}% complete`);
  }
  parts.push(saveState === 'error' && errorMessage ? errorMessage : STATE_LABELS[saveState]);
  if (lastSavedAt && saveState !== 'saving' && saveState !== 'error') {
    parts.push(lastSavedAt);
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-2 text-xs font-medium',
        saveState === 'error'
          ? 'text-danger'
          : saveState === 'sync_pending'
            ? 'text-amber-700'
            : saveState === 'saved_server' || saveState === 'saved_local'
              ? 'text-emerald-700'
              : 'text-secondary',
        className
      )}
    >
      {saveState === 'saving' && <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {(saveState === 'saved_local' || saveState === 'saved_server') && (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      )}
      {saveState === 'sync_pending' && <Clock className="w-3.5 h-3.5 shrink-0" />}
      {saveState === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}

      <span>{parts.join(' · ')}</span>

      {saveState === 'error' && onRetry && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onRetry}
          className="text-danger hover:text-danger underline h-auto px-1 py-0"
        >
          Retry
        </Button>
      )}
    </div>
  );
};
