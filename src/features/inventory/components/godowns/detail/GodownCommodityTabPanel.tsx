import React, { useState } from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import { useGetInventoryCommoditiesQuery } from '../../../api/inventoryApi';
import type { InventoryCommodityRowDto } from '../../../types/inventory.types';
import {
  formatInventoryQuantity,
  inventoryStatusClass,
  inventoryStatusLabel,
} from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownCommodityTabPanel: React.FC<
  StoreTabPanelProps & { onViewCommodity: (commodityId: string, name: string) => void }
> = ({ storeId, onViewCommodity }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryCommoditiesQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });

  const rows = (data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );

  if (isLoading) {
    return <p className="inventory-empty-state">Loading commodity stock...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load commodity stock.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <Table
      ariaLabel="Commodity stock in this godown"
      data={rows}
      getRowKey={(row) => row.commodityId}
      emptyState={<span className="text-secondary">No commodity stock stored in this godown.</span>}
      containerClassName="inventory-table-card"
      className="inventory-table"
      columns={[
        { id: 'code', header: 'Code', tone: 'secondary', cell: (row) => row.code },
        { id: 'name', header: 'Commodity', tone: 'strong', cell: (row) => row.name },
        { id: 'onHand', header: 'On hand', cell: (row) => `${formatInventoryQuantity(row.onHandQuantity)} kg` },
        { id: 'reserved', header: 'Reserved', cell: (row) => `${formatInventoryQuantity(row.reservedQuantity)} kg` },
        { id: 'available', header: 'Available', tone: 'strong', cell: (row) => `${formatInventoryQuantity(row.availableQuantity)} kg` },
        {
          id: 'stockValue',
          header: 'Stock value',
          cell: (row) =>
            row.stockValue === null ? <span className="text-secondary">Not configured</span> : formatIndianCurrency(row.stockValue),
        },
        {
          id: 'status',
          header: 'Status',
          cell: (row) => (
            <span className={`inventory-status ${inventoryStatusClass(row.stockStatus)}`}>
              {inventoryStatusLabel(row.stockStatus)}
            </span>
          ),
        },
        {
          id: 'action',
          header: 'Action',
          cell: (row) => (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
              onClick={() => onViewCommodity(row.commodityId, row.name)}
            >
              View
            </Button>
          ),
        },
      ] satisfies TableColumn<InventoryCommodityRowDto>[]}
      footer={
        <GodownTabPagination
          pageNumber={data?.pageNumber}
          totalPages={data?.totalPages}
          hasPreviousPage={data?.hasPreviousPage}
          hasNextPage={data?.hasNextPage}
          onPrevious={() => setPageNumber((p) => Math.max(1, p - 1))}
          onNext={() => setPageNumber((p) => p + 1)}
        />
      }
    />
  );
};
