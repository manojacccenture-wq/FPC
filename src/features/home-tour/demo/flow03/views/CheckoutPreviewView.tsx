import { useMemo } from 'react';
import { ShoppingCart } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  FormField,
  InfoStrip,
  Input,
  NumberedSectionCard,
  PageHeader,
  Select,
  StoreSummaryCard,
  SupplierSummaryCard,
  TotalsCard,
} from '../../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../../shared/guards/permissions';
import { CheckoutProductsTable } from '../../../../supplier-procurement/components/checkout/CheckoutProductsTable';
import { computeDemoCartPricing } from '../../demoService';
import {
  setDemoExpectedDeliveryDate,
  setDemoRemarks,
  setDemoSelectedStore,
  setDemoSelectedSupplier,
  setDemoView,
  simulateCreateDemoPo,
} from '../../demoSlice';

/** Flow 03 tab 3 — Purchase order checkout and GST preview. */
export function CheckoutPreviewView() {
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

  const cartPricing = useMemo(() => computeDemoCartPricing(demo), [demo]);
  const nextPoPreview = `DEMO-PO-2026-${String(demo.nextPoSeq).padStart(4, '0')}`;

  return (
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
  );
}
