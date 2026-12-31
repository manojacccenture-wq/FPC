import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  PageHeader,
  StatusBadge,
  Table,
  WalletDeltaCards,
} from '../../../../../shared/components';
import { useGetFarmerReversalVoucherQuery } from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { FarmerReversalVoucherDocument } from '../../../../../features/farmer-purchases/components/confirmation/FarmerReversalVoucherDocument';
import {
  displayIsoDate,
  extractApiErrorMessage,
  farmerSaleStatusLabel,
  formatFarmerSalePaymentMethod,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';

export function FarmerReversalVoucherPage() {
  const { reversalId = '' } = useParams();
  const navigate = useNavigate();
  const { data: voucher, isLoading, isError, error, refetch } =
    useGetFarmerReversalVoucherQuery(reversalId, {
      skip: !reversalId,
      refetchOnMountOrArgChange: true,
    });

  if (!reversalId) {
    return <Alert tone="danger" variant="bordered">Reversal voucher reference is missing.</Alert>;
  }
  if (isLoading) {
    return <p className="text-sm text-secondary">Loading reversal voucher...</p>;
  }
  if (isError || !voucher) {
    return (
      <div className="space-y-3">
        <Alert tone="danger" variant="bordered">
          {extractApiErrorMessage(error, 'Reversal voucher could not be loaded.')}
        </Alert>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const { reversal } = voucher;
  const isWallet = reversal.paymentMethod === 'FarmerWallet' && reversal.walletCreditAmount > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Farmer Reversal Voucher"
        description={`${reversal.reversalNumber} · Original receipt ${reversal.receiptNumber} · ${displayIsoDate(
          reversal.reversedAtUtc
        )}`}
        actions={
          <div className="receipt-print-hide flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                navigate(`/fpc/procurement/farmer-orders/${reversal.farmerPurchaseId}/confirmation`)
              }
            >
              Back to Original Receipt
            </Button>
          </div>
        }
      />

      <div className="receipt-print-hide space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
          <StatusBadge
            status={reversal.reversalType}
            label={`${farmerSaleStatusLabel(reversal.reversalType)} Reversal`}
          />
          <span>Status: {farmerSaleStatusLabel(reversal.purchaseStatus)}</span>
          <span>Payment: {formatFarmerSalePaymentMethod(reversal.paymentMethod)}</span>
          <span>Refund status: {farmerSaleStatusLabel(reversal.refundStatus)}</span>
          {reversal.refundReference && <span>Refund ref: {reversal.refundReference}</span>}
          {reversal.refundedAtUtc && <span>Refunded: {displayIsoDate(reversal.refundedAtUtc)}</span>}
        </div>

        <Alert tone="info" variant="bordered">
          The original receipt remains unchanged. This reversal voucher records returned quantities,
          saleable/damaged inspection, restored batches and wallet/refund settlement.{' '}
          <Link
            to={`/fpc/procurement/farmer-orders/${reversal.farmerPurchaseId}/confirmation`}
            className="font-semibold underline"
          >
            View original receipt
          </Link>
          .
        </Alert>

        {isWallet && (
          <div className="space-y-1">
            <WalletDeltaCards
              openingBalance={reversal.walletOpeningBalance}
              movementAmount={reversal.walletCreditAmount}
              closingBalance={reversal.walletClosingBalance}
              movementLabel="Wallet credit"
              direction="credit"
            />
            <p className="text-[11px] text-secondary">
              Wallet balances are server-posted ledger values.
            </p>
          </div>
        )}

        <div className="rounded-xl border border-default bg-white p-3 space-y-2">
          <p className="text-sm font-semibold text-primary">Batch restoration &amp; inspection</p>
          <Table
            ariaLabel="Batch restoration and inspection"
            data={reversal.lines}
            getRowKey={(line) => line.id}
            className="text-xs"
            columns={[
              {
                id: 'product',
                header: 'Product',
                cell: (line) => (
                  <div>
                    <p className="font-medium text-primary">{line.productName}</p>
                    {line.inspectionNotes ? (
                      <p className="text-[11px] font-normal text-secondary">{line.inspectionNotes}</p>
                    ) : null}
                  </div>
                ),
              },
              {
                id: 'returned',
                header: 'Returned',
                cell: (line) => `${line.quantity} ${line.unit}`,
              },
              {
                id: 'saleable',
                header: 'Saleable',
                cell: (line) => `${line.saleableReturnedQuantity} ${line.unit}`,
              },
              {
                id: 'damaged',
                header: 'Damaged / Unsaleable',
                cell: (line) => `${line.damagedOrUnsaleableQuantity} ${line.unit}`,
              },
              {
                id: 'restored',
                header: 'Restored batches',
                cell: (line) =>
                  line.batchAllocations.length > 0
                    ? line.batchAllocations
                        .map(
                          (allocation) =>
                            `${allocation.batchNumber}: returned ${allocation.returnedQuantity}, restored ${allocation.restoredToBatchQuantity}`
                        )
                        .join(' | ')
                    : 'No batch restoration',
              },
            ]}
          />
        </div>
      </div>

      <FarmerReversalVoucherDocument voucher={voucher} />
    </div>
  );
}

export default FarmerReversalVoucherPage;
