import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  ConfirmationModal,
  PageHeader,
} from '../../../shared/components';
import { getCurrentFinancialYearStart } from '../../../shared/utils/financialYear';
import { formatIndianCurrency } from '../../../shared/utils/money';
import { toNormalizedKg } from '../../../shared/utils/units';
import { useGetEligibleWarehousesQuery } from '../../procurement/api/procurementApi';
import { useGetBuyerByIdQuery } from '../../business-partners/api/businessPartnersApi';
import {
  useGetSalesOrderByIdQuery,
  useGetSalesProductOptionsQuery,
  useSaveSalesOrderDraftMutation,
} from '../api/salesApi';
import type { BuyerLookupResultItem } from '../../business-partners/components/lookup/BuyerLookupSelect';
import type { EntityLookupOption } from '../../../shared/types/entityLookup.types';
import type { SalesBuyerOptionDto } from '../types/sales.types';
import { salesLineComposerSchema, salesOrderHeaderSchema } from '../schemas/salesOrder.schema';
import type {
  LineComposerState,
  SalesFeedbackState,
  SalesOrderHeaderState,
  SalesOrderLineDraft,
} from '../types/sales.types';
import { computeSalesOrderTotals } from '../utils/salesTotals';
import { SalesOrderDetailsCard } from '../components/entry/SalesOrderDetailsCard';
import { SalesOrderItemsCard } from '../components/entry/SalesOrderItemsCard';
import { SalesOrderTotalsCard } from '../components/entry/SalesOrderTotalsCard';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function EnterProduceSalePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editOrderId = searchParams.get('orderId');
  const preselectedBuyerId = searchParams.get('buyerId') ?? '';

  const { data: existingDraft } = useGetSalesOrderByIdQuery(editOrderId ?? '', {
    skip: !editOrderId,
  });

  const [header, setHeader] = useState<SalesOrderHeaderState>(() => ({
    buyerId: existingDraft?.buyerId ?? preselectedBuyerId,
    dispatchStoreId: existingDraft?.dispatchStoreId ?? '',
    orderDate: existingDraft?.orderDate ?? getTodayIso(),
    remarks: existingDraft?.remarks ?? '',
  }));

  const [lines, setLines] = useState<SalesOrderLineDraft[]>(() =>
    (existingDraft?.lines ?? []).map((l) => ({
      clientId: l.id,
      skuId: l.salesProductSkuId,
      commodityId: l.commodityId,
      commodityName: l.productNameSnapshot,
      sku: l.skuSnapshot,
      gradeLabel: l.gradeLabelSnapshot,
      baseUnit: l.baseRateUnitSnapshot,
      baseSellingRate: l.baseSellingRateSnapshot,
      enteredQuantity: l.enteredQuantity,
      enteredUnit: l.enteredUnit,
      gstRatePercent: l.gstRatePercent,
      gstRateConfigured: true,
      availableQuantityKg: l.baseQuantityKg,
    }))
  );

  const [composer, setComposer] = useState<LineComposerState>({
    skuId: '',
    quantity: '',
    unit: 'Kg',
    editingClientId: null,
  });
  const [composerError, setComposerError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SalesFeedbackState | null>(null);
  const [pendingStoreId, setPendingStoreId] = useState<string | null>(null);

  const [selectedBuyerState, setSelectedBuyerState] = useState<SalesBuyerOptionDto | null>(null);
  const { data: hydratedBuyerProfile } = useGetBuyerByIdQuery(header.buyerId, {
    skip: !header.buyerId || selectedBuyerState?.buyerId === header.buyerId,
  });
  const { data: warehouses = [] } = useGetEligibleWarehousesQuery();
  const {
    data: products = [],
    isLoading: isProductsLoading,
    isFetching: isProductsFetching,
    isError: isProductsError,
    error: productsErrorObj,
    refetch: refetchProducts,
  } = useGetSalesProductOptionsQuery(
    { storeId: header.dispatchStoreId },
    { skip: !header.dispatchStoreId }
  );

  const [saveDraft, { isLoading: isSaving }] = useSaveSalesOrderDraftMutation();

  // Hydrate existing draft header/lines once when editing via ?orderId=...
  const hydratedDraftIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editOrderId || !existingDraft || hydratedDraftIdRef.current === existingDraft.id) return;
    hydratedDraftIdRef.current = existingDraft.id;
    setHeader({
      buyerId: existingDraft.buyerId,
      dispatchStoreId: existingDraft.dispatchStoreId,
      orderDate: existingDraft.orderDate,
      remarks: existingDraft.remarks ?? '',
    });
    setLines(
      existingDraft.lines.map((l) => ({
        clientId: l.id,
        skuId: l.salesProductSkuId,
        commodityId: l.commodityId,
        commodityName: l.productNameSnapshot,
        sku: l.skuSnapshot,
        gradeLabel: l.gradeLabelSnapshot,
        baseUnit: l.baseRateUnitSnapshot,
        baseSellingRate: l.baseSellingRateSnapshot,
        enteredQuantity: l.enteredQuantity,
        enteredUnit: l.enteredUnit,
        gstRatePercent: l.gstRatePercent,
        gstRateConfigured: true,
        availableQuantityKg: l.baseQuantityKg,
      }))
    );
  }, [editOrderId, existingDraft]);

  const fyStart = getCurrentFinancialYearStart();
  const minDate = `${fyStart}-04-01`;
  const maxDate = getTodayIso();

  const selectedBuyer = useMemo<SalesBuyerOptionDto | null>(() => {
    if (!header.buyerId) return null;
    if (selectedBuyerState?.buyerId === header.buyerId) return selectedBuyerState;
    if (hydratedBuyerProfile && hydratedBuyerProfile.id === header.buyerId) {
      return {
        buyerId: hydratedBuyerProfile.id,
        buyerCode: hydratedBuyerProfile.buyerCode,
        businessName: hydratedBuyerProfile.partner.businessName,
        label: `${hydratedBuyerProfile.buyerCode} — ${hydratedBuyerProfile.partner.businessName}`,
        creditLimit: hydratedBuyerProfile.creditLimit,
        paymentTermsDays: hydratedBuyerProfile.paymentTermsDays,
        status: hydratedBuyerProfile.status,
      };
    }
    return null;
  }, [header.buyerId, hydratedBuyerProfile, selectedBuyerState]);

  const selectedBuyerFallback = useMemo<EntityLookupOption<BuyerLookupResultItem> | null>(() => {
    if (!selectedBuyer) return null;
    return {
      value: selectedBuyer.buyerId,
      label: selectedBuyer.label,
      description: `Terms: ${selectedBuyer.paymentTermsDays} days`,
      badge: selectedBuyer.status,
      raw: selectedBuyer,
    };
  }, [selectedBuyer]);

  const totals = useMemo(() => computeSalesOrderTotals(lines), [lines]);

  const creditExceeded =
    Boolean(selectedBuyer) && totals.grandTotalAmount > (selectedBuyer?.creditLimit ?? 0);
  const creditExcess = creditExceeded
    ? totals.grandTotalAmount - (selectedBuyer?.creditLimit ?? 0)
    : 0;

  const productsErrorMessage = isProductsError
    ? ((productsErrorObj as { data?: { message?: string } })?.data?.message ??
      'Failed to load produce products for the selected godown.')
    : null;

  const updateHeader = <K extends keyof SalesOrderHeaderState>(
    key: K,
    value: SalesOrderHeaderState[K]
  ) => {
    setHeader((prev) => ({ ...prev, [key]: value }));
  };

  const updateComposer = <K extends keyof LineComposerState>(
    key: K,
    value: LineComposerState[K]
  ) => {
    setComposer((prev) => ({ ...prev, [key]: value }));
  };

  const handleGodownSelect = (nextStoreId: string) => {
    if (nextStoreId === header.dispatchStoreId) return;
    if (lines.length > 0) {
      setPendingStoreId(nextStoreId);
      return;
    }
    updateHeader('dispatchStoreId', nextStoreId);
    setComposer({ skuId: '', quantity: '', unit: 'Kg', editingClientId: null });
    setComposerError(null);
  };

  const confirmGodownChange = () => {
    if (pendingStoreId !== null) {
      updateHeader('dispatchStoreId', pendingStoreId);
      setLines([]);
      setComposer({ skuId: '', quantity: '', unit: 'Kg', editingClientId: null });
      setComposerError(null);
    }
    setPendingStoreId(null);
  };

  const handleAddOrUpdateLine = () => {
    setComposerError(null);
    const parsed = salesLineComposerSchema.safeParse({
      skuId: composer.skuId,
      quantity: Number(composer.quantity),
      unit: composer.unit,
    });
    if (!parsed.success) {
      setComposerError(parsed.error.issues[0]?.message ?? 'Invalid line item.');
      return;
    }

    const product = products.find((p) => p.skuId === parsed.data.skuId);
    if (!product) {
      setComposerError('Selected product SKU was not found.');
      return;
    }

    const duplicate = lines.some(
      (l) => l.skuId === product.skuId && l.clientId !== composer.editingClientId
    );
    if (duplicate) {
      setComposerError('This product & grade is already added. Use Edit on the existing line.');
      return;
    }

    const requestedKg = toNormalizedKg(parsed.data.quantity, parsed.data.unit);
    if (requestedKg > product.availableQuantityKg) {
      setComposerError(
        `Insufficient stock. Available: ${product.availableQuantityKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg.`
      );
      return;
    }

    const draftLine: SalesOrderLineDraft = {
      clientId: composer.editingClientId ?? crypto.randomUUID(),
      skuId: product.skuId,
      commodityId: product.commodityId,
      commodityName: product.commodityName,
      sku: product.sku,
      gradeLabel: product.gradeLabel,
      baseUnit: product.baseUnit,
      baseSellingRate: product.baseSellingRate,
      enteredQuantity: parsed.data.quantity,
      enteredUnit: parsed.data.unit,
      gstRatePercent: product.gstRatePercent,
      gstRateConfigured: product.gstRateConfigured,
      availableQuantityKg: product.availableQuantityKg,
    };

    setLines((prev) =>
      composer.editingClientId
        ? prev.map((l) => (l.clientId === composer.editingClientId ? draftLine : l))
        : [...prev, draftLine]
    );
    setComposer({ skuId: '', quantity: '', unit: 'Kg', editingClientId: null });
  };

  const handleReviewOrder = async () => {
    setFeedback(null);
    const parsedHeader = salesOrderHeaderSchema.safeParse(header);
    if (!parsedHeader.success) {
      setFeedback({
        tone: 'danger',
        message: parsedHeader.error.issues[0]?.message ?? 'Please complete all required fields.',
      });
      return;
    }
    if (header.orderDate < minDate || header.orderDate > maxDate) {
      setFeedback({
        tone: 'danger',
        message: `Order date must be between ${minDate} and ${maxDate} (current Indian FY).`,
      });
      return;
    }
    if (lines.length === 0) {
      setFeedback({
        tone: 'danger',
        message: 'Add at least one produce line item before reviewing.',
      });
      return;
    }

    try {
      const saved = await saveDraft({
        orderId: editOrderId ?? null,
        buyerId: header.buyerId,
        dispatchStoreId: header.dispatchStoreId,
        orderDate: header.orderDate,
        remarks: header.remarks.trim() || null,
        lines: lines.map((l) => ({
          salesProductSkuId: l.skuId,
          enteredQuantity: l.enteredQuantity,
          enteredUnit: l.enteredUnit,
        })),
      }).unwrap();

      navigate(`/fpc/sales/orders/${saved.id}/review`);
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message:
          (err as { data?: { message?: string } })?.data?.message ??
          'Unable to save draft sales order.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agri Business"
        title="Enter produce sale"
        description="Build a multi-product order using available Produce Inventory."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Back
            </Button>
            <Button variant="primary" data-tour="sales-review-btn" onClick={handleReviewOrder} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Review order'}
            </Button>
          </>
        }
      />

      {feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}

      {creditExceeded && selectedBuyer && (
        <Alert tone="warning">
          <strong>Credit limit warning:</strong> This order total (
          {formatIndianCurrency(totals.grandTotalAmount)}) exceeds buyer credit limit (
          {formatIndianCurrency(selectedBuyer.creditLimit)}) by{' '}
          <strong>{formatIndianCurrency(creditExcess)}</strong>. Prior outstanding receivables are
          not yet tracked in this version. Submission is still allowed.
        </Alert>
      )}

      <div data-tour="sales-details-card">
        <SalesOrderDetailsCard
          header={header}
          selectedBuyerFallback={selectedBuyerFallback}
          warehouses={warehouses}
          minDate={minDate}
          maxDate={maxDate}
          onChange={updateHeader}
          onBuyerSelect={(nextBuyerId, buyer) => {
            updateHeader('buyerId', nextBuyerId);
            setSelectedBuyerState(buyer && 'buyerId' in buyer ? buyer : null);
          }}
          onGodownSelect={handleGodownSelect}
        />
      </div>

      <div data-tour="sales-items-card">
        <SalesOrderItemsCard
        storeSelected={Boolean(header.dispatchStoreId)}
        products={products}
        isLoadingProducts={isProductsLoading || isProductsFetching}
        productsError={productsErrorMessage}
        onRetryProducts={() => {
          void refetchProducts();
        }}
        lines={lines}
        composer={composer}
        composerError={composerError}
        onUpdateComposer={updateComposer}
        onAddOrUpdateLine={handleAddOrUpdateLine}
        onCancelEdit={() =>
          setComposer({ skuId: '', quantity: '', unit: 'Kg', editingClientId: null })
        }
        onEditLine={(line) => {
          setComposerError(null);
          setComposer({
            skuId: line.skuId,
            quantity: String(line.enteredQuantity),
            unit: line.enteredUnit,
            editingClientId: line.clientId,
          });
        }}
        onRemoveLine={(clientId) => setLines((prev) => prev.filter((l) => l.clientId !== clientId))}
      />
      </div>

      <div data-tour="sales-totals-card">
        <SalesOrderTotalsCard
          subtotalAmount={totals.subtotalAmount}
          totalGstAmount={totals.totalGstAmount}
          grandTotalAmount={totals.grandTotalAmount}
          totalQuantityKg={totals.totalQuantityKg}
        />
      </div>

      <ConfirmationModal
        isOpen={pendingStoreId !== null}
        title="Change dispatch godown?"
        description="Changing the dispatch godown will clear all added produce lines because stock availability is godown-specific."
        confirmLabel="Change godown & clear lines"
        cancelLabel="Keep current godown"
        onConfirm={confirmGodownChange}
        onClose={() => setPendingStoreId(null)}
      />
    </div>
  );
}

export default EnterProduceSalePage;
