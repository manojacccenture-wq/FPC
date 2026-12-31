import {
  EntitySelect,
  NumberedSectionCard,
  StoreSummaryCard,
} from '../../../../../../shared/components';
import type { PurchaseOrderCheckoutState } from '../../hooks/usePurchaseOrderCheckout';

export interface CheckoutStoreSectionProps {
  state: PurchaseOrderCheckoutState;
}

export function CheckoutStoreSection({ state }: CheckoutStoreSectionProps) {
  const { store, form } = state;
  const {
    effectiveStoreId,
    warehouses,
    isWarehousesLoading,
    storeName,
    storeCode,
    storeLocation,
    storeAddress,
    managerName,
    contactNumber,
  } = store;
  const { setValue, clearErrors, errors } = form;

  return (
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
          managerName={managerName}
          contactPhone={contactNumber}
          onChange={() => {
            const element = document.getElementById('checkout-store');
            element?.focus();
          }}
        />
      )}
    </NumberedSectionCard>
  );
}
