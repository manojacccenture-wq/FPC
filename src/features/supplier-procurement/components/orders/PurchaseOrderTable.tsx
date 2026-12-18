import { Button, MoneyValue, StatusBadge, Table, type TableColumn } from '../../../../shared/components';
import type { PurchaseOrderListItemDto } from '../../types/supplierProcurement.types';
import {
  displayIsoDate,
  purchaseOrderStatusCode,
  purchaseOrderStatusLabel,
} from '../../utils/supplierProcurement.utils';

export interface PurchaseOrderTableProps {
  orders: ReadonlyArray<PurchaseOrderListItemDto>;
  isLoading: boolean;
  error?: string | null;
  onView: (order: PurchaseOrderListItemDto) => void;
  onReceive: (order: PurchaseOrderListItemDto) => void;
  onCancel?: (order: PurchaseOrderListItemDto) => void;
  onCreate?: () => void;
  canReceive?: boolean;
  canCancel?: boolean;
}

export function PurchaseOrderTable({
  orders,
  isLoading,
  error,
  onView,
  onReceive,
  onCancel,
  onCreate,
  canReceive = true,
  canCancel = false,
}: PurchaseOrderTableProps) {
  const columns: TableColumn<PurchaseOrderListItemDto>[] = [
    {
      id: 'poNumber',
      header: 'PO NUMBER',
      cell: (order) => <span className="font-semibold text-brand">{order.poNumber}</span>,
    },
    {
      id: 'orderDate',
      header: 'ORDER DATE',
      tone: 'secondary',
      cell: (order) => displayIsoDate(order.orderDate),
    },
    {
      id: 'supplier',
      header: 'SUPPLIER',
      cell: (order) => (
        <div>
          <p className="sp-order-cell-main">{order.supplierName}</p>
          <p className="sp-order-cell-sub">{order.supplierCode}</p>
        </div>
      ),
    },
    {
      id: 'store',
      header: 'DELIVERY STORE',
      cell: (order) => (
        <div className="max-w-[240px] whitespace-normal">
          <p className="sp-order-cell-main">{order.storeName}</p>
          <p className="sp-order-cell-sub line-clamp-1">{order.storeLocation}</p>
        </div>
      ),
    },
    {
      id: 'total',
      header: 'TOTAL (₹)',
      align: 'right',
      cell: (order) => (
        <MoneyValue amount={order.grandTotalAmount} stripZeroDecimals className="font-semibold text-primary" />
      ),
    },
    {
      id: 'expectedDelivery',
      header: 'EXPECTED DELIVERY',
      tone: 'secondary',
      cell: (order) => displayIsoDate(order.expectedDeliveryDate),
    },
    {
      id: 'status',
      header: 'STATUS',
      cell: (order) => (
        <StatusBadge
          status={purchaseOrderStatusCode(order.status)}
          label={purchaseOrderStatusLabel(order.status)}
        />
      ),
    },
    {
      id: 'actions',
      header: 'ACTIONS',
      align: 'right',
      cell: (order) => {
        const allowReceive =
          canReceive &&
          order.status !== 'Received' &&
          order.status !== 'Cancelled' &&
          order.hasOutstanding;
        const allowCancel =
          canCancel &&
          Boolean(onCancel) &&
          (order.status === 'PendingDelivery' || order.status === 'PartiallyReceived');
        return (
          <div className="sp-table-actions">
            <Button type="button" variant="outline" size="sm" onClick={() => onView(order)}>
              View
            </Button>
            {allowReceive && (
              <Button type="button" variant="primary" size="sm" onClick={() => onReceive(order)}>
                Receive
              </Button>
            )}
            {allowCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCancel?.(order)}
              >
                Cancel
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Table
      ariaLabel="Purchase orders"
      data={orders}
      columns={columns}
      getRowKey={(order) => order.id}
      isLoading={isLoading}
      loadingState={<p className="font-medium">Loading purchase orders…</p>}
      error={error ?? undefined}
      emptyState={
        <div className="flex flex-col items-center gap-3">
          <div>
            <p className="font-medium">No purchase orders yet</p>
            <small className="mt-1 block text-secondary">
              Create a new purchase order from the product catalogue.
            </small>
          </div>
          {onCreate && (
            <Button type="button" variant="primary" size="sm" onClick={onCreate}>
              New Purchase Order
            </Button>
          )}
        </div>
      }
    />
  );
}
