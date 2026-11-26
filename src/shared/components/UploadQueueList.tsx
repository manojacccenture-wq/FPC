import React from 'react';
import { AlertCircle, CheckCircle2, Clock, RotateCcw, X } from 'lucide-react';
import { cn } from '../utils/cn';
import type { UploadQueueItem } from '../hooks/useUploadQueue';

export interface UploadQueueListProps {
  items: UploadQueueItem[];
  title?: string;
  className?: string;
  onClear?: () => void;
  onRetry?: (id: string) => void;
}

const statusLabel: Record<UploadQueueItem['status'], string> = {
  waiting: 'Waiting',
  uploading: 'Uploading…',
  uploaded: 'Uploaded',
  failed: 'Failed',
};

const statusIcon = (status: UploadQueueItem['status']) => {
  switch (status) {
    case 'uploading':
      return (
        <span
          aria-hidden="true"
          className="w-4 h-4 rounded-full border-2 border-brand/25 border-t-brand animate-spin shrink-0"
        />
      );
    case 'uploaded':
      return <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-success shrink-0" />;
    case 'failed':
      return <AlertCircle aria-hidden="true" className="w-4 h-4 text-danger shrink-0" />;
    default:
      return <Clock aria-hidden="true" className="w-4 h-4 text-neutral-400 shrink-0" />;
  }
};

export const UploadQueueList: React.FC<UploadQueueListProps> = ({
  items,
  title = 'Document uploads',
  className,
  onClear,
  onRetry,
}) => {
  if (items.length === 0) return null;

  const uploadedCount = items.filter((item) => item.status === 'uploaded').length;
  const failedCount = items.filter((item) => item.status === 'failed').length;
  const isRunning = items.some((item) => item.status === 'uploading');

  return (
    <section
      aria-label={title}
      aria-busy={isRunning}
      className={cn('rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs', className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-xs font-bold uppercase tracking-wider text-secondary">{title}</h4>
          <p className="mt-0.5 text-xs text-secondary" aria-live="polite">
            {uploadedCount} of {items.length} uploaded
            {failedCount > 0 ? ` · ${failedCount} failed` : ''}
          </p>
        </div>
        {onClear && !isRunning && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-secondary hover:text-primary hover:bg-neutral-50"
            aria-label="Clear upload list"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <ul role="list" className="mt-3 space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              'flex items-start gap-2.5 rounded-lg border px-3 py-2',
              item.status === 'failed'
                ? 'border-danger/30 bg-danger-soft/40'
                : 'border-neutral-200/80 bg-neutral-50/50'
            )}
          >
            <span className="mt-0.5">{statusIcon(item.status)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-primary" title={item.fileName}>
                  {item.fileName}
                </span>
                <span
                  className={cn(
                    'shrink-0 text-[11px] font-semibold',
                    item.status === 'failed'
                      ? 'text-danger'
                      : item.status === 'uploaded'
                        ? 'text-success'
                        : 'text-secondary'
                  )}
                >
                  {statusLabel[item.status]}
                </span>
              </div>
              {item.status === 'failed' && item.error && (
                <p className="mt-0.5 text-[11px] leading-snug text-danger">{item.error}</p>
              )}
            </div>
            {item.status === 'failed' && onRetry && (
              <button
                type="button"
                onClick={() => onRetry(item.id)}
                className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-brand hover:bg-brand-soft"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Retry
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
