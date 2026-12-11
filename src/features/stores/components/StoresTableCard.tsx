import React from 'react';
import { Badge, Card, Pagination, Table, type TableColumn } from '../../../shared/components';
import { formatInrAmount, formatStoreTypeLabel } from '../constants/storeOptions';
import type { StoreListItemDto } from '../types/store.types';

interface StoresTableCardProps {
  stores: StoreListItemDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  isLoading?: boolean;
  readOnly?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onView: (store: StoreListItemDto) => void;
  onEdit: (store: StoreListItemDto) => void;
  onDelete: (store: StoreListItemDto) => void;
}

export const StoresTableCard: React.FC<StoresTableCardProps> = ({
  stores,
  totalCount,
  pageNumber,
  pageSize,
  totalPages,
  isLoading,
  readOnly = false,
  onPageChange,
  onPageSizeChange,
  onView,
  onEdit,
  onDelete,
}) => {
  const columns: TableColumn<StoreListItemDto>[] = [
    {
      id: 'storeCode',
      header: 'Store ID',
      tone: 'medium',
      cell: (row) => row.storeCode,
    },
    {
      id: 'storeName',
      header: 'Store Name',
      tone: 'strong',
      cell: (row) => (
        <button
          type="button"
          onClick={() => onView(row)}
          className="text-left font-medium text-slate-900 hover:text-emerald-700 transition-colors"
        >
          {row.storeName}
        </button>
      ),
    },
    {
      id: 'managerName',
      header: 'Store Manager',
      cell: (row) => row.managerName,
    },
    {
      id: 'location',
      header: 'Location',
      cell: (row) => `${row.district}, ${row.state}`,
    },
    {
      id: 'storeType',
      header: 'Store Type',
      cell: (row) => formatStoreTypeLabel(row.storeType),
    },
    {
      id: 'totalSales',
      header: 'Total Sales',
      align: 'right',
      cell: (row) => formatInrAmount(row.totalSales),
    },
    {
      id: 'inventoryItems',
      header: 'Inventory Items',
      align: 'right',
      cell: (row) => row.inventoryItems.toLocaleString('en-IN'),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge variant={row.status === 'Active' ? 'success' : 'neutral'} size="sm" pill>
          {row.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => onView(row)}
            className="text-slate-600 hover:text-slate-900 transition-colors"
          >
            View
          </button>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => onEdit(row)}
                className="text-slate-600 hover:text-emerald-700 transition-colors"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(row)}
                className="text-rose-600 hover:text-rose-700 transition-colors"
              >
                Delete
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card className="bg-white border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-slate-900">All stores</h2>
        <span className="text-xs text-slate-500">
          {totalCount} {totalCount === 1 ? 'store' : 'stores'} • Updated just now
        </span>
      </div>

      <Table
        data={stores}
        columns={columns}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        emptyState="No stores found matching the selected filters."
      />

      {totalCount > 0 && (
        <div className="px-5 py-3 border-t border-slate-100">
          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={totalCount}
            totalPages={Math.max(1, totalPages)}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            isLoading={isLoading}
          />
        </div>
      )}
    </Card>
  );
};
