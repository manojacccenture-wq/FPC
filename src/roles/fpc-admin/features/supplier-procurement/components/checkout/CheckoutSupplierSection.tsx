import {
  Alert,
  NumberedSectionCard,
  SupplierSummaryCard,
} from '../../../../../../shared/components';
import { SupplierLookupSelect } from '../../../../../../features/business-partners/components/lookup/SupplierLookupSelect';
import type { PurchaseOrderCheckoutState } from '../../hooks/usePurchaseOrderCheckout';

export interface CheckoutSupplierSectionProps {
  state: PurchaseOrderCheckoutState;
}

export function CheckoutSupplierSection({ state }: CheckoutSupplierSectionProps) {
  const { supplier, form, hasNoEligibleSupplier, sortedCartProductIds } = state;
  const {
    effectiveSupplierId,
    selectedSupplier,
    isSuppliersLoading,
    setSelectedSupplierOverride,
    supplierName,
    supplierCode,
    supplierCategory,
    supplierPartner,
    supplierAddress,
    supplierPhone,
    paymentTermsDays,
  } = supplier;
  const { setValue, clearErrors, errors } = form;

  return (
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
          paymentTermsDays={paymentTermsDays}
          onChange={() => {
            const element = document.getElementById('checkout-supplier');
            element?.focus();
          }}
        />
      )}
    </NumberedSectionCard>
  );
}
