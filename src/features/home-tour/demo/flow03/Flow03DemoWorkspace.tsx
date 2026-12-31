import React, { useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Alert, Badge, Button, ConfirmationModal } from '../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../shared/guards/permissions';
import type { CatalogueCategoryFilter } from '../../../supplier-procurement/types/supplierProcurement.types';
import type { DemoFlow03View, DemoInputProduct, DemoPurchaseOrder } from '../demo.types';
import {
  addDemoProduct,
  linkDemoSupplier,
  resetFlow03Demo,
  setDemoView,
  simulateCancelDemoPo,
  simulateReceiveDemoGoods,
} from '../demoSlice';
import { DemoInputProductModal } from './DemoInputProductModal';
import { DemoLinkSupplierModal } from './DemoLinkSupplierModal';
import { DemoPurchaseOrderDocument } from './DemoPurchaseOrderDocument';
import { DemoReceiveGoodsModal } from './DemoReceiveGoodsModal';
import { ManageCatalogueView } from './views/ManageCatalogueView';
import { CatalogueCartView } from './views/CatalogueCartView';
import { CheckoutPreviewView } from './views/CheckoutPreviewView';
import { OrdersView, type DemoOrderStatusFilter } from './views/OrdersView';
import { DemoSummaryView } from './views/DemoSummaryView';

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
  const [orderStatusFilter, setOrderStatusFilter] = useState<DemoOrderStatusFilter>('All');

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [linkingProduct, setLinkingProduct] = useState<DemoInputProduct | null>(null);
  const [receivingOrder, setReceivingOrder] = useState<DemoPurchaseOrder | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<DemoPurchaseOrder | null>(null);

  const activeDocOrder = useMemo(
    () => demo.orders.find((o) => o.id === demo.activeDocumentOrderId) ?? demo.orders[0] ?? null,
    [demo.orders, demo.activeDocumentOrderId]
  );

  const nextSkuPreview = `DEMO-INP-${String(demo.nextProductSeq).padStart(4, '0')}`;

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
            <ManageCatalogueView
              products={demo.products}
              onAddProduct={() => setIsAddProductOpen(true)}
              onLinkProduct={setLinkingProduct}
            />
          )}

          {/* 2. PRODUCT CATALOGUE & CART */}
          {demo.activeView === 'catalogue' && (
            <CatalogueCartView
              catalogueSearch={catalogueSearch}
              catalogueCategory={catalogueCategory}
              onSearchChange={setCatalogueSearch}
              onCategoryChange={setCatalogueCategory}
            />
          )}

          {/* 3. CHECKOUT & GST PREVIEW */}
          {demo.activeView === 'checkout' && <CheckoutPreviewView />}

          {/* 4. PURCHASE ORDERS LIST & GRN */}
          {demo.activeView === 'orders' && (
            <OrdersView
              orderSearch={orderSearch}
              orderStatusFilter={orderStatusFilter}
              onOrderSearchChange={setOrderSearch}
              onOrderStatusFilterChange={setOrderStatusFilter}
              onReceiveOrder={setReceivingOrder}
              onCancelOrder={setCancelOrderTarget}
            />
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
          {demo.activeView === 'summary' && <DemoSummaryView onExit={onExit} />}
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
