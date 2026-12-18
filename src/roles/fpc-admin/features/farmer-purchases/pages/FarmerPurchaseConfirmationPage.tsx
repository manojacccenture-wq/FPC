import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  BalanceSourceNote,
  Button,
  PageHeader,
  StatusBadge,
  WalletDeltaCards,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { useAppSelector } from '../../../../../app/store/hooks';
import { useGetFarmerBalanceSummaryQuery } from '../../../../../features/procurement/api/procurementApi';
import {
  useCancelFarmerPurchaseMutation,
  useConfirmFarmerRefundMutation,
  useGetFarmerPurchaseDocumentQuery,
} from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { FarmerPurchaseDocument } from '../../../../../features/farmer-purchases/components/confirmation/FarmerPurchaseDocument';
import { CancelFarmerPurchaseModal } from '../../../../../features/farmer-purchases/components/modals/CancelFarmerPurchaseModal';
import { ConfirmRefundModal } from '../../../../../features/farmer-purchases/components/modals/ConfirmRefundModal';
import {
  buildFarmerPurchaseFingerprint,
  clearFarmerPurchaseIdempotencyKey,
  displayIsoDate,
  extractApiErrorMessage,
  formatFarmerSalePaymentMethod,
  farmerSaleStatusLabel,
  getOrCreateFarmerPurchaseIdempotencyKey,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type {
  CancelFarmerPurchaseRequest,
  ConfirmFarmerRefundRequest,
  FarmerPurchaseReversalSummaryDto,
} from '../../../../../features/farmer-purchases/types/farmerPurchase.types';

export function FarmerPurchaseConfirmationPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showCreated = searchParams.get('created') === '1';
  const canCreate = useHasPermission('farmer_sale:create');
  const canCancel = useHasPermission('farmer_sale:cancel');
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId ?? 'anon');
  const userId = useAppSelector((state) => state.auth.currentUser?.userId ?? 'anon');

  const { data: document, isLoading, isError, error, refetch } =
    useGetFarmerPurchaseDocumentQuery(id, { skip: !id, refetchOnMountOrArgChange: true });
  const balanceFarmerId = document?.purchase.farmer.id ?? '';
  const { data: walletBalance } = useGetFarmerBalanceSummaryQuery(balanceFarmerId, {
    skip: !balanceFarmerId,
  });

  const [cancelPurchase, { isLoading: isCancelling }] = useCancelFarmerPurchaseMutation();
  const [confirmRefund, { isLoading: isConfirmingRefund }] = useConfirmFarmerRefundMutation();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<FarmerPurchaseReversalSummaryDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!id) {
    return <Alert tone="danger" variant="bordered">Farmer purchase reference is missing.</Alert>;
  }
  if (isLoading) {
    return <p className="text-sm text-secondary">Loading farmer purchase receipt...</p>;
  }
  if (isError || !document) {
    return (
      <div className="space-y-3">
        <Alert tone="danger" variant="bordered">
          {extractApiErrorMessage(error, 'Farmer purchase receipt could not be loaded.')}
        </Alert>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const { purchase } = document;
  const canShowCancel =
    canCancel &&
    purchase.canCancel &&
    purchase.status !== 'Cancelled' &&
    !purchase.lines.some((line) => line.returnedQuantity > 0 && line.returnedQuantity >= line.quantity);
  const pendingReversals = purchase.reversals.filter(
    (reversal) => reversal.refundStatus === 'PendingRefund'
  );
  const showsWallet = purchase.paymentMethod === 'FarmerWallet' && purchase.walletDebitAmount > 0;

  const handleCancel = async (payload: CancelFarmerPurchaseRequest) => {
    setActionError(null);
    const scope = `cancel:${activeFpcId}:${userId}:${purchase.id}`;
    const key = getOrCreateFarmerPurchaseIdempotencyKey(
      scope,
      buildFarmerPurchaseFingerprint({ purchaseId: purchase.id, ...payload })
    );
    try {
      await cancelPurchase({
        id: purchase.id,
        body: { ...payload, idempotencyKey: key },
      }).unwrap();
      clearFarmerPurchaseIdempotencyKey(scope);
      setCancelOpen(false);
    } catch (error) {
      setActionError(
        extractApiErrorMessage(error, 'Cancellation could not be completed. No stock or wallet changes were made if the request failed.')
      );
    }
  };

  const handleConfirmRefund = async (payload: ConfirmFarmerRefundRequest) => {
    if (!refundTarget) return;
    setActionError(null);
    const scope = `refund:${activeFpcId}:${userId}:${refundTarget.id}`;
    const key = getOrCreateFarmerPurchaseIdempotencyKey(
      scope,
      buildFarmerPurchaseFingerprint({ reversalId: refundTarget.id, ...payload })
    );
    try {
      await confirmRefund({
        reversalId: refundTarget.id,
        purchaseId: purchase.id,
        body: { ...payload, idempotencyKey: key },
      }).unwrap();
      clearFarmerPurchaseIdempotencyKey(scope);
      setRefundTarget(null);
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Refund confirmation could not be saved.'));
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Farmer Issue Receipt"
        description={`Receipt ${purchase.receiptNumber} · ${purchase.transactionNumber} · ${displayIsoDate(
          purchase.transactionDate
        )}`}
        actions={
          <div className="receipt-print-hide flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/fpc/procurement/farmer-orders/history')}
            >
              Purchase History
            </Button>
            {canCreate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/fpc/procurement/farmer-orders')}
              >
                New Farmer Issue
              </Button>
            )}
            {canShowCancel && (
              <Button type="button" variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
                Cancel / Return
              </Button>
            )}
          </div>
        }
      />

      <div className="receipt-print-hide space-y-3">
        {showCreated && (
          <Alert tone="success" variant="bordered">
            Farmer issue <strong>{purchase.receiptNumber}</strong> was created successfully. The original
            receipt is preserved; any later cancellation creates a separate reversal voucher.
          </Alert>
        )}

        {actionError && (
          <Alert tone="danger" variant="bordered">
            {actionError}
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
          <StatusBadge status={purchase.status} label={farmerSaleStatusLabel(purchase.status)} />
          <span>Payment: {formatFarmerSalePaymentMethod(purchase.paymentMethod)}</span>
          {purchase.paymentReference && <span>Ref: {purchase.paymentReference}</span>}
          {purchase.paymentStatus && <span>Payment status: {farmerSaleStatusLabel(purchase.paymentStatus)}</span>}
          {purchase.canCancel ? (
            <span className="text-success">
              Cancellation window open until {displayIsoDate(purchase.cancellationWindowEndsAtUtc)}
            </span>
          ) : (
            <span>24-hour cancellation window closed</span>
          )}
        </div>

        {showsWallet && (
          <div className="space-y-1">
            <WalletDeltaCards
              openingBalance={purchase.walletOpeningBalance}
              movementAmount={purchase.walletDebitAmount}
              closingBalance={purchase.walletClosingBalance}
              movementLabel="Wallet debit"
            />
            {walletBalance && (
              <BalanceSourceNote
                postedBalance={walletBalance.postedBalance}
                activeHolds={walletBalance.activeHolds}
                availableBalance={walletBalance.availableBalance}
              />
            )}
            <p className="text-[11px] text-secondary">
              Wallet balances are server-posted ledger values.
            </p>
          </div>
        )}

        {purchase.reversals.length > 0 && (
          <div className="rounded-xl border border-default bg-white p-3">
            <p className="text-sm font-semibold text-primary">Reversal Vouchers</p>
            <div className="mt-2 space-y-2">
              {purchase.reversals.map((reversal) => (
                <div
                  key={reversal.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-default px-3 py-2 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-primary">
                      {reversal.reversalNumber} · {farmerSaleStatusLabel(reversal.reversalType)} ·{' '}
                      {displayIsoDate(reversal.reversedAtUtc)}
                    </p>
                    <p className="text-secondary">
                      Reversed {reversal.reversedTotalAmount.toFixed(2)} · Refund status:{' '}
                      {farmerSaleStatusLabel(reversal.refundStatus)}
                      {reversal.refundReference ? ` · Ref ${reversal.refundReference}` : ''}
                    </p>
                    <p className="text-secondary">Reason: {reversal.reason}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/fpc/procurement/farmer-orders/reversals/${reversal.id}`}
                      className="font-semibold text-brand hover:underline"
                    >
                      View Reversal Voucher
                    </Link>
                    {canCancel && reversal.refundStatus === 'PendingRefund' && (
                      <Button
                        type="button"
                        variant="primary"
                        size="xs"
                        onClick={() => setRefundTarget(reversal)}
                      >
                        Confirm Refund
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {pendingReversals.length > 0 && (
              <p className="mt-2 text-[11px] text-amber-700">
                {pendingReversals.length} cash/UPI refund{pendingReversals.length === 1 ? ' is' : 's are'}{' '}
                pending confirmation.
              </p>
            )}
          </div>
        )}
      </div>

      <FarmerPurchaseDocument document={document} />

      {cancelOpen && (
        <CancelFarmerPurchaseModal
          isOpen={cancelOpen}
          purchase={purchase}
          isLoading={isCancelling}
          onClose={() => setCancelOpen(false)}
          onSubmit={handleCancel}
        />
      )}
      {refundTarget && (
        <ConfirmRefundModal
          isOpen
          reversal={refundTarget}
          isLoading={isConfirmingRefund}
          onClose={() => setRefundTarget(null)}
          onSubmit={handleConfirmRefund}
        />
      )}
    </div>
  );
}

export default FarmerPurchaseConfirmationPage;
