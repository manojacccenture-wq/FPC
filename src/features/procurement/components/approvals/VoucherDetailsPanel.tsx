import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  MoneyValue,
  StatusBadge,
} from '../../../../shared/components';
import type { PurchaseVoucherDetailDto } from '../../types/procurement.types';

interface VoucherDetailsPanelProps {
  voucher: PurchaseVoucherDetailDto | undefined;
  isApproving: boolean;
  onApprove: () => void;
  onOpenReject: () => void;
  onOpenSettle: () => void;
  onOpenReceipt: () => void;
}

export function VoucherDetailsPanel({
  voucher,
  isApproving,
  onApprove,
  onOpenReject,
  onOpenSettle,
  onOpenReceipt,
}: VoucherDetailsPanelProps) {
  const canApproveOrReject = voucher?.status === 'Submitted';
  const canSettle =
    voucher?.status === 'Approved' &&
    voucher?.paymentMethod !== 'FarmerWallet' &&
    voucher?.settlementStatus === 'Pending';

  return (
    <Card className="p-5 lg:col-span-5">
      {!voucher ? (
        <p className="py-10 text-center text-sm text-secondary">
          Select a voucher from the queue to review details.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-secondary">Voucher Details</p>
              <h2 className="text-lg font-bold text-primary">
                {voucher.voucherNumber || 'Draft Voucher'}
              </h2>
              <p className="text-xs text-secondary">
                {voucher.farmerName} ({voucher.farmerMemberCode})
              </p>
            </div>
            <StatusBadge status={voucher.status} />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl bg-neutral-50 p-3 text-sm">
            <div>
              <p className="text-xs text-secondary">Grand Total</p>
              <p className="font-semibold text-primary">
                <MoneyValue amount={voucher.grandTotalAmount} />
              </p>
            </div>
            <div>
              <p className="text-xs text-secondary">Payment</p>
              <p className="font-semibold text-primary">{voucher.paymentMethod}</p>
            </div>
            <div>
              <p className="text-xs text-secondary">Settlement</p>
              <p className="font-semibold text-primary">{voucher.settlementStatus}</p>
            </div>
            <div>
              <p className="text-xs text-secondary">Lines</p>
              <p className="font-semibold text-primary">{voucher.lines.length}</p>
            </div>
          </div>

          {voucher.rejectionRemarks && (
            <Alert tone="danger">
              <strong>Rejection reason:</strong> {voucher.rejectionRemarks}
            </Alert>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {canApproveOrReject && (
              <>
                <Button variant="primary" onClick={onApprove} disabled={isApproving}>
                  {isApproving ? 'Approving...' : 'Approve'}
                </Button>
                <Button variant="destructive" onClick={onOpenReject}>
                  Reject
                </Button>
              </>
            )}
            {canSettle && (
              <Button variant="primary" onClick={onOpenSettle}>
                Settle now
              </Button>
            )}
            <Button variant="secondary" onClick={onOpenReceipt}>
              View receipt
            </Button>
            <Link to={`/fpc/farmers/${voucher.farmerId}/finance`}>
              <Button variant="secondary">Farmer finance</Button>
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
