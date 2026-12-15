import { Card, FormField, Input, Select, Textarea } from '../../../../shared/components';
import type { SalesBuyerOptionDto, SalesOrderHeaderState } from '../../types/sales.types';

interface WarehouseOption {
  id: string;
  storeName: string;
  storeCode: string;
}

interface SalesOrderDetailsCardProps {
  header: SalesOrderHeaderState;
  buyers: SalesBuyerOptionDto[];
  warehouses: WarehouseOption[];
  minDate: string;
  maxDate: string;
  onChange: <K extends keyof SalesOrderHeaderState>(
    key: K,
    value: SalesOrderHeaderState[K]
  ) => void;
  onGodownSelect: (nextStoreId: string) => void;
}

export function SalesOrderDetailsCard({
  header,
  buyers,
  warehouses,
  minDate,
  maxDate,
  onChange,
  onGodownSelect,
}: SalesOrderDetailsCardProps) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-primary">Sales order details</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField label="Buyer" required>
          <Select
            value={header.buyerId}
            onChange={(e) => onChange('buyerId', e.target.value)}
            options={[
              { value: '', label: 'Select registered buyer...' },
              ...buyers.map((b) => ({
                value: b.buyerId,
                label: b.label,
              })),
            ]}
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
