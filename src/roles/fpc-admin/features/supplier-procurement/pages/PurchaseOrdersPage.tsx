import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  FilterPills,
  Input,
  PageHeader,
  Pagination,
} from '../../../../../shared/components';
import { emitGlobalNotification } from '../../../../../shared/notifications/NotificationProvider';
import { PURCHASE_ORDER_STATUS_FILTERS } from '../../../../../features/supplier-procurement/constants/catalogueCategories';
import { PurchaseOrderSummaryCards } from '../../../../../features/supplier-procurement/components/orders/PurchaseOrderSummaryCards';
import { PurchaseOrderTable } from '../../../../../features/supplier-procurement/components/orders/PurchaseOrderTable';
import { ReceiveGoodsModal } from '../../../../../features/supplier-procurement/components/receipt/ReceiveGoodsModal';
import {
  useGetPurchaseOrderSummaryQuery,
  useGetPurchaseOrdersQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import { usePurchaseOrderFilters } from '../../../../../features/supplier-procurement/hooks/useCatalogueFilters';
import { useCart } from '../../../../../features/supplier-procurement/hooks/useCart';
import type {
  GoodsReceiptResultDto,
  PurchaseOrderListItemDto,
  PurchaseOrderStatus,
} from '../../../../../features/supplier-procurement/types/supplierProcurement.types';
import { extractApiErrorMessage } from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

interface ReceiveTarget {
  id: string;
  poNumber: string;
}

export function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const cart = useCart();
  const [receiveTarget, setReceiveTarget] = useState<ReceiveTarget | null>(null);

  const {
    filters,
    queryParams,
    setSearch,
    setStatus,
    setPage,
    setPageSize,
  } = usePurchaseOrderFilters();

  const {
    data: ordersPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useGetPurchaseOrdersQuery(queryParams);
  const { data: summary } = useGetPurchaseOrderSummaryQuery(queryParams);

  const orders = ordersPage?.items ?? [];
  const pendingCount = summary?.pendingDeliveryCount ?? 0;

  const handleView = (order: PurchaseOrderListItemDto) => {
    navigate(`/fpc/procurement/purchase-orders/${order.id}`);
  };

  const handleReceiveSuccess = (result: GoodsReceiptResultDto) => {
    setReceiveTarget(null);
    emitGlobalNotification(
      `Goods receipt confirmed for ${result.poNumber}. ${result.inventoryEventCount} inventory line(s) updated.`,
      'success'
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Services · Purchase Orders & Store Supply"
        description="Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses."
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => navigate('/fpc/procurement/input-catalogue')}
          >
            New Purchase Order
          </Button>
        }
      />

      <div className="sp-catalogue-tabs" role="tablist" aria-label="Purchase order workspaces">
        <button
          type="button"
          role="tab"
          aria-selected="false"
          className="sp-catalogue-tab"
          onClick={() => navigate('/fpc/procurement/input-catalogue')}
        >
          Product Catalogue &amp; Cart
          <Badge variant="brand" size="sm">
            {cart.totals.totalItems}
          </Badge>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="true"
          className="sp-catalogue-tab sp-catalogue-tab--active"
        >
          Purchase Orders
          <Badge variant="count" size="sm">
            {pendingCount}
          </Badge>
        </button>
      </div>

      <PurchaseOrderSummaryCards summary={summary} />

      <div className="sp-orders-toolbar">
        <div className="sp-orders-search">
          <Input
            type="search"
            size="sm"
            value={filters.search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by PO Number, Supplier, Store or Product..."
            aria-label="Search purchase orders"
            leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
        <FilterPills
          options={PURCHASE_ORDER_STATUS_FILTERS}
          value={filters.status}
          onChange={(nextStatus) => setStatus(nextStatus as 'All' | PurchaseOrderStatus)}
          ariaLabel="Purchase order status"
        />
      </div>

      <PurchaseOrderTable
        orders={orders}
        isLoading={isLoading || (isFetching && orders.length === 0)}
        error={
          isError
            ? extractApiErrorMessage(error, 'Purchase orders could not be loaded.')
            : null
        }
        onView={handleView}
        onReceive={(order) => setReceiveTarget({ id: order.id, poNumber: order.poNumber })}
        onCreate={() => navigate('/fpc/procurement/input-catalogue')}
      />

      {ordersPage && ordersPage.totalCount > 0 && (
        <Pagination
          pageNumber={ordersPage.pageNumber}
          pageSize={ordersPage.pageSize}
          totalCount={ordersPage.totalCount}
          totalPages={ordersPage.totalPages}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isLoading={isFetching}
          showPageSizeSelector
          showTotalRecords
        />
      )}

      <ReceiveGoodsModal
        isOpen={receiveTarget !== null}
        poId={receiveTarget?.id ?? ''}
        poNumber={receiveTarget?.poNumber}
        onClose={() => setReceiveTarget(null)}
        onSuccess={handleReceiveSuccess}
      />
    </div>
  );
}

export default PurchaseOrdersPage;
