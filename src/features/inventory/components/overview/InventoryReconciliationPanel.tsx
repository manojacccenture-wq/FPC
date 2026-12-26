import React from 'react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../../shared/components';
import { useGetInventoryReconciliationQuery } from '../../api/inventoryApi';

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
          <button type="button" className="inventory-link-button" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      )}

      {data && data.isHealthy && (
        <p className="inventory-modal-note">
          All {data.totalChecksRun} reconciliation checks passed.
        </p>
      )}

      {data && !data.isHealthy && (
        <div className="inventory-table-card mt-3">
          <div className="inventory-table-scroll">
            <table className="inventory-table" aria-label="Inventory reconciliation issues">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Severity</th>
                  <th>Item</th>
                  <th>Godown</th>
                  <th>Expected</th>
                  <th>Actual</th>
                  <th>Difference</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {data.issues.map((issue, index) => (
                  <tr key={`${issue.checkCode}-${issue.storeId ?? 'all'}-${issue.itemRefId ?? index}-${index}`}>
                    <td className="is-strong">{issue.checkCode}</td>
                    <td>{issue.severity}</td>
                    <td>{issue.itemName || '—'}</td>
                    <td className="is-muted">{issue.storeName || '—'}</td>
                    <td>{issue.expectedValue != null ? issue.expectedValue : '—'}</td>
                    <td>{issue.actualValue != null ? issue.actualValue : '—'}</td>
                    <td>{issue.difference != null ? issue.difference : '—'}</td>
                    <td className="is-muted">{issue.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
};
