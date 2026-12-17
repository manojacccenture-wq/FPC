import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  Package,
  ShieldAlert,
} from 'lucide-react';
import {
  Alert,
  Button,
  MoneyValue,
  ProfileDetailsGrid,
  ProfileSectionCard,
} from '../../../../shared/components';
import { formatSupplierCategoryLabel } from '../../constants/partnerOptions';
import type {
  SupplierOverviewDto,
  SupplierProfileDto,
} from '../../types/businessPartner.types';
import { formatDateToDMY } from '../../../../shared/utils/date';

export interface SupplierOverviewTabProps {
  supplier: SupplierProfileDto;
  overview?: SupplierOverviewDto;
  readOnly: boolean;
  onRevealBankAccount: () => void;
  onRevealMobile: () => void;
  onViewTransactions: () => void;
  onViewPurchase: (purchaseOrderId: string) => void;
  onViewBankingDetails: () => void;
  onViewStockReceived: () => void;
}

function formatPurchaseStatusLabel(status?: string): string {
  switch (status) {
    case 'PendingDelivery':
      return 'Pending Delivery';
    case 'PartiallyReceived':
      return 'Partially Received';
    case 'Received':
      return 'Received';
    case 'Cancelled':
      return 'Cancelled';
    default:
      return status || '—';
  }
}

export function SupplierOverviewTab({
  supplier,
  overview,
  readOnly,
  onRevealBankAccount,
  onRevealMobile,
  onViewTransactions,
  onViewPurchase,
  onViewBankingDetails,
  onViewStockReceived,
}: SupplierOverviewTabProps) {
  const { partner } = supplier;
  const categoryLabel = formatSupplierCategoryLabel(supplier.supplierCategory);
  const openPayable = overview?.openPayable ?? 0;
  const totalPurchases = overview?.totalPurchases ?? 0;
  const paymentTermsDays = overview?.paymentTermsDays ?? supplier.paymentTermsDays;
  const latestPurchase = overview?.latestPurchase ?? null;
  const bankLastFour =
    overview?.primaryBankAccountLastFour ??
    partner.bankAccounts?.find((b) => b.isPrimary)?.accountNumberLastFour ??
    partner.bankAccounts?.[0]?.accountNumberLastFour ??
    null;
  const hasPrimaryBank = Boolean(bankLastFour);
  const locationLabel = partner.district || partner.state || '—';
  const fullAddress = [partner.address, partner.district, partner.state]
    .filter(Boolean)
    .join(', ');
  const connectedProducts = overview?.connectedProducts ?? [];
  const lastPurchaseDateText = overview?.lastPurchaseDate
    ? formatDateToDMY(overview.lastPurchaseDate)
    : '—';

  const detailsItems = [
    {
      label: 'GSTIN',
      value: partner.gstin || '—',
    },
    {
      label: 'Contact person',
      value: partner.contactPerson || '—',
    },
    {
      label: 'Mobile',
      value: overview?.hasContactValidationWarning ? (
        <span className="text-secondary">Not provided · requires 10 digits</span>
      ) : (
        <span className="inline-flex items-center gap-2">
          <span>{partner.maskedMobileNumber || '—'}</span>
          {!readOnly && partner.maskedMobileNumber && (
            <Button type="button" variant="ghost" size="xs" onClick={onRevealMobile}>
              Reveal
            </Button>
          )}
        </span>
      ),
    },
    {
      label: 'Landline',
      value: partner.landlineNumber || '—',
    },
    {
      label: 'Location',
      value: locationLabel,
    },
    {
      label: 'Status',
      value: supplier.status,
    },
    {
      label: 'Address',
      value: fullAddress || '—',
    },
    {
      label: 'Category',
      value: categoryLabel,
    },
    {
      label: 'Bank account',
      value: hasPrimaryBank ? (
        <span className="inline-flex items-center gap-2">
          <span>•••• {bankLastFour}</span>
          {!readOnly && (
            <Button type="button" variant="ghost" size="xs" onClick={onRevealBankAccount}>
              Reveal
            </Button>
          )}
        </span>
      ) : (
        'Not added'
      ),
    },
  ];

  const summaryItems = [
    {
      label: 'Total purchases',
      value: <MoneyValue amount={totalPurchases} />,
    },
    {
      label: 'Payment terms',
      value: `${paymentTermsDays} days`,
    },
    {
      label: 'Open payable',
      value: <MoneyValue amount={openPayable} />,
    },
    {
      label: 'Last purchase',
      value: lastPurchaseDateText,
    },
    {
      label: 'Purchase reference',
      value: latestPurchase?.poNumber ?? '—',
    },
    {
      label: 'Items received',
      value: String(overview?.totalItemsReceived ?? 0),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 space-y-4">
          <ProfileSectionCard
            icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
            title="Business & contact details"
            description="Supplier information · sensitive values masked"
          >
            <ProfileDetailsGrid items={detailsItems} columns={2} />
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            title="Latest purchase"
            description={
              latestPurchase
                ? `${latestPurchase.poNumber} · ${formatDateToDMY(latestPurchase.orderDate)}`
                : 'No purchase orders recorded yet'
            }
          >
            {latestPurchase ? (
              <div className="space-y-3 text-sm">
                <p className="text-secondary">
                  {latestPurchase.itemCount}{' '}
                  {latestPurchase.itemCount === 1 ? 'item' : 'items'} ·{' '}
                  <MoneyValue amount={latestPurchase.grandTotalAmount} /> ·{' '}
                  {formatPurchaseStatusLabel(latestPurchase.status)}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={() => onViewPurchase(latestPurchase.purchaseOrderId)}
                >
                  View purchase
                </Button>
              </div>
            ) : (
              <p className="text-sm text-secondary">
                Create a purchase order to see the latest supplier procurement activity here.
              </p>
            )}
          </ProfileSectionCard>
        </div>

        <div className="space-y-4">
          <ProfileSectionCard
            icon={<Clock className="h-4 w-4" aria-hidden="true" />}
            title="Payables summary"
          >
            <div className="space-y-2 text-sm text-secondary">
              <p>
                Open payable · <MoneyValue amount={openPayable} />
              </p>
              <p>Payment terms · {paymentTermsDays} days</p>
              <p>{openPayable <= 0 ? 'No outstanding dues' : 'Payment due'}</p>
              <div className="pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={onViewTransactions}
                >
                  View transactions
                </Button>
              </div>
            </div>
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={<Landmark className="h-4 w-4" aria-hidden="true" />}
            title="Banking"
          >
            <div className="space-y-2 text-sm text-secondary">
              <p>{hasPrimaryBank ? `Account ending ${bankLastFour}` : 'No primary bank account'}</p>
              <p>Bank details are masked for privacy</p>
              <div className="pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={onViewBankingDetails}
                >
                  View banking details
                </Button>
              </div>
            </div>
          </ProfileSectionCard>

          <ProfileSectionCard
            icon={<Package className="h-4 w-4" aria-hidden="true" />}
            title="Inventory connection"
          >
            <div className="space-y-2 text-sm text-secondary">
              <p>
                {connectedProducts.length > 0
                  ? connectedProducts.join(', ')
                  : 'No input products linked yet'}
              </p>
              <div className="pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={onViewStockReceived}
                >
                  Stock received
                </Button>
              </div>
            </div>
          </ProfileSectionCard>

          <ProfileSectionCard
            title={openPayable <= 0 ? 'No outstanding dues' : 'Outstanding payable'}
          >
            <p className="text-sm text-secondary">
              {openPayable <= 0 ? (
                <>
                  Open payable <MoneyValue amount={0} />.{' '}
                  {latestPurchase
                    ? 'No unpaid ledger balance is currently posted.'
                    : 'No posted invoices are pending.'}
                </>
              ) : (
                <>
                  Open payable <MoneyValue amount={openPayable} /> requires settlement per{' '}
                  {paymentTermsDays}-day terms.
                </>
              )}
            </p>
          </ProfileSectionCard>
        </div>
      </div>

      <ProfileSectionCard
        icon={<Clock className="h-4 w-4" aria-hidden="true" />}
        title="Payment & procurement"
        description="Totals aggregated from live purchase orders and supplier ledger"
      >
        <ProfileDetailsGrid items={summaryItems} columns={3} />
      </ProfileSectionCard>

      {overview?.hasContactValidationWarning && overview.contactValidationWarningMessage && (
        <Alert
          tone="warning"
          title="Contact validation"
          icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
        >
          {overview.contactValidationWarningMessage}
        </Alert>
      )}
    </div>
  );
}
