import { StatCard, StatCardGrid } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { PurchaseOrderSummaryDto } from '../../types/supplierProcurement.types';

export interface PurchaseOrderSummaryCardsProps {
  summary?: PurchaseOrderSummaryDto;
}

export function PurchaseOrderSummaryCards({ summary }: PurchaseOrderSummaryCardsProps) {
  return (
    <StatCardGrid columns={5}>
      <StatCard
        label="TOTAL ORDERS"
        value={summary?.totalOrders ?? 0}
        hint="All recorded POs"
      />
      <StatCard
        label="PENDING DELIVERY"
        value={summary?.pendingDeliveryCount ?? 0}
        hint="Awaiting supplier dispatch"
        tone="warning"
      />
      <StatCard
        label="PARTIALLY RECEIVED"
        value={summary?.partiallyReceivedCount ?? 0}
        hint="Partial goods inwarded"
        tone="info"
      />
      <StatCard
        label="COMPLETED / RECEIVED"
        value={summary?.receivedCount ?? 0}
        hint="Fully received & stocked"
        tone="success"
      />
      <StatCard
        label="TOTAL VALUE"
        value={formatIndianCurrency(summary?.totalValue ?? 0, { stripZeroDecimals: true })}
        hint="Cumulative procurement"
      />
    </StatCardGrid>
  );
}
