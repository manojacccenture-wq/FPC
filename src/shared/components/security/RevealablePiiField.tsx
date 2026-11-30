import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';

const DEFAULT_AUTO_HIDE_MS = 30_000;

export interface RevealablePiiFieldProps {
  /** Unique identifier pairing record ID + field key so navigating records auto-clears revealed values. */
  recordKey: string;
  label: string;
  maskedValue: string;
  canReveal: boolean;
  onReveal: () => Promise<string>;
  autoHideMs?: number;
  helperText?: string;
  revealButtonLabel?: string;
  hideButtonLabel?: string;
  className?: string;
}

interface EphemeralRevealedState {
  recordKey: string;
  value: string;
}

/**
 * Displays a masked sensitive identifier (e.g. Aadhaar `••••••••7216` or Bank Account `••••••••4391`)
 * and fetches plaintext strictly in ephemeral local React state on an explicit audited user click.
 * Never persists revealed plaintext in Redux, localStorage, IndexedDB, or URLs.
 */
export const RevealablePiiField: React.FC<RevealablePiiFieldProps> = ({
  recordKey,
  label,
  maskedValue,
  canReveal,
  onReveal,
  autoHideMs = DEFAULT_AUTO_HIDE_MS,
  helperText,
  revealButtonLabel = 'Reveal securely',
  hideButtonLabel = 'Hide',
  className,
}) => {
  const [revealed, setRevealed] = useState<EphemeralRevealedState | null>(null);
  const [isRevealing, setIsRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);

  const activePlaintext = revealed?.recordKey === recordKey ? revealed.value : null;
  const isRevealed = activePlaintext !== null;

  useEffect(() => {
    if (!isRevealed || autoHideMs <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setRevealed((current) => (current?.recordKey === recordKey ? null : current));
    }, autoHideMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isRevealed, recordKey, autoHideMs]);

  const handleToggleReveal = async () => {
    if (isRevealed) {
      setRevealed(null);
      setRevealError(null);
      return;
    }

    if (!canReveal || isRevealing) {
      return;
    }

    setIsRevealing(true);
    setRevealError(null);
    try {
      const plaintext = await onReveal();
      setRevealed({ recordKey, value: plaintext });
    } catch (err: unknown) {
      const retrySeconds = extractRetryAfterSeconds(err);
      if (retrySeconds !== null) {
        setRevealError(
          `Rate limit reached (HTTP 429). Please retry after ${retrySeconds} second${retrySeconds === 1 ? '' : 's'}.`
        );
      } else {
        setRevealError('Unable to reveal value. Verify your permissions and try again.');
      }
    } finally {
      setIsRevealing(false);
    }
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-secondary flex items-center gap-1.5">
          <Lock className="w-3 h-3 text-neutral-500 shrink-0" />
          {label}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-control border border-default bg-neutral-50/70 px-3 py-2">
        <span
          className={cn(
            'text-sm font-mono tracking-wide select-all',
            isRevealed ? 'text-primary font-semibold' : 'text-secondary'
          )}
          data-testid="pii-field-value"
        >
          {isRevealed ? activePlaintext : maskedValue}
        </span>

        {canReveal && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleToggleReveal}
            isLoading={isRevealing}
            leadingIcon={
              isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />
            }
            className="text-brand hover:text-brand h-auto px-2 py-1 shrink-0"
          >
            {isRevealed ? hideButtonLabel : revealButtonLabel}
          </Button>
        )}
      </div>

      {isRevealed && autoHideMs > 0 && (
        <p className="text-[11px] text-amber-700">
          Temporarily revealed (logged for audit) · Auto-hides in {Math.round(autoHideMs / 1000)}s
        </p>
      )}
      {!isRevealed && helperText && <p className="text-[11px] text-secondary">{helperText}</p>}
      {revealError && (
        <p role="alert" className="text-[11px] font-medium text-danger">
          {revealError}
        </p>
      )}
    </div>
  );
};

function extractRetryAfterSeconds(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const record = err as Record<string, unknown>;
  const status = record.status ?? (record.data as Record<string, unknown> | undefined)?.status;
  if (status !== 429) return null;

  const data = record.data as Record<string, unknown> | undefined;
  const retryRaw = data?.retryAfterSeconds ?? record.retryAfterSeconds;
  if (typeof retryRaw === 'number' && retryRaw > 0) return Math.ceil(retryRaw);
  if (typeof retryRaw === 'string') {
    const parsed = Number(retryRaw);
    if (!Number.isNaN(parsed) && parsed > 0) return Math.ceil(parsed);
  }
  return 60;
}
