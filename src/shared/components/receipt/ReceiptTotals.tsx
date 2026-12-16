import { Alert, AmountInWords, MoneyValue } from '../index';
import type { ReceiptSummaryModel } from './receipt.types';

interface ReceiptTotalsProps {
  summary: ReceiptSummaryModel;
}

export function ReceiptTotals({ summary }: ReceiptTotalsProps) {
  const notes = summary.notes ?? [];

  return (
    <div className="receipt-avoid-break grid grid-cols-1 gap-4 md:grid-cols-12">
      <div className="space-y-3 md:col-span-7">
        <div className="rounded-xl border border-default bg-neutral-50 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
            Amount in words
          </p>
          <AmountInWords
            words={summary.amountInWords}
            label=""
            className="mt-1 text-sm font-bold not-italic text-brand"
          />
        </div>

        {summary.callout && (
          <Alert tone={summary.callout.tone} variant="bordered">
            <p className="text-xs font-semibold">{summary.callout.title}</p>
            <p className="mt-0.5 text-xs">{summary.callout.body}</p>
          </Alert>
        )}

        {notes.map((note) => (
          <div
            key={note.title}
            className="rounded-xl border border-default bg-white px-4 py-3 text-xs"
          >
            <p className="font-semibold uppercase tracking-wide text-secondary">{note.title}</p>
            {note.lines.map((line, index) => (
              <p key={`${note.title}-${index}`} className="mt-1 text-primary">
                {line}
              </p>
            ))}
          </div>
        ))}
      </div>

      <div className="flex flex-col justify-center rounded-xl border border-default bg-neutral-50/80 px-5 py-4 md:col-span-5">
        <div className="flex items-center justify-between text-sm text-secondary">
          <span>{summary.subtotalLabel || 'Subtotal'}:</span>
          <MoneyValue amount={summary.subtotalAmount} className="font-semibold text-brand" />
        </div>
        <div className="mt-2 flex items-center justify-between text-sm text-secondary">
          <span>{summary.gstLabel || 'Applicable GST'}:</span>
          <MoneyValue amount={summary.totalGstAmount} className="font-semibold text-brand" />
        </div>
        <div className="my-3 border-t border-brand/40" />
        <div className="flex items-center justify-between text-base font-bold text-primary">
          <span>{summary.grandTotalLabel || 'Grand Total'}:</span>
          <MoneyValue amount={summary.grandTotalAmount} className="text-lg font-bold text-brand" />
        </div>
      </div>
    </div>
  );
}
