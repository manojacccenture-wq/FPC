import { Card, FormField, Input, Select, Textarea } from '../../../../shared/components';
import {
  BuyerLookupSelect,
  type BuyerLookupResultItem,
} from '../../../business-partners/components/lookup/BuyerLookupSelect';
import type { EntityLookupOption } from '../../../../shared/types/entityLookup.types';
import type { SalesOrderHeaderState } from '../../types/sales.types';

interface WarehouseOption {
  id: string;
  storeName: string;
  storeCode: string;
}

interface SalesOrderDetailsCardProps {
  header: SalesOrderHeaderState;
  selectedBuyerFallback?: EntityLookupOption<BuyerLookupResultItem> | null;
  warehouses: WarehouseOption[];
  minDate: string;
  maxDate: string;
  onChange: <K extends keyof SalesOrderHeaderState>(
    key: K,
    value: SalesOrderHeaderState[K]
  ) => void;
  onBuyerSelect: (buyerId: string, buyer: BuyerLookupResultItem | null) => void;
  onGodownSelect: (nextStoreId: string) => void;
}

export function SalesOrderDetailsCard({
  header,
  selectedBuyerFallback = null,
  warehouses,
  minDate,
  maxDate,
  onChange,
  onBuyerSelect,
  onGodownSelect,
}: SalesOrderDetailsCardProps) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-primary">Sales order details</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField label="Buyer" required>
          <BuyerLookupSelect
            variant="sales"
            value={header.buyerId}
            selectedOptionFallback={selectedBuyerFallback}
            onChange={onBuyerSelect}
            placeholder="Select registered buyer..."
          />
        </FormField>

        <FormField label="Dispatch godown" required>
          <Select
            value={header.dispatchStoreId}
            onChange={(e) => onGodownSelect(e.target.value)}
            options={[
              { value: '', label: 'Select warehouse godown...' },
              ...warehouses.map((w) => ({
                value: w.id,
                label: `${w.storeName} · ${w.storeCode}`,
              })),
            ]}
          />
        </FormField>

        <div className="md:col-span-2">
          <FormField
            label="Order date"
            required
            helperText={`Current Indian FY (${minDate} to ${maxDate})`}
          >
            <Input
              type="date"
              min={minDate}
              max={maxDate}
              value={header.orderDate}
              onChange={(e) => onChange('orderDate', e.target.value)}
            />
          </FormField>
        </div>
      </div>

      <div className="mt-4">
        <FormField label="Remarks / instructions" helperText="Optional, max 500 characters.">
          <Textarea
            rows={2}
            maxLength={500}
            value={header.remarks}
            placeholder="Add any dispatch or commercial instructions..."
            onChange={(e) => onChange('remarks', e.target.value)}
          />
        </FormField>
      </div>
    </Card>
  );
}
