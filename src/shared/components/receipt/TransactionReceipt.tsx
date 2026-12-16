import { cn } from '../../utils/cn';
import { ReceiptFooter } from './ReceiptFooter';
import { ReceiptHeader } from './ReceiptHeader';
import { ReceiptItemsTable } from './ReceiptItemsTable';
import { ReceiptPartyGrid } from './ReceiptPartyGrid';
import { ReceiptTotals } from './ReceiptTotals';
import type { TransactionReceiptModel } from './receipt.types';

interface TransactionReceiptProps {
  model: TransactionReceiptModel;
  className?: string;
}

export function TransactionReceipt({ model, className }: TransactionReceiptProps) {
  return (
    <div
      className={cn(
        'receipt-print-sheet space-y-5 rounded-2xl border border-default bg-white p-6 shadow-xs',
        className
      )}
    >
      <ReceiptHeader header={model.header} />
      <ReceiptPartyGrid parties={model.parties} />
      <ReceiptItemsTable lines={model.lines} />
      <ReceiptTotals summary={model.summary} />
      <ReceiptFooter footer={model.footer} />
    </div>
  );
}
