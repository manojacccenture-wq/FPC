import { NumberedSectionCard, Select, StoreSummaryCard } from '../../../../shared/components';
import {
  FarmerLookupSelect,
  type FarmerLookupResultItem,
} from '../../../farmers/components/lookup/FarmerLookupSelect';
import type { EntityLookupOption } from '../../../../shared/types/entityLookup.types';

export interface FarmerOption {
  id: string;
  label: string;
}

export interface StoreOption {
  id: string;
  label: string;
  code?: string;
  name?: string;
  location?: string | null;
  address?: string | null;
  managerName?: string | null;
  contactPhone?: string | null;
}

export interface IssueDetailsCardProps {
  farmerId: string;
  storeId: string;
  stores: ReadonlyArray<StoreOption>;
  onFarmerChange: (value: string, farmer: FarmerLookupResultItem | null) => void;
  onStoreChange: (value: string) => void;
  selectedFarmerFallback?: EntityLookupOption<FarmerLookupResultItem> | null;
  isLoadingOptions?: boolean;
}

export function IssueDetailsCard({
  farmerId,
  storeId,
  stores,
  onFarmerChange,
  onStoreChange,
  selectedFarmerFallback = null,
  isLoadingOptions = false,
}: IssueDetailsCardProps) {
  const selectedStore = stores.find((store) => store.id === storeId);
  return (
    <NumberedSectionCard step={1} title="Issue details">
      <div className="grid gap-4 md:grid-cols-2">
        <FarmerLookupSelect
          variant="eligible"
          label="Farmer"
          required
          size="sm"
          value={farmerId}
          disabled={isLoadingOptions}
          onChange={onFarmerChange}
          selectedOptionFallback={selectedFarmerFallback}
          placeholder="Select approved farmer"
        />
        <Select
          label="Issuing store"
          required
          size="sm"
          value={storeId}
          disabled={isLoadingOptions}
          onChange={(event) => onStoreChange(String(event.target.value))}
          options={[
            { value: '', label: isLoadingOptions ? 'Loading stores...' : 'Select issuing store' },
            ...stores.map((store) => ({ value: store.id, label: store.label })),
          ]}
        />
      </div>
      {selectedStore && (
        <div className="mt-4">
          <StoreSummaryCard
            code={selectedStore.code ?? ''}
            name={selectedStore.name ?? selectedStore.label}
            location={selectedStore.location}
            address={selectedStore.address}
            managerName={selectedStore.managerName}
            contactPhone={selectedStore.contactPhone}
          />
        </div>
      )}
    </NumberedSectionCard>
  );
}
