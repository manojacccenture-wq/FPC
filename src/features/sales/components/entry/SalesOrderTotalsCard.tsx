import { Card, MoneyValue } from '../../../../shared/components';
import { formatIndianNumber } from '../../../../shared/utils/money';

interface SalesOrderTotalsCardProps {
  label?: string;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  totalQuantityKg?: number;
}

export function SalesOrderTotalsCard({
  label = 'Order total',
  subtotalAmount,
  totalGstAmount,
  grandTotalAmount,
  totalQuantityKg,
}: SalesOrderTotalsCardProps) {
  return (
    <Card className="bg-neutral-50 p-5">
      <p className="text-xs font-medium text-secondary">{label}</p>
      <p className="mt-1 text-3xl font-bold text-primary">
        <MoneyValue amount={grandTotalAmount} />
      </p>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-secondary">
        <span>
          Subtotal: <strong className="text-primary"><MoneyValue amount={subtotalAmount} /></strong>
        </span>
        {/* BQ-12: Always display GST/tax line, including ₹0.00 */}
        <span>
          Applicable GST: <strong className="text-primary"><MoneyValue amount={totalGstAmount} /></strong>
        </span>
        {typeof totalQuantityKg === 'number' && totalQuantityKg > 0 && (
          <span>
            Total weight:{' '}
            <strong className="text-primary">
              {formatIndianNumber(totalQuantityKg, 3)} kg
            </strong>
          </span>
        )}
      </div>
    </Card>
  );
}
