import { useMemo, useState } from 'react';
import { Controller } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2 } from 'lucide-react';
import {
  Alert,
  Button,
  DatePicker,
  EntitySelect,
  NumberedSectionCard,
  PageHeader,
  StoreSummaryCard,
  SupplierSummaryCard,
  TotalsCard,
} from '../../../../../shared/components';
import { formatDateToISO } from '../../../../../shared/utils/date';
import {
  useGetEligibleWarehousesQuery,
} from '../../../../../features/procurement/api/procurementApi';
import {
  useGetSupplierByIdQuery,
  useGetSuppliersQuery,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { useGetStoreByIdQuery } from '../../../../../features/stores/api/storesApi';
import { CheckoutProductsTable } from '../../../../../features/supplier-procurement/components/checkout/CheckoutProductsTable';
import {
  useCreatePurchaseOrderMutation,
  useGetNextPoNumberQuery,
  usePreviewPurchaseOrderTaxQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import { useCart } from '../../../../../features/supplier-procurement/hooks/useCart';
import { usePurchaseOrderForm } from '../../../../../features/supplier-procurement/hooks/usePurchaseOrderForm';
import { amountToIndianWords } from '../../../../../features/supplier-procurement/utils/numberToIndianWords';
import {
  createIdempotencyKey,
  extractApiErrorMessage,
  getTodayIso,
} from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseOrderCheckoutPage() {
  const navigate = useNavigate();
  const cart = useCart();
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: suppliersData, isLoading: isSuppliersLoading } = useGetSuppliersQuery({
    status: 'Active',
    pageNumber: 1,
    pageSize: 100,
  });
  const suppliers = suppliersData?.items ?? [];

  const { data: warehouses = [], isLoading: isWarehousesLoading } =
    useGetEligibleWarehousesQuery();

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = usePurchaseOrderForm({
    defaultSupplierId: cart.items[0]?.supplierId ?? '',
  });

  const watchedSupplierId = watch('supplierId');
  const watchedStoreId = watch('storeId');
  const watchedOrderDate = watch('orderDate');

  const effectiveSupplierId =
    watchedSupplierId || cart.items[0]?.supplierId || suppliers[0]?.id || '';
  const effectiveStoreId = watchedStoreId || warehouses[0]?.id || '';
  const orderDateIso = formatDateToISO(watchedOrderDate) || getTodayIso();

  const selectedSupplier = suppliers.find((supplier) => supplier.id === effectiveSupplierId);
  const { data: supplierProfile } = useGetSupplierByIdQuery(effectiveSupplierId, {
    skip: !effectiveSupplierId,
  });
  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === effectiveStoreId);
  const { data: storeDetails } = useGetStoreByIdQuery(effectiveStoreId, {
    skip: !effectiveStoreId,
  });

  const { data: nextPoPreview } = useGetNextPoNumberQuery(
    { orderDate: orderDateIso },
    { skip: cart.items.length === 0 }
  );

  const taxPreviewRequest = useMemo(
    () => ({
      supplierId: effectiveSupplierId,
      storeId: effectiveStoreId,
      orderDate: orderDateIso,
      lines: cart.items.map((item) => ({
        inputProductId: item.productId,
        quantity: item.quantity,
        unit: item.unit,
      })),
    }),
    [cart.items, effectiveStoreId, effectiveSupplierId, orderDateIso]
  );

  const canPreviewTax = Boolean(
    effectiveSupplierId &&
      effectiveStoreId &&
      orderDateIso &&
      cart.items.length > 0
  );

  const { data: taxPreview } = usePreviewPurchaseOrderTaxQuery(taxPreviewRequest, {
    skip: !canPreviewTax,
    refetchOnMountOrArgChange: true,
  });

  const checkoutLines = useMemo(() => {
    if (!taxPreview) return cart.totals.lines;
    const previewByProduct = new Map(
      taxPreview.lines.map((line) => [line.inputProductId, line])
    );
    return cart.totals.lines.map((line) => {
      const matched = previewByProduct.get(line.productId);
      if (!matched) return line;
      return {
        ...line,
        unitPrice: matched.unitPrice,
        gstPercentage: matched.gstPercentage,
        gstConfigured: matched.gstConfigured,
        supplyType: matched.supplyType,
        cgstRatePercent: matched.cgstRatePercent,
        cgstAmount: matched.cgstAmount,
        sgstRatePercent: matched.sgstRatePercent,
        sgstAmount: matched.sgstAmount,
        igstRatePercent: matched.igstRatePercent,
        igstAmount: matched.igstAmount,
        taxableAmount: matched.taxableAmount,
        gstAmount: matched.gstAmount,
        lineTotalAmount: matched.lineTotalAmount,
      };
    });
  }, [cart.totals.lines, taxPreview]);

  const effectiveSubtotal = taxPreview?.subtotalAmount ?? cart.totals.subtotalAmount;
  const effectiveGstTotal = taxPreview?.gstAmount ?? cart.totals.totalGstAmount;
  const effectiveGrandTotal = taxPreview?.grandTotalAmount ?? cart.totals.grandTotalAmount;
  const effectiveWords =
    taxPreview?.grandTotalInWords ?? amountToIndianWords(effectiveGrandTotal);
  const hasUnconfiguredTax =
    taxPreview?.hasUnconfiguredTaxWarning ??
    checkoutLines.some((line) => !line.gstConfigured);

  const [createPurchaseOrder, { isLoading: isCreating }] = useCreatePurchaseOrderMutation();

  const supplierName =
    supplierProfile?.partner.businessName ?? selectedSupplier?.businessName ?? '';
  const supplierCode =
    supplierProfile?.supplierCode ?? selectedSupplier?.supplierCode ?? '';
  const supplierCategory =
    supplierProfile?.supplierCategory ?? selectedSupplier?.supplierCategory ?? null;
  const supplierPartner = supplierProfile?.partner;
  const supplierAddress = supplierPartner
    ? [
        supplierPartner.address,
        supplierPartner.district,
        supplierPartner.state,
        supplierPartner.pinCode,
      ]
        .filter((part) => Boolean(part && part.trim()))
        .join(', ')
    : [selectedSupplier?.district, selectedSupplier?.state]
        .filter((part) => Boolean(part && part.trim()))
        .join(', ');
  const supplierPhone =
    supplierPartner?.maskedMobileNumber ?? selectedSupplier?.maskedMobileNumber ?? '';

  const storeName = storeDetails?.storeName ?? selectedWarehouse?.storeName ?? '';
  const storeCode = storeDetails?.storeCode ?? selectedWarehouse?.storeCode ?? '';
  const storeLocation = storeDetails
    ? [storeDetails.district, storeDetails.state].filter(Boolean).join(', ')
    : '';
  const storeAddress = storeDetails
    ? [
        storeDetails.addressLine,
        storeDetails.district,
        storeDetails.state,
        storeDetails.pinCode,
      ]
        .filter((part) => Boolean(part && part.trim()))
        .join(', ')
    : '';

  const onSubmit = handleSubmit(async (values) => {
    if (isCreating) return;
    setSubmitError(null);

    if (cart.items.length === 0) {
      setSubmitError('Your cart is empty. Add products before placing a purchase order.');
      return;
    }
    if (!effectiveSupplierId) {
      setError('supplierId', { type: 'manual', message: 'Select a supplier to continue.' });
      return;
    }
    if (!effectiveStoreId) {
      setError('storeId', {
        type: 'manual',
        message: 'Select a delivery store or warehouse to continue.',
      });
      return;
    }

    const orderDate = formatDateToISO(values.orderDate);
    const expectedDeliveryDate = formatDateToISO(values.expectedDeliveryDate);
    if (!orderDate || !expectedDeliveryDate) {
      setSubmitError('Enter valid order and expected delivery dates.');
      return;
    }

    try {
      const created = await createPurchaseOrder({
        supplierId: effectiveSupplierId,
        storeId: effectiveStoreId,
        orderDate,
        expectedDeliveryDate,
        remarks: values.remarks.trim() || null,
        lines: cart.items.map((item) => ({
          inputProductId: item.productId,
          quantity: item.quantity,
          unit: item.unit,
        })),
        idempotencyKey,
      }).unwrap();

      cart.clear();
      navigate(`/fpc/procurement/purchase-orders/${created.id}?created=1`);
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, 'Unable to create the purchase order. Please review and try again.')
      );
    }
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Services · Purchase Orders & Store Supply"
        description="Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses."
      />

      <div className="sp-checkout-shell">
        <div className="sp-checkout-topbar">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => navigate('/fpc/procurement/input-catalogue')}
          >
            Back to Cart &amp; Products
          </Button>
          <p className="sp-checkout-topbar__count">
            Purchase Order Checkout · {cart.totals.totalItems} Items Selected
          </p>
        </div>

        {cart.items.length === 0 ? (
          <div className="sp-empty-state space-y-3">
            <p>Your cart is empty. Add products from the catalogue before checkout.</p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate('/fpc/procurement/input-catalogue')}
            >
              Browse Product Catalogue
            </Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {submitError && <Alert tone="danger">{submitError}</Alert>}

            <NumberedSectionCard
              step={1}
              title="Supplier Selection"
              mandatory
              statusLabel={effectiveSupplierId ? 'Verified Supplier Selected' : null}
              description="Select the registered input supplier from your Supplier Master. All tax, contact and credit terms will be linked to the order."
            >
              <EntitySelect
                id="checkout-supplier"
                value={effectiveSupplierId}
                options={suppliers.map((supplier) => ({
                  value: supplier.id,
                  label: `${supplier.businessName} (${supplier.supplierCode})`,
                }))}
                onChange={(nextSupplierId) => {
                  setValue('supplierId', nextSupplierId, { shouldValidate: true, shouldDirty: true });
                  clearErrors('supplierId');
                }}
                placeholder={isSuppliersLoading ? 'Loading suppliers...' : 'Select supplier'}
                disabled={isSuppliersLoading}
                error={errors.supplierId?.message}
              />
              {effectiveSupplierId && (
                <SupplierSummaryCard
                  code={supplierCode}
                  name={supplierName}
                  category={supplierCategory}
                  contactPerson={
                    supplierPartner?.contactPerson ?? selectedSupplier?.contactPerson ?? ''
                  }
                  phone={supplierPhone}
                  gstin={supplierPartner?.gstin ?? selectedSupplier?.gstin ?? ''}
                  address={supplierAddress}
                  paymentTermsDays={
                    supplierProfile?.paymentTermsDays ?? selectedSupplier?.paymentTermsDays ?? null
                  }
                  onChange={() => {
                    const element = document.getElementById('checkout-supplier');
                    element?.focus();
                  }}
                />
              )}
            </NumberedSectionCard>

            <NumberedSectionCard
              step={2}
              title="Delivery Store & Warehouse Destination"
              mandatory
              statusLabel={effectiveStoreId ? 'Warehouse Confirmed' : null}
              description="Specify the receiving godown or store where the supplier will deliver this consignment."
            >
              <EntitySelect
                id="checkout-store"
                value={effectiveStoreId}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: `${warehouse.storeName} (${warehouse.storeCode})`,
                }))}
                onChange={(nextStoreId) => {
                  setValue('storeId', nextStoreId, { shouldValidate: true, shouldDirty: true });
                  clearErrors('storeId');
                }}
                placeholder={isWarehousesLoading ? 'Loading warehouses...' : 'Select warehouse'}
                disabled={isWarehousesLoading}
                error={errors.storeId?.message}
              />
              {effectiveStoreId && (
                <StoreSummaryCard
                  code={storeCode}
                  name={storeName}
                  location={storeLocation}
                  address={storeAddress}
                  managerName={storeDetails?.managerName ?? ''}
                  contactPhone={storeDetails?.contactNumber ?? ''}
                  onChange={() => {
                    const element = document.getElementById('checkout-store');
                    element?.focus();
                  }}
                />
              )}
            </NumberedSectionCard>

            <NumberedSectionCard
              step={3}
              title="Schedule & Order Details"
              rightText={
                <span>
                  Auto PO Number:{' '}
                  <strong className="text-primary">
                    {nextPoPreview?.poNumber ?? '—'}
                  </strong>
                </span>
              }
            >
              <div className="sp-checkout-grid-2">
                <Controller
                  control={control}
                  name="orderDate"
                  render={({ field }) => (
                    <DatePicker
                      id="checkout-order-date"
                      label="Order Date"
                      required
                      value={field.value}
                      onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
                      onBlur={field.onBlur}
                      error={errors.orderDate?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="expectedDeliveryDate"
                  render={({ field }) => (
                    <DatePicker
                      id="checkout-expected-delivery"
                      label="Expected Delivery Date *"
                      required
                      value={field.value}
                      minDate={formatDateToISO(watchedOrderDate)}
                      onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
                      onBlur={field.onBlur}
                      error={errors.expectedDeliveryDate?.message}
                    />
                  )}
                />
              </div>
              <input type="hidden" {...register('remarks')} />
            </NumberedSectionCard>

            <NumberedSectionCard
              step={4}
              title="Ordered Products & Tax Summary"
              rightText={`${cart.items.length} Products${taxPreview ? ` · ${taxPreview.supplyType === 'InterState' ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}` : ''}`}
            >
              {hasUnconfiguredTax && (
                <Alert tone="warning" variant="bordered">
                  One or more products do not have an active GST configuration for the selected
                  order date. Those lines will be recorded with 0% GST until configured by TSF Admin.
                </Alert>
              )}
              <CheckoutProductsTable lines={checkoutLines} />
              <TotalsCard
                subtotalAmount={effectiveSubtotal}
                totalGstAmount={effectiveGstTotal}
                grandTotalAmount={effectiveGrandTotal}
                amountInWords={effectiveWords}
                showAmountInWords
              />
              <div className="sp-checkout-actions">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                  onClick={() => navigate('/fpc/procurement/input-catalogue')}
                  disabled={isCreating}
                >
                  Back to Cart
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={isCreating}
                  loadingText="Placing Purchase Order..."
                  leftIcon={<Building2 className="h-3.5 w-3.5" />}
                >
                  Confirm &amp; Place Purchase Order
                </Button>
              </div>
            </NumberedSectionCard>
          </form>
        )}
      </div>
    </div>
  );
}

export default PurchaseOrderCheckoutPage;
