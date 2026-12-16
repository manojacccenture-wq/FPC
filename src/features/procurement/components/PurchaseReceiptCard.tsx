import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { Alert, Button } from '../../../shared/components';
import { TransactionReceipt } from '../../../shared/components/receipt';
import { PrintPortal } from '../../../shared/components/print/PrintPortal';
import { useFpcLetterhead } from '../../fpc/hooks/useFpcLetterhead';
import { useReceiptPrint } from '../../../shared/hooks/useReceiptPrint';
import type { PurchaseVoucherDetailDto } from '../types/procurement.types';
import { mapPurchaseVoucherToReceipt } from '../utils/purchaseReceiptModel';

export interface PurchaseReceiptCardProps {
  voucher: PurchaseVoucherDetailDto;
  onClose?: () => void;
}

export function PurchaseReceiptCard({ voucher, onClose }: PurchaseReceiptCardProps) {
  const letterhead = useFpcLetterhead();
  const receipt = useMemo(
    () => mapPurchaseVoucherToReceipt(voucher, letterhead),
    [voucher, letterhead]
  );
  const { handlePrint, handleDownloadPdf } = useReceiptPrint(
    `Produce_Purchase_Receipt_${voucher.voucherNumber || voucher.id}`
  );

  const bannerVariant =
    voucher.status === 'Rejected'
      ? 'danger'
      : voucher.status === 'Approved'
        ? 'success'
        : 'success';

  const bannerMessage =
    voucher.status === 'Rejected'
      ? `Produce Purchase Receipt ${voucher.voucherNumber || ''} was rejected.`
      : voucher.status === 'Approved'
        ? `Produce Purchase Receipt ${voucher.voucherNumber || ''} has been approved. Stock has been updated.`
        : `Produce Purchase Receipt ${voucher.voucherNumber || ''} has been created with status ${voucher.status}. Stock will be updated upon approval.`;

  const documentSheet = <TransactionReceipt model={receipt} />;

  return (
    <div className="space-y-4">
      <div className="receipt-print-hide">
        <Alert tone={bannerVariant} variant="bordered">
          {bannerMessage}
        </Alert>
      </div>

      {documentSheet}

      <div className="receipt-print-hide flex flex-wrap items-center justify-end gap-2.5 border-t border-default pt-4">
        <Button
          type="button"
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={handleDownloadPdf}
        >
          Download File
        </Button>
        <Button
          type="button"
          variant="primary"
          leftIcon={<Printer className="h-4 w-4" />}
          onClick={handlePrint}
        >
          Print Receipt
        </Button>
        {onClose && (
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        )}
      </div>

      <PrintPortal>{documentSheet}</PrintPortal>
    </div>
  );
}
