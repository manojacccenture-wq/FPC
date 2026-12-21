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
  Textarea,
  TotalsCard,
} from '../../../../../shared/components';
import { formatDateToISO } from '../../../../../shared/utils/date';
import { useAppSelector } from '../../../../../app/store/hooks';
import {
  useGetEligibleWarehousesQuery,
} from '../../../../../features/procurement/api/procurementApi';
import {
  useGetSupplierByIdQuery,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { useGetStoreByIdQuery } from '../../../../../features/stores/api/storesApi';
import { CheckoutProductsTable } from '../../../../../features/supplier-procurement/components/checkout/CheckoutProductsTable';
import { SupplierLookupSelect } from '../../../../../features/business-partners/components/lookup/SupplierLookupSelect';
import type { EligibleSupplierDto } from '../../../../../features/supplier-procurement/types/supplierProcurement.types';
import {
  useCreatePurchaseOrderMutation,
  useGetEligibleSuppliersLookupQuery,
  useGetNextPoNumberQuery,
  usePreviewPurchaseOrderTaxQuery,
  useValidateCartQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import { useCart } from '../../../../../features/supplier-procurement/hooks/useCart';
import { usePurchaseOrderForm } from '../../../../../features/supplier-procurement/hooks/usePurchaseOrderForm';
import { amountToIndianWords } from '../../../../../features/supplier-procurement/utils/numberToIndianWords';
import {
  buildStablePayloadFingerprint,
  clearScopedIdempotencyKey,
  extractApiErrorMessage,
  getOrCreateScopedIdempotencyKey,
  getTodayIso,
} from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseOrderCheckoutPage() {
  const navigate = useNavigate();
  const cart = useCart();
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId ?? 'anon');
  const currentUserId = useAppSelector((state) => state.auth.currentUser?.userId ?? 'anon');
  const [submitError, setSubmitError] = useState<string | null>(null);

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
      skip: initialCartSnapshot.length === 0,
      refetchOnMountOrArgChange: true,
    }
  );

  const sortedCartProductIds = useMemo(
    () => Array.from(new Set(cart.items.map((item) => item.productId))).sort(),
    [cart.items]
  );

  const [selectedSupplierOverride, setSelectedSupplierOverride] =
    useState<EligibleSupplierDto | null>(null);

  const { data: eligibleSuppliersData, isLoading: isSuppliersLoading } =
    useGetEligibleSuppliersLookupQuery(
      { productIds: sortedCartProductIds, pageNumber: 1, pageSize: 20 },
      { skip: sortedCartProductIds.length === 0, refetchOnMountOrArgChange: true }
    );
  const eligibleSuppliers = useMemo(
    () => eligibleSuppliersData?.items ?? [],
    [eligibleSuppliersData]
  );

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
  const watchedExpectedDeliveryDate = watch('expectedDeliveryDate');
  const watchedRemarks = watch('remarks');

  const effectiveSupplierId = useMemo(() => {
    if (
      watchedSupplierId &&
      (selectedSupplierOverride?.supplierId === watchedSupplierId ||
        eligibleSuppliers.some((s) => s.supplierId === watchedSupplierId))
    ) {
      return watchedSupplierId;
    }
    const cartSupplierId = cart.items[0]?.supplierId;
    if (
      cartSupplierId &&
      eligibleSuppliers.some((s) => s.supplierId === cartSupplierId)
    ) {
      return cartSupplierId;
    }
    return eligibleSuppliers[0]?.supplierId ?? '';
  }, [cart.items, eligibleSuppliers, selectedSupplierOverride, watchedSupplierId]);

  const effectiveStoreId = watchedStoreId || warehouses[0]?.id || '';
  const orderDateIso = formatDateToISO(watchedOrderDate) || getTodayIso();

  const checkoutIdempotencyScope = `po:${activeFpcId}:${currentUserId}`;
  const checkoutFingerprint = useMemo(
    () =>
      buildStablePayloadFingerprint({
        supplierId: effectiveSupplierId,
        storeId: effectiveStoreId,
        orderDate: orderDateIso,
        expectedDeliveryDate: formatDateToISO(watchedExpectedDeliveryDate) || '',
        remarks: (watchedRemarks ?? '').trim(),
        lines: cart.items
          .map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unit: item.unit,
          }))
          .sort((a, b) => a.productId.localeCompare(b.productId)),
      }),
    [
      cart.items,
      effectiveStoreId,
      effectiveSupplierId,
      orderDateIso,
      watchedExpectedDeliveryDate,
      watchedRemarks,
    ]
  );

  const selectedSupplier =
    selectedSupplierOverride?.supplierId === effectiveSupplierId
      ? selectedSupplierOverride
      : eligibleSuppliers.find((supplier) => supplier.supplierId === effectiveSupplierId);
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

  const blockingIssues = taxPreview?.blockingIssues ?? [];
  const hasBlockingTaxIssue =
    blockingIssues.length > 0 || (taxPreview ? taxPreview.canCreate === false : false);
  const hasNoEligibleSupplier =
    !isSuppliersLoading && cart.items.length > 0 && eligibleSuppliers.length === 0;

  const [createPurchaseOrder, { isLoading: isCreating }] = useCreatePurchaseOrderMutation();

  const supplierName =
    supplierProfile?.partner.businessName ?? selectedSupplier?.supplierName ?? '';
  const supplierCode =
    supplierProfile?.supplierCode ?? selectedSupplier?.supplierCode ?? '';
  const supplierCategory = supplierProfile?.supplierCategory ?? null;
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
    : selectedSupplier?.state ?? '';
  const supplierPhone = supplierPartner?.maskedMobileNumber ?? '';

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

    const stableIdempotencyKey = getOrCreateScopedIdempotencyKey(
      checkoutIdempotencyScope,
      checkoutFingerprint
    );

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
        idempotencyKey: stableIdempotencyKey,
      }).unwrap();

      clearScopedIdempotencyKey(checkoutIdempotencyScope);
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
              {hasNoEligibleSupplier ? (
                <Alert tone="warning" variant="bordered">
                  No active supplier currently offers all products in your cart together. Update
                  supplier links in Manage Catalogue or split items into separate purchase orders.
                </Alert>
              ) : (
                <SupplierLookupSelect
                  variant="eligible"
                  productIds={sortedCartProductIds}
                  id="checkout-supplier"
                  value={effectiveSupplierId}
                  selectedOptionFallback={
                    selectedSupplier
                      ? {
                          value: selectedSupplier.supplierId,
                          label: `${selectedSupplier.supplierName} (${selectedSupplier.supplierCode})`,
                          description: [selectedSupplier.gstin, selectedSupplier.state]
                            .filter(Boolean)
                            .join(' · ') || undefined,
                          badge: selectedSupplier.preferredLineCount > 0 ? 'Preferred' : undefined,
                          raw: selectedSupplier,
                        }
                      : null
                  }
                  onChange={(nextSupplierId, nextSupplier) => {
                    setSelectedSupplierOverride(
                      nextSupplier && 'supplierId' in nextSupplier ? nextSupplier : null
                    );
                    setValue('supplierId', nextSupplierId, { shouldValidate: true, shouldDirty: true });
                    clearErrors('supplierId');
                  }}
                  placeholder={isSuppliersLoading ? 'Finding eligible suppliers...' : 'Select supplier'}
                  disabled={isSuppliersLoading}
                  error={errors.supplierId?.message}
                />
              )}
              {effectiveSupplierId && (
                <SupplierSummaryCard
                  code={supplierCode}
                  name={supplierName}
                  category={supplierCategory}
                  contactPerson={supplierPartner?.contactPerson ?? ''}
                  phone={supplierPhone}
                  gstin={supplierPartner?.gstin ?? selectedSupplier?.gstin ?? ''}
                  address={supplierAddress}
                  paymentTermsDays={supplierProfile?.paymentTermsDays ?? null}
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
              <Textarea
                id="checkout-remarks"
                label="Remarks / Instructions (Optional)"
                placeholder="Delivery bay instructions, weighment or quality expectations..."
                rows={2}
                maxLength={500}
                showCount
                value={watchedRemarks ?? ''}
                error={errors.remarks?.message}
                containerClassName="sp-checkout-remarks"
                {...register('remarks')}
              />
            </NumberedSectionCard>

            <NumberedSectionCard
              step={4}
              title="Ordered Products & Tax Summary"
              rightText={`${cart.items.length} Products${taxPreview ? ` · ${taxPreview.supplyType === 'InterState' ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}` : ''}`}
            >
              {blockingIssues.length > 0 ? (
                <Alert tone="danger" variant="bordered">
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Purchase order cannot be created until the following GST configuration or
                      place-of-supply issues are resolved:
                    </p>
                    <ul className="list-disc pl-4 text-xs">
                      {blockingIssues.map((issue) => (
                        <li key={`${issue.code}-${issue.inputProductId ?? issue.field}`}>
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Alert>
              ) : (
                hasUnconfiguredTax && (
                  <Alert tone="warning" variant="bordered">
                    One or more products do not have an active GST configuration for the selected
                    order date. Contact TSF Admin to configure GST rates before placing the order.
                  </Alert>
                )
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
                  disabled={hasNoEligibleSupplier || hasBlockingTaxIssue}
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
