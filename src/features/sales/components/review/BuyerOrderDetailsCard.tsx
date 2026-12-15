import { Card } from '../../../../shared/components';
import { formatDateToDMY } from '../../../../shared/utils/date';
import type { SalesOrderDetailDto } from '../../types/sales.types';

interface BuyerOrderDetailsCardProps {
  order: SalesOrderDetailDto;
}

export function BuyerOrderDetailsCard({ order }: BuyerOrderDetailsCardProps) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-primary">Buyer order details</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-secondary">Bill to</p>
          <p className="text-sm font-medium text-primary">
            {order.buyerNameSnapshot} · {order.buyerCodeSnapshot}
          </p>
        </div>
        <div>
          <p className="text-xs text-secondary">Dispatch location</p>
          <p className="text-sm font-medium text-primary">{order.dispatchStoreNameSnapshot}</p>
        </div>
        <div>
          <p className="text-xs text-secondary">Order date</p>
          <p className="text-sm font-medium text-primary">{formatDateToDMY(order.orderDate)}</p>
        </div>
        <div>
          <p className="text-xs text-secondary">Payment terms</p>
          <p className="text-sm font-medium text-primary">{order.paymentTermsDays} days</p>
        </div>
        <div>
          <p className="text-xs text-secondary">Due date</p>
          <p className="text-sm font-medium text-primary">{formatDateToDMY(order.dueDate)}</p>
        </div>
      </div>

      {order.remarks && (
        <div className="mt-4 border-t border-default pt-3">
          <p className="text-xs text-secondary">Remarks / instructions</p>
          <p className="mt-0.5 text-sm text-primary">{order.remarks}</p>
        </div>
      )}
    </Card>
  );
}
