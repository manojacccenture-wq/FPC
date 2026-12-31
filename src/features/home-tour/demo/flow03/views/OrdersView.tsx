import { useMemo } from 'react';
import { Search } from 'lucide-react';
import {
  Card,
  FilterPills,
  Input,
  PageHeader,
  Button,
} from '../../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../../shared/guards/permissions';
import { PurchaseOrderSummaryCards } from '../../../../supplier-procurement/components/orders/PurchaseOrderSummaryCards';
import { PurchaseOrderTable } from '../../../../supplier-procurement/components/orders/PurchaseOrderTable';
import { PURCHASE_ORDER_STATUS_FILTERS } from '../../../../supplier-procurement/constants/catalogueCategories';
import type { PurchaseOrderListItemDto } from '../../../../supplier-procurement/types/supplierProcurement.types';
import type { DemoPurchaseOrder } from '../../demo.types';
import { toDemoOrderSummary, toOrderListItemViews } from '../../demoService';
import { openDemoDocument, setDemoView } from '../../demoSlice';

export type DemoOrderStatusFilter =
  | 'All'
  | 'PendingDelivery'
  | 'PartiallyReceived'
  | 'Received';

export interface OrdersViewProps {
  orderSearch: string;
  orderStatusFilter: DemoOrderStatusFilter;
  onOrderSearchChange: (value: string) => void;
  onOrderStatusFilterChange: (value: DemoOrderStatusFilter) => void;
  onReceiveOrder: (order: DemoPurchaseOrder) => void;
  onCancelOrder: (order: DemoPurchaseOrder) => void;
}

/** Flow 03 tab 4 — Sample purchase orders list and goods receipt entry point. */
export function OrdersView({
  orderSearch,
  orderStatusFilter,
  onOrderSearchChange,
  onOrderStatusFilterChange,
  onReceiveOrder,
  onCancelOrder,
}: OrdersViewProps) {
  const dispatch = useAppDispatch();
  const demo = useAppSelector((state) => state.homeTourDemo);
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  // Respect real user permissions — demo mode NEVER grants extra permissions!
  const canCreate = hasAnyPermission(currentUser, ['supplier_procurement:create']);
  const canReceive = hasAnyPermission(currentUser, ['supplier_procurement:receive']);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return demo.orders
      .filter((o) => orderStatusFilter === 'All' || o.status === orderStatusFilter)
      .filter((o) => {
        if (!q) return true;
        return (
          o.poNumber.toLowerCase().includes(q) ||
          o.supplierName.toLowerCase().includes(q) ||
          o.storeName.toLowerCase().includes(q)
        );
      });
  }, [demo.orders, orderSearch, orderStatusFilter]);

  const orderSummary = useMemo(() => toDemoOrderSummary(demo.orders), [demo.orders]);
  const orderListItems = useMemo(() => toOrderListItemViews(filteredOrders), [filteredOrders]);

  const handleOpenReceiveByListItem = (row: PurchaseOrderListItemDto) => {
    const found = demo.orders.find((o) => o.id === row.id);
    if (found) onReceiveOrder(found);
  };

  return (
    <div className="space-y-4" data-tour="demo-orders-view">
      <PageHeader
        eyebrow="ORDER STOCK FROM SUPPLIER · DEMO MODE"
        title="Sample Purchase Orders & Goods Receipt"
        description="Filter sample POs, inspect status pills, and open the simulated Receive Goods modal to capture batch/expiry/mfg details."
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => dispatch(setDemoView('catalogue'))}
          >
            New Sample PO
          </Button>
        }
      />

      <div data-tour="demo-orders-summary">
        <PurchaseOrderSummaryCards summary={orderSummary} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px]">
          <Input
            type="search"
            size="sm"
            value={orderSearch}
            onChange={(e) => onOrderSearchChange(e.target.value)}
            placeholder="Search sample PO, supplier, or store..."
            leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
        <FilterPills
          options={PURCHASE_ORDER_STATUS_FILTERS}
          value={orderStatusFilter}
          onChange={onOrderStatusFilterChange}
          ariaLabel="Filter sample purchase orders"
        />
      </div>

      <Card className="p-0 overflow-hidden" data-tour="demo-orders-table">
        <PurchaseOrderTable
          orders={orderListItems}
          isLoading={false}
          canReceive={canReceive}
          canCancel={canCreate}
          onView={(row) => dispatch(openDemoDocument(row.id))}
          onReceive={handleOpenReceiveByListItem}
          onCancel={(row) => {
            const found = demo.orders.find((o) => o.id === row.id);
            if (found) onCancelOrder(found);
          }}
        />
      </Card>
    </div>
  );
}
