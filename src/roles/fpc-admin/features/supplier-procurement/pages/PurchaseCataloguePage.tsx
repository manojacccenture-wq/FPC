import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  CartPanel,
  PageHeader,
  Pagination,
  TabNav,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { CatalogueFilters } from '../../../../../features/supplier-procurement/components/catalogue/CatalogueFilters';
import { CatalogueGrid } from '../../../../../features/supplier-procurement/components/catalogue/CatalogueGrid';
import { useCatalogueFilters } from '../../../../../features/supplier-procurement/hooks/useCatalogueFilters';
import { useCart } from '../../../../../features/supplier-procurement/hooks/useCart';
import {
  useGetCatalogueQuery,
  useGetPurchaseOrderSummaryQuery,
  useValidateCartQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import {
  computeCartTotals,
  extractApiErrorMessage,
  formatGstPercent,
} from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseCataloguePage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('supplier_procurement:create');
  const { filters, setSearch, setCategory, setPage } = useCatalogueFilters();
  const cart = useCart();

  const [initialCartSnapshot] = useState(() =>
    cart.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      supplierId: item.supplierId || null,
    }))
  );

  useValidateCartQuery(
    { items: initialCartSnapshot },
    {
      skip: !canCreate || initialCartSnapshot.length === 0,
      refetchOnMountOrArgChange: true,
    }
  );

  const {
    data: cataloguePage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetCatalogueQuery(
    {
      search: filters.search,
      category: filters.category,
      pageNumber: filters.page,
      pageSize: filters.pageSize,
    },
    {
      refetchOnMountOrArgChange: 30,
    }
  );

  const { data: summary } = useGetPurchaseOrderSummaryQuery();

  const products = useMemo(() => cataloguePage?.items ?? [], [cataloguePage?.items]);
  const totalOrders = summary?.totalOrders ?? 0;
  const pendingOrders = summary?.pendingDeliveryCount ?? 0;

  const productById = useMemo(
    () => new Map(products.map((product) => [product.productId, product])),
    [products]
  );

  const liveCartItems = useMemo(
    () =>
      cart.items.map((item) => {
        const fresh = productById.get(item.productId);
        if (!fresh) return item;
        return {
          ...item,
          unitPrice: fresh.unitPrice,
          gstPercentage: fresh.gstPercentage,
          gstConfigured: fresh.gstConfigured,
          cgstRatePercent: fresh.cgstRatePercent,
          sgstRatePercent: fresh.sgstRatePercent,
          igstRatePercent: fresh.igstRatePercent,
          supplyType: fresh.supplyType,
          availableQuantity: fresh.availableQuantity,
        };
      }),
    [cart.items, productById]
  );

  const liveCartTotals = useMemo(() => computeCartTotals(liveCartItems), [liveCartItems]);

  const quantities = useMemo(
    () =>
      cart.items.reduce<Record<string, number>>((accumulator, item) => {
        accumulator[item.productId] = item.quantity;
        return accumulator;
      }, {}),
    [cart.items]
  );

  const cartLines = useMemo(
    () =>
      liveCartTotals.lines.map((line) => {
        const item = liveCartItems.find((entry) => entry.productId === line.productId);
        return {
          productId: line.productId,
          name: line.name,
          packDescription: line.packDescription,
          unit: line.unit,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          gstPercentage: line.gstPercentage,
          gstConfigured: line.gstConfigured,
          gstLabel: formatGstPercent(line.gstPercentage, line.gstConfigured, {
            cgstRatePercent: line.cgstRatePercent,
            sgstRatePercent: line.sgstRatePercent,
            igstRatePercent: line.igstRatePercent,
            supplyType: line.supplyType,
          }),
          lineTotalAmount: line.lineTotalAmount,
          availableQuantity: item?.availableQuantity ?? 0,
        };
      }),
    [liveCartItems, liveCartTotals.lines]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Services · Purchase Orders & Store Supply"
        description="Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate('/fpc/procurement/input-catalogue/manage')}
              >
                Manage Catalogue
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/fpc/procurement/purchase-orders')}
            >
              View Purchase Orders ({totalOrders})
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabNav
          variant="catalogue"
          ariaLabel="Purchase order workspaces"
          activeKey="catalogue"
          onChange={(key) => {
            if (key === 'orders') navigate('/fpc/procurement/purchase-orders');
          }}
          items={[
            {
              key: 'catalogue',
              label: (
                <>
                  Product Catalogue &amp; Cart
                  <Badge variant="brand" size="sm">
                    {cart.totals.totalItems}
                  </Badge>
                </>
              ),
            },
            {
              key: 'orders',
              label: (
                <>
                  Purchase Orders
                  <Badge variant="count" size="sm">
                    {pendingOrders}
                  </Badge>
                </>
              ),
            },
          ]}
        />
        <p className="text-xs font-medium text-secondary">
          {cataloguePage?.totalCount ?? 0} Products Available in Master Catalogue
        </p>
      </div>

      {!canCreate && (
        <Alert tone="info" variant="bordered">
          Read-only view: you have permission to browse the input catalogue and purchase orders,
          while catalogue edits and order creation require FPC Admin access.
        </Alert>
      )}

      {cart.validationIssues.length > 0 && (
        <Alert tone="warning" variant="bordered">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-semibold">Cart items updated from server availability:</p>
              <ul className="list-disc pl-4 text-xs">
                {cart.validationIssues.map((issue) => (
                  <li key={`${issue.productId}-${issue.code}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={cart.dismissIssues}>
              Dismiss
            </Button>
          </div>
        </Alert>
      )}

      <div className={canCreate ? 'sp-catalogue-layout' : 'sp-catalogue-layout sp-catalogue-layout--readonly'}>
        <div className="min-w-0 space-y-4">
          <CatalogueFilters
            search={filters.search}
            category={filters.category}
            onSearchChange={setSearch}
            onCategoryChange={setCategory}
          />

          <CatalogueGrid
            products={products}
            quantities={quantities}
            isLoading={isLoading}
            isFetching={isFetching}
            isError={isError}
            errorMessage={
              isError
                ? extractApiErrorMessage(error, 'Product catalogue could not be loaded.')
                : null
            }
            onRetry={() => void refetch()}
            onAdd={(product) => cart.addProduct(product)}
            onIncrement={(productId) => cart.increment(productId)}
            onDecrement={(productId) => cart.decrement(productId)}
            readOnly={!canCreate}
          />

          {cataloguePage && cataloguePage.totalPages > 1 && (
            <Pagination
              pageNumber={cataloguePage.pageNumber}
              pageSize={cataloguePage.pageSize}
              totalCount={cataloguePage.totalCount}
              totalPages={cataloguePage.totalPages}
              onPageChange={setPage}
              isLoading={isFetching}
              showPageSizeSelector={false}
              showTotalRecords={false}
            />
          )}
        </div>

        {canCreate && (
          <CartPanel
            lines={cartLines}
            totals={liveCartTotals}
            ignoreMaxLimit
            onIncrement={(productId) => cart.increment(productId)}
            onDecrement={(productId) => cart.decrement(productId)}
            onRemove={(productId) => cart.remove(productId)}
            onClear={cart.clear}
            onCheckout={() => navigate('/fpc/procurement/input-catalogue/checkout')}
          />
        )}
      </div>
    </div>
  );
}

export default PurchaseCataloguePage;
