import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDateToISO } from '../../../../../shared/utils/date';
import { useAppSelector } from '../../../../../app/store/hooks';
import { useGetEligibleWarehousesQuery } from '../../../../../features/procurement/api/procurementApi';
import { useGetSupplierByIdQuery } from '../../../../../features/business-partners/api/businessPartnersApi';
import { useGetStoreByIdQuery } from '../../../../../features/stores/api/storesApi';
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

export function usePurchaseOrderCheckout() {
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

  return {
    cart,
    submitError,
    isCreating,
    hasNoEligibleSupplier,
    sortedCartProductIds,
    onSubmit,
    form: { control, register, watch, setValue, setError, clearErrors, errors },
    supplier: {
      effectiveSupplierId,
      selectedSupplier,
      eligibleSuppliers,
      isSuppliersLoading,
      setSelectedSupplierOverride,
      supplierName,
      supplierCode,
      supplierCategory,
      supplierPartner,
      supplierAddress,
      supplierPhone,
      paymentTermsDays: supplierProfile?.paymentTermsDays ?? null,
    },
    store: {
      effectiveStoreId,
      warehouses,
      isWarehousesLoading,
      storeName,
      storeCode,
      storeLocation,
      storeAddress,
      managerName: storeDetails?.managerName ?? '',
      contactNumber: storeDetails?.contactNumber ?? '',
    },
    schedule: {
      nextPoNumber: nextPoPreview?.poNumber ?? null,
      watchedOrderDate,
      watchedRemarks,
    },
    summary: {
      checkoutLines,
      subtotalAmount: effectiveSubtotal,
      totalGstAmount: effectiveGstTotal,
      grandTotalAmount: effectiveGrandTotal,
      amountInWords: effectiveWords,
      hasUnconfiguredTax,
      blockingIssues,
      hasBlockingTaxIssue,
      supplyType: taxPreview?.supplyType ?? null,
    },
  };
}

export type PurchaseOrderCheckoutState = ReturnType<typeof usePurchaseOrderCheckout>;
