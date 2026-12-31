import { useMemo } from 'react';
import {
  Badge,
  Button,
  CartPanel,
  FormField,
  PageHeader,
  Select,
  type CartPanelLine,
} from '../../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../../shared/guards/permissions';
import { formatGstPercent, roundQuantity } from '../../../../supplier-procurement/utils/supplierProcurement.utils';
import { CatalogueFilters } from '../../../../supplier-procurement/components/catalogue/CatalogueFilters';
import { CatalogueGrid } from '../../../../supplier-procurement/components/catalogue/CatalogueGrid';
import type { CatalogueCategoryFilter } from '../../../../supplier-procurement/types/supplierProcurement.types';
import {
  buildDemoCartQuantities,
  computeDemoCartPricing,
  toCatalogueItems,
} from '../../demoService';
import {
  addDemoCartItem,
  clearDemoCart,
  decrementDemoCartItem,
  incrementDemoCartItem,
  removeDemoCartItem,
  setDemoSelectedSupplier,
  setDemoView,
} from '../../demoSlice';

export interface CatalogueCartViewProps {
  catalogueSearch: string;
  catalogueCategory: CatalogueCategoryFilter;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: CatalogueCategoryFilter) => void;
}

/** Flow 03 tab 2 — Sample product catalogue and cart. */
export function CatalogueCartView({
  catalogueSearch,
  catalogueCategory,
  onSearchChange,
  onCategoryChange,
}: CatalogueCartViewProps) {
  const dispatch = useAppDispatch();
  const demo = useAppSelector((state) => state.homeTourDemo);
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  // Respect real user permissions — demo mode NEVER grants extra permissions!
  const canCreate = hasAnyPermission(currentUser, ['supplier_procurement:create']);

  const selectedSupplier = useMemo(
    () => demo.suppliers.find((s) => s.id === demo.selectedSupplierId),
    [demo.suppliers, demo.selectedSupplierId]
  );
  const selectedStore = useMemo(
    () => demo.stores.find((s) => s.id === demo.selectedStoreId),
    [demo.stores, demo.selectedStoreId]
  );

  const catalogueItems = useMemo(
    () =>
      toCatalogueItems(
        demo.products,
        selectedSupplier,
        selectedStore,
        catalogueSearch,
        catalogueCategory
      ),
    [demo.products, selectedSupplier, selectedStore, catalogueSearch, catalogueCategory]
  );

  const cartQuantities = useMemo(() => buildDemoCartQuantities(demo.cart), [demo.cart]);
  const cartPricing = useMemo(() => computeDemoCartPricing(demo), [demo]);

  const cartPanelLines: CartPanelLine[] = useMemo(
    () =>
      cartPricing.lines.map((line) => ({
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
        availableQuantity: 999,
      })),
    [cartPricing.lines]
  );

  const cartTotals = useMemo(
    () => ({
      totalItems: cartPricing.lines.length,
      totalUnits: roundQuantity(cartPricing.lines.reduce((s, l) => s + l.quantity, 0)),
      subtotalAmount: cartPricing.subtotalAmount,
      totalGstAmount: cartPricing.totalGstAmount,
      grandTotalAmount: cartPricing.grandTotalAmount,
    }),
    [cartPricing]
  );

  return (
    <div className="space-y-4" data-tour="demo-catalogue-view">
      <PageHeader
        eyebrow="ORDER STOCK FROM SUPPLIER · DEMO MODE"
        title="Services · Purchase Orders & Store Supply (Sample)"
        description="Browse sample supplier-linked inputs, filter by category, and build a simulated order cart."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => dispatch(setDemoView('orders'))}
          >
            View Sample Purchase Orders ({demo.orders.length})
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-default bg-white p-3" data-tour="demo-supplier-select">
        <FormField label="Preview Supplier Offer (Intra vs Inter-State GST)" className="min-w-[260px]">
          <Select
            size="sm"
            value={demo.selectedSupplierId}
            onChange={(e) => dispatch(setDemoSelectedSupplier(e.target.value))}
            options={demo.suppliers.map((s) => ({
              value: s.id,
              label: `${s.name} · ${s.state} (${
                s.state === selectedStore?.state ? 'CGST+SGST' : 'IGST'
              })`,
            }))}
          />
        </FormField>
        <Badge variant="info">
          Supply Type:{' '}
          {selectedSupplier?.state === selectedStore?.state
            ? 'Intra-State (CGST + SGST)'
            : 'Inter-State (IGST)'}
        </Badge>
      </div>

      <div className="sp-catalogue-layout">
        <div className="space-y-4 min-w-0">
          <CatalogueFilters
            search={catalogueSearch}
            category={catalogueCategory}
            onSearchChange={onSearchChange}
            onCategoryChange={onCategoryChange}
          />
          <CatalogueGrid
            products={catalogueItems}
            quantities={cartQuantities}
            isLoading={false}
            isFetching={false}
            isError={false}
            readOnly={!canCreate}
            onRetry={() => undefined}
            onAdd={(product) =>
              dispatch(
                addDemoCartItem({
                  productId: product.productId,
                  supplierId: product.supplierId ?? undefined,
                })
              )
            }
            onIncrement={(productId) => dispatch(incrementDemoCartItem(productId))}
            onDecrement={(productId) => dispatch(decrementDemoCartItem(productId))}
          />
        </div>

        <div data-tour="demo-cart-panel">
          <CartPanel
            lines={cartPanelLines}
            totals={cartTotals}
            ignoreMaxLimit
            onIncrement={(productId) => dispatch(incrementDemoCartItem(productId))}
            onDecrement={(productId) => dispatch(decrementDemoCartItem(productId))}
            onRemove={(productId) => dispatch(removeDemoCartItem(productId))}
            onClear={() => dispatch(clearDemoCart())}
            onCheckout={() => dispatch(setDemoView('checkout'))}
          />
        </div>
      </div>
    </div>
  );
}
