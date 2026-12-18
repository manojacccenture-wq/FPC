import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmationModal,
  EntitySelect,
  FilterPills,
  Input,
  PageHeader,
  Pagination,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { emitGlobalNotification } from '../../../../../shared/notifications/NotificationProvider';
import { useGetSuppliersQuery } from '../../../../../features/business-partners/api/businessPartnersApi';
import { PURCHASE_ORDER_STATUS_FILTERS } from '../../../../../features/supplier-procurement/constants/catalogueCategories';
import { PurchaseOrderSummaryCards } from '../../../../../features/supplier-procurement/components/orders/PurchaseOrderSummaryCards';
import { PurchaseOrderTable } from '../../../../../features/supplier-procurement/components/orders/PurchaseOrderTable';
import { ReceiveGoodsModal } from '../../../../../features/supplier-procurement/components/receipt/ReceiveGoodsModal';
import {
  useCancelPurchaseOrderMutation,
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

interface OrderActionTarget {
  id: string;
  poNumber: string;
}

export function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('supplier_procurement:create');
  const canReceive = useHasPermission('supplier_procurement:receive');
  const cart = useCart();
  const [modalTarget, setModalTarget] = useState<{
    kind: 'receive' | 'cancel';
    order: OrderActionTarget;
  } | null>(null);

  const {
    filters,
    queryParams,
    setSearch,
    setStatus,
    setSupplierId,
    setPage,
    setPageSize,
  } = usePurchaseOrderFilters();

  const { data: suppliersData } = useGetSuppliersQuery({
    status: 'Active',
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'businessName',
    sortDirection: 'asc',
  });
  const supplierOptions = [
    { value: '', label: 'All Suppliers' },
    ...(suppliersData?.items ?? []).map((supplier) => ({
      value: supplier.id,
      label: `${supplier.businessName} (${supplier.supplierCode})`,
    })),
  ];

  const {
    data: ordersPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useGetPurchaseOrdersQuery(queryParams);
  const { data: summary } = useGetPurchaseOrderSummaryQuery(queryParams);
  const [cancelPurchaseOrder, { isLoading: isCancelling }] =
    useCancelPurchaseOrderMutation();

  const orders = ordersPage?.items ?? [];
  const pendingCount = summary?.pendingDeliveryCount ?? 0;

  const handleView = (order: PurchaseOrderListItemDto) => {
    navigate(`/fpc/procurement/purchase-orders/${order.id}`);
  };

  const handleReceiveSuccess = (result: GoodsReceiptResultDto) => {
    setModalTarget(null);
    emitGlobalNotification(
      `Goods receipt confirmed for ${result.poNumber}. ${result.inventoryEventCount} inventory line(s) updated.`,
      'success'
    );
  };

  const handleConfirmCancel = async (reason?: string) => {
    if (modalTarget?.kind !== 'cancel' || !reason) return;
    try {
      const updated = await cancelPurchaseOrder({
        id: modalTarget.order.id,
        body: { reason },
      }).unwrap();
      setModalTarget(null);
      emitGlobalNotification(
        `Purchase Order ${updated.poNumber} cancelled and outstanding supplier allocations released.`,
        'success'
      );
    } catch (err) {
      emitGlobalNotification(
        extractApiErrorMessage(err, 'Could not cancel purchase order.'),
        'danger'
      );
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Services · Purchase Orders & Store Supply"
        description="Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses."
        actions={
          canCreate ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => navigate('/fpc/procurement/input-catalogue')}
            >
              New Purchase Order
            </Button>
          ) : undefined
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
        <div className="sp-orders-supplier-filter">
          <EntitySelect
            id="po-supplier-filter"
            aria-label="Filter by supplier"
            value={filters.supplierId}
            options={supplierOptions}
            onChange={setSupplierId}
            placeholder="All Suppliers"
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
        onReceive={(order) =>
          setModalTarget({ kind: 'receive', order: { id: order.id, poNumber: order.poNumber } })
        }
        onCancel={(order) =>
          setModalTarget({ kind: 'cancel', order: { id: order.id, poNumber: order.poNumber } })
        }
        onCreate={canCreate ? () => navigate('/fpc/procurement/input-catalogue') : undefined}
        canReceive={canReceive}
        canCancel={canCreate}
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
        isOpen={modalTarget?.kind === 'receive'}
        poId={modalTarget?.kind === 'receive' ? modalTarget.order.id : ''}
        poNumber={modalTarget?.kind === 'receive' ? modalTarget.order.poNumber : undefined}
        onClose={() => setModalTarget(null)}
        onSuccess={handleReceiveSuccess}
      />

      <ConfirmationModal
        isOpen={modalTarget?.kind === 'cancel'}
        onClose={() => setModalTarget(null)}
        onConfirm={handleConfirmCancel}
        variant="destructive"
        isLoading={isCancelling}
        title={`Cancel Purchase Order ${modalTarget?.kind === 'cancel' ? modalTarget.order.poNumber : ''}`}
        description="Cancelling closes all remaining undelivered quantities and releases outstanding supplier batch reservations. Any previously received and accepted warehouse stock remains untouched."
        confirmLabel="Confirm Cancellation"
        remarksLabel="Cancellation Reason"
        remarksPlaceholder="Explain why this purchase order is being cancelled (min 3 characters)..."
        remarksRequired
        remarksMinLength={3}
      />
    </div>
  );
}

export default PurchaseOrdersPage;
