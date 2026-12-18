import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  NumberedSectionCard,
  PageHeader,
  Textarea,
  TotalsCard,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { useGetEligibleFarmersQuery } from '../../../../../features/procurement/api/procurementApi';
import { useGetStoresQuery } from '../../../../../features/stores/api/storesApi';
import { useFarmerCart } from '../../../../../features/farmer-purchases/hooks/useFarmerCart';
import { useFarmerPurchaseReview } from '../../../../../features/farmer-purchases/hooks/useFarmerPurchaseReview';
import { useCreateFarmerPurchaseMutation } from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { IssueDetailsCard, type StoreOption } from '../../../../../features/farmer-purchases/components/review/IssueDetailsCard';
import { ReviewItemsTable } from '../../../../../features/farmer-purchases/components/review/ReviewItemsTable';
import { PaymentMethodCard } from '../../../../../features/farmer-purchases/components/review/PaymentMethodCard';
import { farmerPurchaseCreateSchema } from '../../../../../features/farmer-purchases/schemas/farmerPurchase.schema';
import {
  extractApiErrorMessage,
  formatUnitQuantity,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type {
  CreateFarmerPurchaseRequest,
  FarmerPurchaseLineRequest,
} from '../../../../../features/farmer-purchases/types/farmerPurchase.types';

export function FarmerPurchaseReviewPage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('farmer_sale:create');
  const cart = useFarmerCart();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createFarmerPurchase, { isLoading: isCreating }] = useCreateFarmerPurchaseMutation();

  const { data: eligibleFarmers = [] } = useGetEligibleFarmersQuery();
  const { data: storesPage } = useGetStoresQuery({
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'storeName',
    sortDirection: 'asc',
  });

  const storeOptions: StoreOption[] = useMemo(
    () =>
      (storesPage?.items ?? []).map((store) => ({
        id: store.id,
        label: `${store.storeCode} — ${store.storeName}`,
        code: store.storeCode,
        name: store.storeName,
        location: [store.district, store.state].filter(Boolean).join(', '),
        address: store.addressLine,
        managerName: store.managerName,
        contactPhone: store.contactNumber,
      })),
    [storesPage?.items]
  );

  const lines = useMemo<FarmerPurchaseLineRequest[]>(
    () =>
      cart.items.map((item) => ({
        inputProductId: item.productId,
        quantity: item.quantity,
        unit: item.unit,
      })),
    [cart.items]
  );

  const cartFingerprintPart = useMemo(
    () =>
      JSON.stringify(
        cart.items
          .map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unit: item.unit,
          }))
          .sort((a, b) => a.productId.localeCompare(b.productId))
      ),
    [cart.items]
  );

  const defaultStoreId = storeOptions[0]?.id ?? '';
  const review = useFarmerPurchaseReview(lines, cartFingerprintPart, defaultStoreId);
  const { form, updateForm, quote, effectiveStoreId } = review;

  const farmerOptions = useMemo(
    () =>
      eligibleFarmers.map((farmer) => ({
        id: farmer.id,
        label: `${farmer.fullName} (${farmer.memberCode})${farmer.village ? ` · ${farmer.village}` : ''}`,
      })),
    [eligibleFarmers]
  );

  const handleSubmit = async () => {
    if (!canCreate) return;
    setSubmitError(null);
    const payload: CreateFarmerPurchaseRequest = {
      farmerId: form.farmerId,
      storeId: effectiveStoreId,
      paymentMethod: form.paymentMethod,
      upiReference: form.paymentMethod === 'Upi' ? form.upiReference.trim() : null,
      remarks: form.remarks.trim() || null,
      lines,
      idempotencyKey: review.getIdempotencyKey(),
    };
    const parsed = farmerPurchaseCreateSchema.safeParse({
      farmerId: payload.farmerId,
      storeId: payload.storeId,
      paymentMethod: payload.paymentMethod,
      upiReference: payload.upiReference ?? '',
      remarks: payload.remarks ?? '',
      lines: payload.lines,
    });
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? 'Check the purchase details.');
      return;
    }
    if (form.paymentMethod === 'Upi' && !payload.upiReference) {
      setSubmitError('UPI reference is required for UPI payments.');
      return;
    }
    try {
      const created = await createFarmerPurchase(payload).unwrap();
      review.clearIdempotencyKey();
      cart.clear();
      navigate(`/fpc/procurement/farmer-orders/${created.id}/confirmation?created=1`);
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, 'Farmer purchase could not be issued. Please review the entries and try again.')
      );
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="AGRI BUSINESS · FARMER ORDERS"
          title="Review Farmer Issue"
          description="Review the selected farmer products, store stock, payment method and totals before issuing."
        />
        <Alert tone="info" variant="bordered">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Your farmer order cart is empty. Add products from the farmer catalogue first.</span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate('/fpc/procurement/farmer-orders')}
            >
              Back to Farmer Products
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Review Farmer Issue"
        description="Confirm the farmer, issuing store, FEFO batch allocation, payment method and GST-inclusive totals."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/fpc/procurement/farmer-orders')}
          >
            Back to Catalogue
          </Button>
        }
      />

      {submitError && (
        <Alert tone="danger" variant="bordered">
          {submitError}
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <IssueDetailsCard
            farmerId={form.farmerId}
            storeId={effectiveStoreId}
            farmers={farmerOptions}
            stores={storeOptions}
            onFarmerChange={(farmerId) => updateForm({ farmerId })}
            onStoreChange={(storeId) => updateForm({ storeId })}
          />

          <NumberedSectionCard
            step={2}
            title="Products & FEFO batch allocation"
            description="Quantities are whole numbers in the farmer UI. Store batches are allocated earliest-expiry-first."
          >
            {quote ? (
              <div className="space-y-3">
                <ReviewItemsTable lines={quote.lines} />
                {quote.hasUnconfiguredTaxWarning && (
                  <Alert tone="warning" variant="bordered">
                    One or more products do not have active GST configuration. GST will be recorded as 0%
                    on those lines.
                  </Alert>
                )}
              </div>
            ) : (
              <p className="text-sm text-secondary">
                Select an eligible farmer and issuing store to preview the FEFO allocation and exact GST
                inclusive totals.
              </p>
            )}
          </NumberedSectionCard>

          <NumberedSectionCard step={3} title="Remarks">
            <Textarea
              maxLength={500}
              rows={2}
              value={form.remarks}
              onChange={(event) => updateForm({ remarks: event.target.value })}
              placeholder="Optional remarks printed on the receipt"
              aria-label="Farmer purchase remarks"
            />
          </NumberedSectionCard>

          <PaymentMethodCard
            paymentMethod={form.paymentMethod}
            upiReference={form.upiReference}
            onMethodChange={(paymentMethod) =>
              updateForm({ paymentMethod, upiReference: paymentMethod === 'Upi' ? form.upiReference : '' })
            }
            onUpiReferenceChange={(upiReference) => updateForm({ upiReference })}
            quote={quote}
            disabled={isCreating}
          />
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          {review.isQuoteError && (
            <Alert tone="danger" variant="bordered">
              {extractApiErrorMessage(review.quoteError, 'Purchase quote could not be calculated.')}
            </Alert>
          )}

          {quote && quote.blockingIssues.length > 0 && (
            <Alert tone="danger" variant="bordered">
              <p className="font-semibold">Resolve these issues before issuing:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {quote.blockingIssues.map((issue, index) => (
                  <li key={`${issue.code}-${issue.inputProductId ?? index}`}>{issue.message}</li>
                ))}
              </ul>
            </Alert>
          )}

          {quote ? (
            <TotalsCard
              subtotalAmount={quote.subtotalAmount}
              totalGstAmount={quote.gstAmount}
              grandTotalAmount={quote.grandTotalAmount}
              amountInWords={quote.grandTotalInWords}
              showAmountInWords
              subtotalLabel="Taxable Subtotal:"
              gstLabel="Included GST:"
              grandTotalLabel="Grand Total (incl. GST):"
            />
          ) : (
            <NumberedSectionCard step={5} title="Totals">
              <p className="text-xs text-secondary">
                Totals appear after selecting a farmer and store.
              </p>
            </NumberedSectionCard>
          )}

          {quote && (
            <p className="text-xs text-secondary">
              {quote.lines.reduce((sum, line) => sum + line.requestedQuantity, 0)} total units across{' '}
              {quote.lines.length} product line{quote.lines.length === 1 ? '' : 's'}
              {quote.lines[0]
                ? ` · Example unit: ${formatUnitQuantity(quote.lines[0].requestedQuantity, quote.lines[0].unit)}`
                : ''}
            </p>
          )}

          <Button
            type="button"
            variant="primary"
            size="md"
            className="w-full"
            onClick={() => void handleSubmit()}
            disabled={!canCreate || !review.canSubmit || isCreating || review.isQuoteFetching}
            isLoading={isCreating}
          >
            {review.isQuoteFetching ? 'Calculating quote...' : 'Issue Products & Record Payment'}
          </Button>

          {!review.canSubmit && !review.isQuoteFetching && quote && (
            <p className="text-xs text-secondary">
              Complete farmer selection, resolve stock or wallet issues and provide an UPI reference when
              required.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default FarmerPurchaseReviewPage;
