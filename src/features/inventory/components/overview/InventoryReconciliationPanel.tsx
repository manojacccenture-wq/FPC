import React from 'react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { useGetInventoryReconciliationQuery } from '../../api/inventoryApi';
import type { InventoryReconciliationIssueDto } from '../../types/inventory.types';

/**
 * Read-only view of the existing backend inventory reconciliation report.
 * It never mutates stock or settings.
 */
export const InventoryReconciliationPanel: React.FC = () => {
  const { data, isLoading, isError, isFetching, refetch } =
    useGetInventoryReconciliationQuery();

  return (
    <Card>
      <CardHeader>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
            Read-only check
          </p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Stock reconciliation
          </CardTitle>
          <CardDescription className="text-xs">
            Compares stock balances with active batches and ledger rules.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          Refresh checks
        </Button>
      </CardHeader>

      {isLoading && !data && (
        <p className="inventory-modal-note" role="status">
          Running reconciliation checks…
        </p>
      )}

      {isError && !data && (
        <p className="inventory-form-error" role="alert">
          Reconciliation checks could not load.{' '}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </p>
      )}

      {data && data.isHealthy && (
        <p className="inventory-modal-note">
          All {data.totalChecksRun} reconciliation checks passed.
        </p>
      )}

      {data && !data.isHealthy && (
        <Table
          ariaLabel="Inventory reconciliation issues"
          data={data.issues}
          getRowKey={(issue, index) => `${issue.checkCode}-${issue.storeId ?? 'all'}-${issue.itemRefId ?? index}-${index}`}
          containerClassName="inventory-table-card mt-3"
          className="inventory-table"
          columns={[
            { id: 'check', header: 'Check', tone: 'strong', cell: (issue) => issue.checkCode },
            { id: 'severity', header: 'Severity', cell: (issue) => issue.severity },
            { id: 'item', header: 'Item', cell: (issue) => issue.itemName || '—' },
            { id: 'godown', header: 'Godown', tone: 'secondary', cell: (issue) => issue.storeName || '—' },
            { id: 'expected', header: 'Expected', cell: (issue) => (issue.expectedValue != null ? issue.expectedValue : '—') },
            { id: 'actual', header: 'Actual', cell: (issue) => (issue.actualValue != null ? issue.actualValue : '—') },
            { id: 'difference', header: 'Difference', cell: (issue) => (issue.difference != null ? issue.difference : '—') },
            { id: 'message', header: 'Message', tone: 'secondary', cell: (issue) => issue.message },
          ] satisfies TableColumn<InventoryReconciliationIssueDto>[]}
        />
      )}
    </Card>
  );
};
