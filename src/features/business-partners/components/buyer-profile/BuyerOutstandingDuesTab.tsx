import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CircleDollarSign, TrendingUp } from 'lucide-react';
import {
  Alert,
  Button,
  MoneyValue,
  ProfileSectionCard,
  SegmentedChoice,
  StatCard,
  StatCardGrid,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type {
  BuyerOutstandingDuesDto,
  BuyerOutstandingInvoiceDto,
} from '../../types/businessPartner.types';
import { formatBuyerDate } from '../../utils/buyerFinance';

type AgingFilter = 'all' | 'dueToday' | 'overdue';

export interface BuyerOutstandingDuesTabProps {
  dues?: BuyerOutstandingDuesDto;
  creditLimit: number;
  isLoading: boolean;
  isError: boolean;
  readOnly: boolean;
  onApplyPayment: (invoice: BuyerOutstandingInvoiceDto) => void;
}

export function BuyerOutstandingDuesTab({
  dues,
  creditLimit,
  isLoading,
  isError,
  readOnly,
  onApplyPayment,
}: BuyerOutstandingDuesTabProps) {
  const [agingFilter, setAgingFilter] = useState<AgingFilter>('all');

  const items = dues?.items ?? [];
  const totalOutstanding = dues?.totalOutstanding ?? 0;
  const totalOverdue = dues?.totalOverdue ?? 0;
  const creditUsedPct = creditLimit > 0 ? Math.min(100, (totalOutstanding / creditLimit) * 100) : 0;

  const buckets = useMemo(() => {
    let dueToday = 0;
    let d1to30 = 0;
    let d31to60 = 0;
    let d61plus = 0;
    for (const inv of items) {
      if (inv.daysOverdue <= 0) dueToday += inv.outstandingAmount;
      else if (inv.daysOverdue <= 30) d1to30 += inv.outstandingAmount;
      else if (inv.daysOverdue <= 60) d31to60 += inv.outstandingAmount;
      else d61plus += inv.outstandingAmount;
    }
    return { dueToday, d1to30, d31to60, d61plus };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (agingFilter === 'dueToday') return items.filter((i) => i.daysOverdue === 0);
    if (agingFilter === 'overdue') return items.filter((i) => i.daysOverdue > 0);
    return items;
  }, [items, agingFilter]);

  const columns = useMemo<TableColumn<BuyerOutstandingInvoiceDto>[]>(
    () => [
      { id: 'order', header: 'Invoice number', tone: 'strong', cell: (i) => i.orderNumber },
      { id: 'date', header: 'Invoice date', tone: 'secondary', cell: (i) => formatBuyerDate(i.orderDate) },
      { id: 'due', header: 'Due date', tone: 'secondary', cell: (i) => formatBuyerDate(i.dueDate) },
      {
        id: 'overdue',
        header: 'Days overdue',
        align: 'right',
        cell: (i) =>
          i.daysOverdue > 0 ? (
            <span className="font-semibold text-amber-700">{i.daysOverdue} d</span>
          ) : (
            <span className="text-secondary">—</span>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: (i) => <StatusBadge status={i.duesStatus} />,
      },
      {
        id: 'open',
        header: 'Open amount',
        align: 'right',
        tone: 'strong',
        cell: (i) => <MoneyValue amount={i.outstandingAmount} />,
      },
      ...(readOnly
        ? []
        : [
            {
              id: 'action',
              header: 'Action',
              align: 'right' as const,
              cell: (i: BuyerOutstandingInvoiceDto) => (
                <Button type="button" variant="secondary" size="xs" onClick={() => onApplyPayment(i)}>
                  Apply payment
                </Button>
              ),
            },
          ]),
    ],
    [onApplyPayment, readOnly]
  );

  if (isError) {
    return <Alert tone="danger">Unable to load outstanding dues for this buyer.</Alert>;
  }

  return (
    <div className="profile-stack">
      <StatCardGrid columns={4}>
        <StatCard
          label="Total receivables"
          value={<MoneyValue amount={totalOutstanding} />}
          icon={<CircleDollarSign className="h-4 w-4" />}
          tone="brand"
        />
        <StatCard
          label="Due today / current"
          value={<MoneyValue amount={dues?.totalNotYetDue ?? 0} />}
          icon={<CalendarClock className="h-4 w-4" />}
        />
        <StatCard
          label="Overdue"
          value={<MoneyValue amount={totalOverdue} />}
          hint={`${dues?.overdueInvoicesCount ?? 0} overdue invoices`}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Credit utilisation"
          value={`${creditUsedPct.toFixed(1)}%`}
          hint={<>Limit: <MoneyValue amount={creditLimit} /></>}
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </StatCardGrid>

      <ProfileSectionCard
        title="Receivables aging"
        description="Open receivables grouped by days past due date."
      >
        <StatCardGrid columns={4}>
          <StatCard label="Current / due today" value={<MoneyValue amount={buckets.dueToday} />} />
          <StatCard label="1–30 days overdue" value={<MoneyValue amount={buckets.d1to30} />} tone={buckets.d1to30 > 0 ? 'warning' : 'default'} />
          <StatCard label="31–60 days overdue" value={<MoneyValue amount={buckets.d31to60} />} tone={buckets.d31to60 > 0 ? 'warning' : 'default'} />
          <StatCard label="61+ days overdue" value={<MoneyValue amount={buckets.d61plus} />} tone={buckets.d61plus > 0 ? 'danger' : 'default'} />
        </StatCardGrid>
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Open invoices"
        description="Select an invoice to record a targeted payment, or use Record payment for FIFO allocation."
        actions={
          <SegmentedChoice<AgingFilter>
            ariaLabel="Filter open invoices by aging"
            options={[
              { value: 'all', label: 'All' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'dueToday', label: 'Due today' },
            ]}
            value={agingFilter}
            onChange={setAgingFilter}
          />
        }
      >
        <Table
          ariaLabel="Open buyer invoices"
          data={filteredItems}
          columns={columns}
          getRowKey={(i) => i.salesOrderId}
          isLoading={isLoading}
          emptyState={<p className="text-sm text-secondary">No open invoices match this filter.</p>}
        />
        <p className="mt-3 text-xs text-secondary">
          Credit used: <strong className="text-primary"><MoneyValue amount={totalOutstanding} /></strong> of{' '}
          <strong className="text-primary"><MoneyValue amount={creditLimit} /></strong>.
        </p>
      </ProfileSectionCard>
    </div>
  );
}
