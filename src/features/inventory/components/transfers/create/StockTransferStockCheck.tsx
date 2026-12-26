import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { StockTransferPreviewDto } from '../../../types/inventory.types';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';

interface StockTransferStockCheckProps {
  preview: StockTransferPreviewDto;
}

export const StockTransferStockCheck: React.FC<StockTransferStockCheckProps> = ({ preview }) => {
  const valid = preview.isValid;
  const remaining = Math.max(0, preview.sourceRemainingOnHand);

  const renderCheck = (ok: boolean, label: string) => (
    <li key={label} className="flex items-start gap-1.5 text-xs">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
      )}
      <span className={ok ? 'text-success' : 'text-danger'}>{label}</span>
    </li>
  );

  return (
    <section
      className={
        valid
          ? 'rounded-2xl border border-success-border bg-success-soft p-4'
          : 'rounded-2xl border border-danger-border bg-danger-soft p-4'
      }
      aria-live="polite"
      aria-label="Stock check"
    >
      <div className="flex items-start gap-2.5">
        {valid ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        )}
        <div>
          <h3 className={valid ? 'text-sm font-bold text-success' : 'text-sm font-bold text-danger'}>
            {valid ? 'Stock check passed' : 'Stock check failed'}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-secondary">
            {valid
              ? 'Source stock is available. Pending transfers are not posted until approval.'
              : preview.failureMessage ||
                'The source godown does not have enough available stock for this transfer.'}
          </p>
        </div>
      </div>

      <div
        className={`my-3 grid grid-cols-2 gap-3 border-y py-3 sm:grid-cols-4 ${
          valid ? 'border-success-border' : 'border-danger-border'
        }`}
      >
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold text-secondary">Source balance before</span>
          <strong className="text-[13px] font-bold text-primary">
            {formatInventoryQuantity(preview.sourceOnHand)} {preview.unit}
          </strong>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold text-secondary">Available to transfer</span>
          <strong className="text-[13px] font-bold text-primary">
            {formatInventoryQuantity(preview.sourceAvailable)} {preview.unit}
          </strong>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold text-secondary">Source balance after</span>
          <strong className="text-[13px] font-bold text-primary">
            {formatInventoryQuantity(remaining)} {preview.unit}
          </strong>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold text-secondary">Destination after</span>
          <strong className="text-[13px] font-bold text-primary">
            {formatInventoryQuantity(preview.destinationProjectedOnHand)} {preview.unit}
          </strong>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {renderCheck(
          preview.checks.sourceSufficient,
          preview.checks.sourceSufficient
            ? 'Source godown has sufficient available stock'
            : `Source godown can transfer ${formatInventoryQuantity(preview.transferableQuantity)} ${preview.unit}`
        )}
        {renderCheck(remaining >= 0, 'No negative source balance after transfer')}
        {preview.batchPoolAvailable !== null &&
          renderCheck(
            preview.checks.batchPoolSufficient,
            preview.checks.batchPoolSufficient
              ? 'Eligible FEFO batch pool is sufficient'
              : 'Eligible FEFO batches are not sufficient for this quantity'
          )}
        {renderCheck(preview.checks.destinationValid, 'Destination godown is active and valid')}
        {renderCheck(preview.checks.referenceUnique, 'Duplicate reference check clear')}
      </ul>
    </section>
  );
};
