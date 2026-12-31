import React, { useState } from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import { useGetInventoryFarmerProductsQuery } from '../../../api/inventoryApi';
import type { InventoryFarmerProductRowDto } from '../../../types/inventory.types';
import {
  farmerProductCategoryLabel,
  farmerProductStatusClass,
  farmerProductStatusLabel,
  formatUnitDisplay,
} from '../../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownFarmerProductsTabPanel: React.FC<
  StoreTabPanelProps & { onViewProduct: (inputProductId: string) => void }
> = ({ storeId, onViewProduct }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryFarmerProductsQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });

  const rows = (data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );

  if (isLoading) {
    return <p className="inventory-empty-state">Loading farmer products stock...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load farmer products stock.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <Table
      ariaLabel="Farmer product stock in this godown"
      data={rows}
      getRowKey={(row) => row.inputProductId}
      emptyState={<span className="text-secondary">No farmer product stock stored in this godown.</span>}
      containerClassName="inventory-table-card"
      className="inventory-table"
      columns={[
        { id: 'sku', header: 'SKU', tone: 'secondary', cell: (row) => row.sku },
        { id: 'name', header: 'Product', tone: 'strong', cell: (row) => row.name },
        { id: 'category', header: 'Category', cell: (row) => farmerProductCategoryLabel(row.category) },
        {
          id: 'available',
          header: 'Available',
          tone: 'strong',
          cell: (row) => `${formatInventoryQuantity(row.availableQuantity)} ${formatUnitDisplay(row.unit, row.availableQuantity)}`,
        },
        {
          id: 'reserved',
          header: 'Reserved',
          cell: (row) => `${formatInventoryQuantity(row.reservedQuantity)} ${formatUnitDisplay(row.unit, row.reservedQuantity)}`,
        },
        {
          id: 'purchaseValue',
          header: 'Purchase value',
          cell: (row) =>
            row.purchaseValue === null ? (
              <span className="text-secondary">Not configured</span>
            ) : (
              `${formatIndianCurrency(row.purchaseValue)}${row.isPartialCost ? ' (partial)' : ''}`
            ),
        },
        {
          id: 'status',
          header: 'Status',
          cell: (row) => (
            <span className={`inventory-status ${farmerProductStatusClass(row.stockStatus)}`}>
              {farmerProductStatusLabel(row.stockStatus)}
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
              onClick={() => onViewProduct(row.inputProductId)}
            >
              View
            </Button>
          ),
        },
      ] satisfies TableColumn<InventoryFarmerProductRowDto>[]}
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
