import { Download, Printer } from 'lucide-react';
import { Alert, Button } from '../../../shared/components';
import { useFpcLetterhead } from '../../fpc/hooks/useFpcLetterhead';
import { PrintPortal } from '../../farmers/components/print/PrintPortal';
import type { PurchaseVoucherDetailDto } from '../types/procurement.types';
import { ReceiptHeader } from './receipt/ReceiptHeader';
import { ReceiptPartyDetails } from './receipt/ReceiptPartyDetails';
import { ReceiptItemsTable } from './receipt/ReceiptItemsTable';
import { ReceiptTotalsAndPayment } from './receipt/ReceiptTotalsAndPayment';
import { ReceiptFooter } from './receipt/ReceiptFooter';

export interface PurchaseReceiptCardProps {
  voucher: PurchaseVoucherDetailDto;
  onClose?: () => void;
}

export function PurchaseReceiptCard({ voucher, onClose }: PurchaseReceiptCardProps) {
  const letterhead = useFpcLetterhead();
  const fpcName = voucher.fpcName || letterhead.fpcName;

  const handlePrint = () => {
    window.print();
  };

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

  const documentSheet = (
    <div className="receipt-print-sheet space-y-5 rounded-2xl border border-default bg-white p-6 shadow-xs">
      <ReceiptHeader voucher={voucher} letterhead={letterhead} />
      <ReceiptPartyDetails voucher={voucher} letterhead={letterhead} />
      <ReceiptItemsTable lines={voucher.lines} />
      <ReceiptTotalsAndPayment voucher={voucher} />
      <ReceiptFooter fpcName={fpcName} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="receipt-print-hide">
        <Alert tone={bannerVariant} variant="bordered">{bannerMessage}</Alert>
      </div>

      {documentSheet}

      <div className="receipt-print-hide flex flex-wrap items-center justify-end gap-2.5 border-t border-default pt-4">
        <Button
          type="button"
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={handlePrint}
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

      <PrintPortal>
        <div className="receipt-print-sheet p-2">{documentSheet}</div>
      </PrintPortal>
    </div>
  );
}
