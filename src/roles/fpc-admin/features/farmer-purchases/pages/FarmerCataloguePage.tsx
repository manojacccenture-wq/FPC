import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  PageHeader,
  Pagination,
  Select,
  TabNav,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { useGetStoresQuery } from '../../../../../features/stores/api/storesApi';
import { FarmerCartPanel } from '../../../../../features/farmer-purchases/components/cart/FarmerCartPanel';
import { CatalogueFilters as FarmerCatalogueFilters } from '../../../../../features/farmer-purchases/components/catalogue/CatalogueFilters';
import { FarmerCatalogueGrid } from '../../../../../features/farmer-purchases/components/catalogue/FarmerCatalogueGrid';
import { useFarmerCatalogueFilters } from '../../../../../features/farmer-purchases/hooks/useFarmerCatalogueFilters';
import { useFarmerCart } from '../../../../../features/farmer-purchases/hooks/useFarmerCart';
import { useGetFarmerCatalogueQuery } from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import {
  computeInclusiveCartTotals,
  extractApiErrorMessage,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type { FarmerCartItemState } from '../../../../../features/farmer-purchases/types/farmerPurchase.types';

export function FarmerCataloguePage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('farmer_sale:create');
  const canView = useHasPermission('farmer_sale:view');
  const { filters, setSearch, setCategory, setStoreId, setPage } = useFarmerCatalogueFilters();
  const cart = useFarmerCart();

  const { data: storesPage } = useGetStoresQuery({
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'storeName',
    sortDirection: 'asc',
  });
  const stores = useMemo(() => storesPage?.items ?? [], [storesPage?.items]);

  const { data: cataloguePage, isLoading, isFetching, isError, error, refetch } =
    useGetFarmerCatalogueQuery(
      {
        search: filters.search,
        category: filters.category,
        storeId: filters.storeId || undefined,
        pageNumber: filters.page,
        pageSize: filters.pageSize,
      },
      { refetchOnMountOrArgChange: 30 }
    );

  const products = useMemo(() => cataloguePage?.items ?? [], [cataloguePage?.items]);

  const liveCartItems = useMemo<FarmerCartItemState[]>(() => {
    const byId = new Map(products.map((product) => [product.productId, product]));
    return cart.items.map((item) => {
      const fresh = byId.get(item.productId);
      if (!fresh || fresh.requiresStoreSelection || fresh.unitPrice === null) return item;
      return {
        ...item,
        name: fresh.name,
        sku: fresh.sku,
        category: fresh.category,
        packDescription: fresh.packDescription,
        unit: fresh.unit,
        unitPrice: fresh.unitPrice,
        gstPercentage: fresh.gstPercentage,
        gstConfigured: fresh.gstConfigured,
        cgstRatePercent: fresh.cgstRatePercent,
        sgstRatePercent: fresh.sgstRatePercent,
        igstRatePercent: fresh.igstRatePercent,
        supplyType: fresh.supplyType,
        availableQuantity: fresh.availableQuantity,
      };
    });
  }, [cart.items, products]);

  const liveTotals = useMemo(() => computeInclusiveCartTotals(liveCartItems), [liveCartItems]);

  const quantities = useMemo(
    () =>
      cart.items.reduce<Record<string, number>>((acc, item) => {
        acc[item.productId] = item.quantity;
        return acc;
      }, {}),
    [cart.items]
  );

  const handleAdd = (product: (typeof products)[number]) => {
    if (!canCreate || product.requiresStoreSelection || product.unitPrice === null) return;
    cart.addProduct({
      productId: product.productId,
      name: product.name,
      sku: product.sku,
      category: product.category,
      packDescription: product.packDescription,
      unit: product.unit,
      unitPrice: product.unitPrice,
      gstPercentage: product.gstPercentage,
      gstConfigured: product.gstConfigured,
      cgstRatePercent: product.cgstRatePercent,
      sgstRatePercent: product.sgstRatePercent,
      igstRatePercent: product.igstRatePercent,
      supplyType: product.supplyType,
      availableQuantity: product.availableQuantity,
      batchNumber: product.batchNumber,
      expiryDate: product.expiryDate,
    });
  };

  const handleIncrement = (productId: string) => {
    const cartItem = liveCartItems.find((item) => item.productId === productId);
    if (cartItem && cartItem.quantity >= Math.floor(cartItem.availableQuantity)) return;
    cart.increment(productId);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Farmer Order Products"
        description="Issue GST-inclusive farm inputs to eligible farmers from store batches using FEFO allocation, with wallet, cash or UPI payment."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canView && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/fpc/procurement/farmer-orders/history')}
              >
                Purchase History
              </Button>
            )}
            {canCreate && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate('/fpc/procurement/farmer-orders/manage')}
              >
                Pricing &amp; Approvals
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabNav
          variant="catalogue"
          ariaLabel="Farmer order workspaces"
          activeKey="catalogue"
          onChange={(key) => {
            if (key === 'history') navigate('/fpc/procurement/farmer-orders/history');
          }}
          items={[
            {
              key: 'catalogue',
              label: (
                <>
                  Farmer Product Catalogue &amp; Cart
                  <Badge variant="brand" size="sm">
                    {cart.totals.totalItems}
                  </Badge>
                </>
              ),
            },
            ...(canView
              ? [
                  {
                    key: 'history' as const,
                    label: 'Farmer Purchases',
                  },
                ]
              : []),
          ]}
        />
        <p className="text-xs font-medium text-secondary">
          {cataloguePage?.totalCount ?? 0} Farmer Products Available
        </p>
      </div>

      {!canCreate && (
        <Alert tone="info" variant="bordered">
          Read-only view: you can browse products and farmer purchase history. Creating farmer issues,
          pricing changes, approvals and cancellations require FPC Admin permissions.
        </Alert>
      )}

      <div
        className={
          canCreate ? 'sp-catalogue-layout' : 'sp-catalogue-layout sp-catalogue-layout--readonly'
        }
      >
        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <FarmerCatalogueFilters
              search={filters.search}
              category={filters.category}
              onSearchChange={setSearch}
              onCategoryChange={setCategory}
            />
            <div className="w-full md:w-64 md:shrink-0">
              <Select
                label="Issuing store (price & stock scope)"
                size="sm"
                value={filters.storeId}
                onChange={(event) => setStoreId(String(event.target.value))}
                options={[
                  { value: '', label: 'All stores / FPC default price' },
                  ...stores.map((store) => ({
                    value: store.id,
                    label: `${store.storeCode} — ${store.storeName}`,
                  })),
                ]}
              />
            </div>
          </div>

          <FarmerCatalogueGrid
            products={products}
            quantities={quantities}
            isLoading={isLoading}
            isFetching={isFetching}
            isError={isError}
            errorMessage={
              isError ? extractApiErrorMessage(error, 'Farmer product catalogue could not be loaded.') : null
            }
            onRetry={() => void refetch()}
            onAdd={handleAdd}
            onIncrement={handleIncrement}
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
          <FarmerCartPanel
            items={liveCartItems}
            totals={liveTotals}
            onIncrement={handleIncrement}
            onDecrement={(productId) => cart.decrement(productId)}
            onRemove={(productId) => cart.remove(productId)}
            onClear={cart.clear}
            onCheckout={() => navigate('/fpc/procurement/farmer-orders/review')}
          />
        )}
      </div>
    </div>
  );
}

export default FarmerCataloguePage;
