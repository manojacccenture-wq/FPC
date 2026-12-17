import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  CartPanel,
  PageHeader,
  Pagination,
} from '../../../../../shared/components';
import { CatalogueFilters } from '../../../../../features/supplier-procurement/components/catalogue/CatalogueFilters';
import { CatalogueGrid } from '../../../../../features/supplier-procurement/components/catalogue/CatalogueGrid';
import { useCatalogueFilters } from '../../../../../features/supplier-procurement/hooks/useCatalogueFilters';
import { useCart } from '../../../../../features/supplier-procurement/hooks/useCart';
import {
  useGetCatalogueQuery,
  useGetPurchaseOrderSummaryQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import {
  computeCartTotals,
  extractApiErrorMessage,
  formatGstPercent,
} from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseCataloguePage() {
  const navigate = useNavigate();
  const { filters, setSearch, setCategory, setPage } = useCatalogueFilters();
  const cart = useCart();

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
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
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
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate('/fpc/procurement/input-catalogue/manage')}
            >
              Manage Catalogue
            </Button>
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
        <div className="sp-catalogue-tabs" role="tablist" aria-label="Purchase order workspaces">
          <button
            type="button"
            role="tab"
            aria-selected="true"
            className="sp-catalogue-tab sp-catalogue-tab--active"
          >
            Product Catalogue &amp; Cart
            <Badge variant="brand" size="sm">
              {cart.totals.totalItems}
            </Badge>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="false"
            className="sp-catalogue-tab"
            onClick={() => navigate('/fpc/procurement/purchase-orders')}
          >
            Purchase Orders
            <Badge variant="count" size="sm">
              {pendingOrders}
            </Badge>
          </button>
        </div>
        <p className="text-xs font-medium text-secondary">
          {cataloguePage?.totalCount ?? 0} Products Available in Master Catalogue
        </p>
      </div>

      <div className="sp-catalogue-layout">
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

        <CartPanel
          lines={cartLines}
          totals={liveCartTotals}
          onIncrement={(productId) => cart.increment(productId)}
          onDecrement={(productId) => cart.decrement(productId)}
          onRemove={(productId) => cart.remove(productId)}
          onClear={cart.clear}
          onCheckout={() => navigate('/fpc/procurement/input-catalogue/checkout')}
        />
      </div>
    </div>
  );
}

export default PurchaseCataloguePage;
