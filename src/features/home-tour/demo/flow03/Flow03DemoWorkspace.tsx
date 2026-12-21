import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Link2,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CartPanel,
  ConfirmationModal,
  FilterPills,
  FormField,
  InfoStrip,
  Input,
  NumberedSectionCard,
  PageHeader,
  Select,
  StoreSummaryCard,
  SupplierSummaryCard,
  Table,
  TotalsCard,
  type CartPanelLine,
  type TableColumn,
} from '../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../shared/guards/permissions';
import { formatGstComponentSummary } from '../../../../shared/utils/tax';
import { CatalogueFilters } from '../../../supplier-procurement/components/catalogue/CatalogueFilters';
import { CatalogueGrid } from '../../../supplier-procurement/components/catalogue/CatalogueGrid';
import { CheckoutProductsTable } from '../../../supplier-procurement/components/checkout/CheckoutProductsTable';
import { PurchaseOrderSummaryCards } from '../../../supplier-procurement/components/orders/PurchaseOrderSummaryCards';
import { PurchaseOrderTable } from '../../../supplier-procurement/components/orders/PurchaseOrderTable';
import {
  INPUT_CATEGORY_LABELS,
  PURCHASE_ORDER_STATUS_FILTERS,
} from '../../../supplier-procurement/constants/catalogueCategories';
import type {
  CatalogueCategoryFilter,
  PurchaseOrderListItemDto,
} from '../../../supplier-procurement/types/supplierProcurement.types';
import {
  formatGstPercent,
  roundQuantity,
} from '../../../supplier-procurement/utils/supplierProcurement.utils';
import type { DemoFlow03View, DemoInputProduct, DemoPurchaseOrder } from '../demo.types';
import {
  buildDemoCartQuantities,
  computeDemoCartPricing,
  toCatalogueItems,
  toDemoOrderSummary,
  toOrderListItemViews,
} from '../demoService';
import {
  addDemoCartItem,
  addDemoProduct,
  clearDemoCart,
  decrementDemoCartItem,
  incrementDemoCartItem,
  linkDemoSupplier,
  openDemoDocument,
  removeDemoCartItem,
  removeDemoSupplierLink,
  resetFlow03Demo,
  setDemoExpectedDeliveryDate,
  setDemoRemarks,
  setDemoSelectedStore,
  setDemoSelectedSupplier,
  setDemoView,
  simulateCancelDemoPo,
  simulateCreateDemoPo,
  simulateReceiveDemoGoods,
} from '../demoSlice';
import { DemoInputProductModal } from './DemoInputProductModal';
import { DemoLinkSupplierModal } from './DemoLinkSupplierModal';
import { DemoPurchaseOrderDocument } from './DemoPurchaseOrderDocument';
import { DemoReceiveGoodsModal } from './DemoReceiveGoodsModal';

export interface Flow03DemoWorkspaceProps {
  onExit: () => void;
}

const DEMO_TABS: ReadonlyArray<{ key: DemoFlow03View; label: string }> = [
  { key: 'manage', label: '1. Manage Input Catalogue' },
  { key: 'catalogue', label: '2. Product Catalogue & Cart' },
  { key: 'checkout', label: '3. PO Checkout & GST' },
  { key: 'orders', label: '4. Purchase Orders & GRN' },
  { key: 'document', label: '5. PO / GRN Preview' },
  { key: 'summary', label: '6. Demo Summary' },
];

export const Flow03DemoWorkspace: React.FC<Flow03DemoWorkspaceProps> = ({ onExit }) => {
  const dispatch = useAppDispatch();
  const demo = useAppSelector((state) => state.homeTourDemo);
  const currentUser = useAppSelector((state) => state.auth.currentUser);

  // Respect real user permissions — demo mode NEVER grants extra permissions!
  const canCreate = hasAnyPermission(currentUser, ['supplier_procurement:create']);
  const canReceive = hasAnyPermission(currentUser, ['supplier_procurement:receive']);

  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueCategory, setCatalogueCategory] = useState<CatalogueCategoryFilter>('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'All' | 'PendingDelivery' | 'PartiallyReceived' | 'Received'
  >('All');

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [linkingProduct, setLinkingProduct] = useState<DemoInputProduct | null>(null);
  const [receivingOrder, setReceivingOrder] = useState<DemoPurchaseOrder | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<DemoPurchaseOrder | null>(null);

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

  const activeDocOrder = useMemo(
    () => demo.orders.find((o) => o.id === demo.activeDocumentOrderId) ?? demo.orders[0] ?? null,
    [demo.orders, demo.activeDocumentOrderId]
  );

  const nextSkuPreview = `DEMO-INP-${String(demo.nextProductSeq).padStart(4, '0')}`;
  const nextPoPreview = `DEMO-PO-2026-${String(demo.nextPoSeq).padStart(4, '0')}`;

  const manageColumns: TableColumn<DemoInputProduct>[] = [
    {
      id: 'sku',
      header: 'SKU (AUTO)',
      cell: (p) => <span className="font-mono text-xs font-semibold text-brand">{p.sku}</span>,
    },
    {
      id: 'product',
      header: 'PRODUCT / COMMODITY',
      cell: (p) => (
        <div>
          <p className="font-semibold text-primary text-xs">{p.name}</p>
          <p className="text-[11px] text-secondary">
            {p.commodityName} · {INPUT_CATEGORY_LABELS[p.category]} · {p.packDescription}
          </p>
        </div>
      ),
    },
    {
      id: 'gst',
      header: 'GST CONFIG',
      cell: (p) =>
        p.gstConfigured ? (
          <Badge variant="success">
            {formatGstComponentSummary(
              p.cgstRatePercent,
              p.sgstRatePercent,
              p.igstRatePercent,
              true
            )}
          </Badge>
        ) : (
          <Badge variant="warning">GST not configured (0%)</Badge>
        ),
    },
    {
      id: 'tracking',
      header: 'GRN TRACKING',
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.isBatchTracked && <Badge variant="info">Batch</Badge>}
          {p.isExpiryTracked && <Badge variant="info">Expiry</Badge>}
          {p.isManufacturingDateTracked && <Badge variant="info">Mfg Date</Badge>}
          {!p.isBatchTracked && !p.isExpiryTracked && !p.isManufacturingDateTracked && (
            <Badge variant="neutral">None</Badge>
          )}
        </div>
      ),
    },
    {
      id: 'suppliers',
      header: 'LINKED SUPPLIERS',
      cell: (p) => (
        <div className="space-y-1">
          {p.supplierLinks.length === 0 ? (
            <span className="text-xs text-secondary">No supplier linked</span>
          ) : (
            p.supplierLinks.map((link) => (
              <div key={link.id} className="flex items-center gap-1.5 text-[11px]">
                <span className="font-medium text-primary">
                  {link.supplierName} (₹{link.unitPrice}/{p.unit})
                </span>
                {link.isPreferred && <Badge variant="success">Preferred</Badge>}
                {canCreate && (
                  <button
                    type="button"
                    aria-label={`Remove ${link.supplierName} from ${p.name}`}
                    className="text-secondary hover:text-danger cursor-pointer"
                    onClick={() =>
                      dispatch(removeDemoSupplierLink({ productId: p.id, linkId: link.id }))
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'ACTIONS',
      align: 'right',
      cell: (p) =>
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            leadingIcon={<Link2 className="h-3 w-3" />}
            onClick={() => setLinkingProduct(p)}
          >
            Link Supplier
          </Button>
        ) : (
          <span className="text-[11px] text-secondary">Read-only</span>
        ),
    },
  ];

  const handleOpenReceiveByListItem = (row: PurchaseOrderListItemDto) => {
    const found = demo.orders.find((o) => o.id === row.id);
    if (found) setReceivingOrder(found);
  };

  return (
    <div className="fpc-demo-backdrop" role="region" aria-label="Flow 03 Safe Demo Workspace">
      <div className="fpc-demo-shell">
        {/* Persistent DEMO MODE Header Banner */}
        <div className="fpc-demo-banner" data-testid="demo-mode-banner">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Badge variant="warning">DEMO MODE · SAMPLE DATA</Badge>
            <span className="text-xs font-medium">
              This is a simulated operation. No actual purchase order, goods receipt, inventory
              update or database record will be created.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="xs"
              leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                dispatch(resetFlow03Demo());
                setCatalogueSearch('');
                setCatalogueCategory('All');
                setOrderSearch('');
                setOrderStatusFilter('All');
              }}
            >
              Restart Demo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leadingIcon={<X className="h-3.5 w-3.5" />}
              onClick={onExit}
            >
              Exit Demo
            </Button>
          </div>
        </div>

        {/* Workspace Scroll Container */}
        <div className="fpc-demo-content">
          {!canCreate && !canReceive && (
            <Alert tone="info" variant="bordered">
              <strong>Read-Only Demo View:</strong> Your account holds view permission only.
              Create, Link, Submit PO, and Receive Goods simulation actions are disabled to match
              your real permissions.
            </Alert>
          )}

          {/* View Switcher matching Flow 03 tabs */}
          <div className="sp-catalogue-tabs overflow-x-auto" role="tablist" aria-label="Flow 03 Demo Steps">
            {DEMO_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={demo.activeView === tab.key}
                data-tour={`demo-tab-${tab.key}`}
                className={`sp-catalogue-tab whitespace-nowrap${
                  demo.activeView === tab.key ? ' is-active' : ''
                }`}
                onClick={() => dispatch(setDemoView(tab.key))}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 1. MANAGE INPUT CATALOGUE */}
          {demo.activeView === 'manage' && (
            <div className="space-y-4" data-tour="demo-manage-view">
              <PageHeader
                eyebrow="ORDER STOCK FROM SUPPLIER · DEMO MODE"
                title="Manage Input Catalogue (Sample)"
                description="Configure FPC-specific input products linked to Global Commodities with auto-generated SKUs and GRN tracking flags."
                actions={
                  <div className="flex flex-wrap gap-2">
                    {canCreate && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        data-tour="demo-add-product"
                        leadingIcon={<Plus className="h-4 w-4" />}
                        onClick={() => setIsAddProductOpen(true)}
                      >
                        Add Sample Product
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => dispatch(setDemoView('catalogue'))}
                    >
                      Go to Product Catalogue
                    </Button>
                  </div>
                }
              />

              <Card className="p-0 overflow-hidden">
                <Table<DemoInputProduct>
                  columns={manageColumns}
                  data={demo.products}
                  getRowKey={(p) => p.id}
                  emptyState="No sample products found."
                />
              </Card>
            </div>
          )}

          {/* 2. PRODUCT CATALOGUE & CART */}
          {demo.activeView === 'catalogue' && (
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
                    onSearchChange={setCatalogueSearch}
                    onCategoryChange={setCatalogueCategory}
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
          )}

          {/* 3. CHECKOUT & GST PREVIEW */}
          {demo.activeView === 'checkout' && (
            <div className="space-y-4" data-tour="demo-checkout-view">
              <PageHeader
                eyebrow="ORDER STOCK FROM SUPPLIER · DEMO MODE"
                title={`Purchase Order Preview · ${nextPoPreview}`}
                description="Verify supplier, destination store, GST breakdown, and simulate submitting a purchase order."
                actions={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => dispatch(setDemoView('catalogue'))}
                  >
                    Back to Sample Catalogue
                  </Button>
                }
              />

              {demo.cart.length === 0 ? (
                <Alert tone="info" variant="bordered">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>Your sample cart is empty. Add sample products first to test GST & PO checkout.</span>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leadingIcon={<ShoppingCart className="h-3.5 w-3.5" />}
                      onClick={() => dispatch(setDemoView('catalogue'))}
                    >
                      Browse Sample Catalogue
                    </Button>
                  </div>
                </Alert>
              ) : (
                <div className="space-y-4">
                  <NumberedSectionCard step={1} title="Supplier & Delivery Store (Sample)">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <FormField label="Sample Supplier">
                        <Select
                          size="sm"
                          value={demo.selectedSupplierId}
                          onChange={(e) => dispatch(setDemoSelectedSupplier(e.target.value))}
                          options={demo.suppliers.map((s) => ({
                            value: s.id,
                            label: `${s.name} · ${s.state}`,
                          }))}
                        />
                      </FormField>
                      <FormField label="Sample Delivery Store">
                        <Select
                          size="sm"
                          value={demo.selectedStoreId}
                          onChange={(e) => dispatch(setDemoSelectedStore(e.target.value))}
                          options={demo.stores.map((s) => ({
                            value: s.id,
                            label: `${s.name} (${s.state})`,
                          }))}
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {selectedSupplier && (
                        <SupplierSummaryCard
                          code={selectedSupplier.code}
                          name={selectedSupplier.name}
                          contactPerson={selectedSupplier.contactPerson}
                          phone={selectedSupplier.phone}
                          gstin={selectedSupplier.gstin}
                          address={selectedSupplier.address}
                          paymentTermsDays={selectedSupplier.paymentTermsDays}
                        />
                      )}
                      {selectedStore && (
                        <StoreSummaryCard
                          code={selectedStore.code}
                          name={selectedStore.name}
                          location={selectedStore.location}
                          address={selectedStore.address}
                          managerName={selectedStore.managerName}
                          contactPhone={selectedStore.contactPhone}
                        />
                      )}
                    </div>
                  </NumberedSectionCard>

                  <NumberedSectionCard step={2} title="Order Lines & Centralized GST Calculation">
                    {cartPricing.hasUnconfiguredGst && (
                      <Alert tone="warning" variant="bordered" className="mb-3">
                        One or more sample products do not have GST configured. In Flow 03, 0% GST
                        is applied with a warning and submission remains allowed.
                      </Alert>
                    )}

                    <InfoStrip>
                      Supply Type:{' '}
                      <strong>
                        {cartPricing.supplyType === 'IntraState'
                          ? 'Intra-State (CGST + SGST)'
                          : 'Inter-State (IGST)'}
                      </strong>{' '}
                      · CGST: <strong>₹{cartPricing.totalCgst.toFixed(2)}</strong> · SGST:{' '}
                      <strong>₹{cartPricing.totalSgst.toFixed(2)}</strong> · IGST:{' '}
                      <strong>₹{cartPricing.totalIgst.toFixed(2)}</strong>
                    </InfoStrip>

                    <div className="mt-3" data-tour="demo-checkout-table">
                      <CheckoutProductsTable lines={cartPricing.lines} />
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField label="Expected Delivery Date">
                        <Input
                          type="date"
                          size="sm"
                          value={demo.expectedDeliveryDate}
                          onChange={(e) => dispatch(setDemoExpectedDeliveryDate(e.target.value))}
                        />
                      </FormField>
                      <FormField label="Remarks / Instructions (Sample)">
                        <Input
                          size="sm"
                          value={demo.remarks}
                          onChange={(e) => dispatch(setDemoRemarks(e.target.value))}
                          placeholder="Optional delivery note"
                        />
                      </FormField>
                    </div>

                    <div className="mt-4" data-tour="demo-totals-card">
                      <TotalsCard
                        subtotalAmount={cartPricing.subtotalAmount}
                        totalGstAmount={cartPricing.totalGstAmount}
                        grandTotalAmount={cartPricing.grandTotalAmount}
                        showAmountInWords
                        amountInWords="DEMO ONLY — Simulated amount (not posted)"
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => dispatch(setDemoView('catalogue'))}
                      >
                        Edit Sample Cart
                      </Button>
                      {canCreate ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          data-tour="demo-submit-po"
                          onClick={() => dispatch(simulateCreateDemoPo())}
                        >
                          Simulate Submit Purchase Order
                        </Button>
                      ) : (
                        <Badge variant="neutral">Read-only: supplier_procurement:create required</Badge>
                      )}
                    </div>
                  </NumberedSectionCard>
                </div>
              )}
            </div>
          )}

          {/* 4. PURCHASE ORDERS LIST & GRN */}
          {demo.activeView === 'orders' && (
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
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search sample PO, supplier, or store..."
                    leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                  />
                </div>
                <FilterPills
                  options={PURCHASE_ORDER_STATUS_FILTERS}
                  value={orderStatusFilter}
                  onChange={setOrderStatusFilter}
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
                    if (found) setCancelOrderTarget(found);
                  }}
                />
              </Card>
            </div>
          )}

          {/* 5. PO / GRN DOCUMENT PREVIEW */}
          {demo.activeView === 'document' && (
            <div data-tour="demo-document-view">
              {activeDocOrder ? (
                <DemoPurchaseOrderDocument
                  order={activeDocOrder}
                  canReceive={canReceive}
                  onBackToOrders={() => dispatch(setDemoView('orders'))}
                  onOpenReceive={() => setReceivingOrder(activeDocOrder)}
                  onFinishToSummary={() => dispatch(setDemoView('summary'))}
                />
              ) : (
                <Alert tone="info" variant="bordered">
                  No sample purchase order selected.
                </Alert>
              )}
            </div>
          )}

          {/* 6. FINAL DEMO SUMMARY */}
          {demo.activeView === 'summary' && (
            <div className="space-y-4" data-tour="demo-summary-view">
              <Card className="p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="text-lg font-bold text-primary">
                      Flow 03 Safe Demo Walkthrough Complete
                    </h2>
                    <p className="text-sm text-secondary mt-1">
                      You practiced the complete Order Stock from Supplier workflow using sample
                      data. No real purchase orders, goods receipts, inventory ledger entries, or
                      database records were created or modified.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg border border-default bg-neutral-50 p-3">
                    <span className="block text-secondary font-medium">Sample Products</span>
                    <span className="text-lg font-bold text-primary">{demo.products.length}</span>
                  </div>
                  <div className="rounded-lg border border-default bg-neutral-50 p-3">
                    <span className="block text-secondary font-medium">Sample POs</span>
                    <span className="text-lg font-bold text-primary">{demo.orders.length}</span>
                  </div>
                  <div className="rounded-lg border border-default bg-neutral-50 p-3">
                    <span className="block text-secondary font-medium">Simulated GRNs</span>
                    <span className="text-lg font-bold text-primary">
                      {demo.orders.reduce((s, o) => s + o.receipts.length, 0)}
                    </span>
                  </div>
                </div>

                {demo.simulatedEvents.length > 0 && (
                  <div className="rounded-lg border border-default p-3 space-y-1">
                    <p className="text-xs font-semibold text-primary">
                      Simulated Actions Performed (In-Memory Only):
                    </p>
                    <ul className="list-disc list-inside text-xs text-secondary space-y-0.5">
                      {demo.simulatedEvents.map((ev, idx) => (
                        <li key={idx}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={() => dispatch(resetFlow03Demo())}
                  >
                    Restart Demo
                  </Button>
                  <Button type="button" variant="primary" size="sm" onClick={onExit}>
                    Finish & Exit Demo
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Demo Modals */}
      <DemoInputProductModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        commodities={demo.commodities}
        nextSkuPreview={nextSkuPreview}
        onSave={(payload) => dispatch(addDemoProduct(payload))}
      />

      <DemoLinkSupplierModal
        isOpen={Boolean(linkingProduct)}
        onClose={() => setLinkingProduct(null)}
        product={linkingProduct}
        suppliers={demo.suppliers}
        onSave={(payload) => dispatch(linkDemoSupplier(payload))}
      />

      <DemoReceiveGoodsModal
        isOpen={Boolean(receivingOrder)}
        onClose={() => setReceivingOrder(null)}
        order={receivingOrder}
        onConfirm={(payload) => {
          dispatch(simulateReceiveDemoGoods(payload));
          dispatch(setDemoView('document'));
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(cancelOrderTarget)}
        onClose={() => setCancelOrderTarget(null)}
        title={`Simulate Cancel ${cancelOrderTarget?.poNumber ?? ''} (DEMO)`}
        description="This only updates the in-memory sample order status to Cancelled. No real PO is touched."
        confirmLabel="Simulate Cancel PO"
        variant="destructive"
        onConfirm={() => {
          if (cancelOrderTarget) {
            dispatch(
              simulateCancelDemoPo({
                orderId: cancelOrderTarget.id,
                reason: 'Simulated cancellation during demo walkthrough',
              })
            );
          }
          setCancelOrderTarget(null);
        }}
      />
    </div>
  );
};
