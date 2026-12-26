import React from 'react';
import { Alert, Button, StatCard, StatCardGrid } from '../../../../shared/components';
import type { StockTransferSummaryDto } from '../../types/inventory.types';

interface StockTransferKpiGridProps {
  summary?: StockTransferSummaryDto;
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export const StockTransferKpiGrid: React.FC<StockTransferKpiGridProps> = ({
  summary,
  isLoading,
  isError = false,
  onRetry,
}) => {
  const showSkeleton = isLoading && !summary;
  const total = summary?.totalTransfers ?? 0;
  const pending = summary?.pendingCount ?? 0;
  const completed =
    (summary?.completedCount ?? 0) +
    (summary?.partiallyReversedCount ?? 0) +
    (summary?.reversedCount ?? 0);
  const cancelledOrRejected =
    (summary?.cancelledCount ?? 0) + (summary?.rejectedCount ?? 0);

  const displayValue = (value: number) => {
    if (showSkeleton) {
      return <span className="inline-block h-7 w-12 animate-pulse rounded bg-surface-active" aria-hidden="true" />;
    }
    return summary ? value : '—';
  };

  const displayHint = (hint: string) => (showSkeleton ? 'Loading summary…' : hint);

  return (
    <section className="space-y-3" aria-label="Stock transfer summary KPIs">
      {isError && (
        <Alert tone="warning" variant="soft" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Transfer summary could not load. The register table is still available.</span>
            {onRetry && (
              <Button type="button" variant="ghost" size="xs" onClick={onRetry}>
                Retry summary
              </Button>
            )}
          </div>
        </Alert>
      )}

      <StatCardGrid columns={4}>
        <StatCard
          label="Total transfers"
          value={displayValue(total)}
          hint={displayHint(`${summary?.thisMonthCount ?? 0} this month`)}
        />
        <StatCard
          label="Pending approval"
          value={displayValue(pending)}
          hint={displayHint('Stock unchanged until approved')}
        />
        <StatCard
          label="Completed"
          value={displayValue(completed)}
          hint={displayHint('Audited and posted')}
        />
        <StatCard
          label="Cancelled / rejected"
          value={displayValue(cancelledOrRejected)}
          hint={displayHint('Reason recorded')}
        />
      </StatCardGrid>
    </section>
  );
};
