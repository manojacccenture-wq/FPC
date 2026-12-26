import React, { useState } from 'react';
import { Button } from '../../../../../shared/components';
import { useGetInventoryTransferRequestsQuery } from '../../../api/inventoryApi';
import {
  transferDomainLabel,
  transferStatusLabel,
  transferStatusPillClass,
} from '../../../utils/stockTransferFormat';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownTransfersTabPanel: React.FC<
  StoreTabPanelProps & { onOpenTransfers: () => void }
> = ({ storeId, onOpenTransfers }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryTransferRequestsQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });
  const rows = data?.items ?? [];

  if (isLoading) {
    return <p className="inventory-empty-state">Loading godown transfers...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load transfers for this godown.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Transfers for this godown">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Type</th>
              <th>Item</th>
              <th>Source</th>
              <th>Destination</th>
              <th>Quantity</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="inventory-table__empty">
                  No stock transfers recorded for this godown.
                </td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr key={t.id}>
                  <td className="is-strong">{t.referenceNumber}</td>
                  <td>{transferDomainLabel(t.stockDomain)}</td>
                  <td>{t.itemName}</td>
                  <td>{t.fromStoreName}</td>
                  <td>{t.toStoreName}</td>
                  <td>
                    {formatInventoryQuantity(t.quantity)} {t.unit}
                  </td>
                  <td>
                    <span className={`inventory-status ${transferStatusPillClass(t.status)}`}>
                      {transferStatusLabel(t.status)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={onOpenTransfers}
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <GodownTabPagination
        pageNumber={data?.pageNumber}
        totalPages={data?.totalPages}
        hasPreviousPage={data?.hasPreviousPage}
        hasNextPage={data?.hasNextPage}
        onPrevious={() => setPageNumber((p) => Math.max(1, p - 1))}
        onNext={() => setPageNumber((p) => p + 1)}
      />
    </div>
  );
};
