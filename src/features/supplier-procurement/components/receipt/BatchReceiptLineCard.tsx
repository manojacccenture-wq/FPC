import { Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Input } from '../../../../shared/components';
import { isPastDate } from '../../../../shared/utils/date';
import type { GoodsReceiptBatchFormValues } from '../../schemas/goodsReceipt.schema';
import type { ReceivableLineDto } from '../../types/supplierProcurement.types';
import { formatUnitQuantity, roundQuantity } from '../../utils/supplierProcurement.utils';

export interface BatchErrorShape {
  batchNumber?: { message?: string };
  expiryDate?: { message?: string };
  manufacturingDate?: { message?: string };
  receivedQuantity?: { message?: string };
  acceptedQuantity?: { message?: string };
  rejectedQuantity?: { message?: string };
  damagedQuantity?: { message?: string };
  rejectionReason?: { message?: string };
}

export interface LineErrorShape {
  receivingNow?: { message?: string };
  batches?: {
    message?: string;
    [batchIndex: number]: BatchErrorShape | undefined;
  };
}

export interface BatchReceiptLineCardProps {
  line: ReceivableLineDto;
  receivingNow: number;
  batches: ReadonlyArray<GoodsReceiptBatchFormValues>;
  lineError?: LineErrorShape;
  isSubmitting: boolean;
  onAddBatch: () => void;
  onRemoveBatch: (batchIndex: number) => void;
  onBatchChange: (
    batchIndex: number,
    patch: Partial<GoodsReceiptBatchFormValues>
  ) => void;
}

export function BatchReceiptLineCard({
  line,
  receivingNow,
  batches,
  lineError,
  isSubmitting,
  onAddBatch,
  onRemoveBatch,
  onBatchChange,
}: BatchReceiptLineCardProps) {
  const isBatchTracked = line.isBatchTracked ?? true;
  const isExpiryTracked = line.isExpiryTracked ?? false;
  const isMfgTracked = line.isManufacturingDateTracked ?? false;

  const allocatedQty = roundQuantity(
    batches.reduce((sum, b) => sum + Number(b?.receivedQuantity ?? 0), 0)
  );
  const allocationMatches = allocatedQty === roundQuantity(receivingNow);
  const isSingleBatch = batches.length <= 1;

  const handleBatchQtyChange = (batchIndex: number, nextQtyRaw: number) => {
    const current = batches[batchIndex];
    const nextQty = Math.max(0, roundQuantity(nextQtyRaw));
    const clampedRej = Math.min(nextQty, Math.max(0, roundQuantity(current.rejectedQuantity ?? 0)));
    const nextAcc = Math.max(0, roundQuantity(nextQty - clampedRej));
    const clampedDmg = Math.min(clampedRej, Math.max(0, roundQuantity(current.damagedQuantity ?? 0)));
    onBatchChange(batchIndex, {
      receivedQuantity: nextQty,
      acceptedQuantity: nextAcc,
      rejectedQuantity: clampedRej,
      damagedQuantity: clampedDmg,
      rejectionReason: clampedRej > 0 ? current.rejectionReason : '',
    });
  };

  const handleRejectedChange = (batchIndex: number, nextRejRaw: number) => {
    const current = batches[batchIndex];
    const rec = Math.max(0, roundQuantity(current.receivedQuantity ?? 0));
    const rej = Math.min(rec, Math.max(0, roundQuantity(nextRejRaw)));
    const acc = Math.max(0, roundQuantity(rec - rej));
    const dmg = Math.min(rej, Math.max(0, roundQuantity(current.damagedQuantity ?? 0)));
    onBatchChange(batchIndex, {
      rejectedQuantity: rej,
      acceptedQuantity: acc,
      damagedQuantity: dmg,
      rejectionReason: rej > 0 ? current.rejectionReason : '',
    });
  };

  const handleDamagedChange = (batchIndex: number, nextDmgRaw: number) => {
    const current = batches[batchIndex];
    const rej = Math.max(0, roundQuantity(current.rejectedQuantity ?? 0));
    const dmg = Math.min(rej, Math.max(0, roundQuantity(nextDmgRaw)));
    onBatchChange(batchIndex, { damagedQuantity: dmg });
  };

  const handleRejectExpiredFull = (batchIndex: number) => {
    const current = batches[batchIndex];
    const rec = Math.max(0, roundQuantity(current.receivedQuantity ?? 0));
    onBatchChange(batchIndex, {
      acceptedQuantity: 0,
      rejectedQuantity: rec,
      damagedQuantity: Math.min(rec, Math.max(0, roundQuantity(current.damagedQuantity ?? 0))),
      rejectionReason: current.rejectionReason.trim() || 'Expired on delivery',
    });
  };

  return (
    <div className="sp-receive-batch-card">
      <div className="sp-receive-batch-header">
        <div className="sp-receive-batch-meta">
          <p className="text-xs font-semibold text-primary">{line.productName}</p>
          {isBatchTracked ? (
            <Badge variant="brand" size="sm">
              Batch tracked
            </Badge>
          ) : (
            <Badge variant="neutral" size="sm">
              Non-batch product
            </Badge>
          )}
          {isExpiryTracked && (
            <Badge variant="warning" size="sm">
              Expiry required
            </Badge>
          )}
          {isMfgTracked && (
            <Badge variant="neutral" size="sm">
              Mfg date required
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isBatchTracked && (
            <Badge variant={allocationMatches ? 'success' : 'danger'} size="sm">
              Allocated {formatUnitQuantity(allocatedQty, line.unit)} /{' '}
              {formatUnitQuantity(receivingNow, line.unit)}
            </Badge>
          )}
          {isBatchTracked && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={onAddBatch}
              disabled={isSubmitting}
            >
              Add Batch
            </Button>
          )}
        </div>
      </div>

      {lineError?.batches?.message && (
        <p className="text-[11px] font-medium text-danger">{lineError.batches.message}</p>
      )}

      {batches.map((batch, batchIndex) => {
        const bErr = lineError?.batches?.[batchIndex];
        const bRec = roundQuantity(batch.receivedQuantity ?? 0);
        const bAcc = roundQuantity(batch.acceptedQuantity ?? 0);
        const bRej = roundQuantity(batch.rejectedQuantity ?? 0);
        const bDmg = roundQuantity(batch.damagedQuantity ?? 0);
        const isExpired = Boolean(batch.expiryDate && isPastDate(batch.expiryDate, true));

        return (
          <div key={batchIndex} className="sp-receive-batch-row">
            <div className="sp-receive-batch-grid">
              {isBatchTracked && (
                <Input
                  size="sm"
                  label={isSingleBatch ? 'Batch Number *' : `Batch #${batchIndex + 1} Number *`}
                  placeholder="e.g. SUP-B-2026-01"
                  maxLength={80}
                  disabled={isSubmitting}
                  value={batch.batchNumber}
                  error={bErr?.batchNumber?.message}
                  onChange={(e) => onBatchChange(batchIndex, { batchNumber: e.target.value })}
                />
              )}

              {isMfgTracked && (
                <Input
                  type="date"
                  size="sm"
                  label="Mfg. Date *"
                  disabled={isSubmitting}
                  value={batch.manufacturingDate}
                  error={bErr?.manufacturingDate?.message}
                  onChange={(e) =>
                    onBatchChange(batchIndex, { manufacturingDate: e.target.value })
                  }
                />
              )}

              {isExpiryTracked && (
                <Input
                  type="date"
                  size="sm"
                  label="Expiry Date *"
                  disabled={isSubmitting}
                  value={batch.expiryDate}
                  error={bErr?.expiryDate?.message}
                  onChange={(e) => onBatchChange(batchIndex, { expiryDate: e.target.value })}
                />
              )}

              {isBatchTracked && (
                <Input
                  type="number"
                  size="sm"
                  min={0}
                  step="any"
                  label={`Batch Qty (${line.unit}) *`}
                  disabled={isSubmitting || isSingleBatch}
                  value={bRec}
                  error={bErr?.receivedQuantity?.message}
                  onChange={(e) => {
                    const parsed = Number(e.target.value || 0);
                    handleBatchQtyChange(batchIndex, Number.isFinite(parsed) ? parsed : 0);
                  }}
                />
              )}

              <Input
                type="number"
                size="sm"
                label={`Accepted (${line.unit})`}
                value={bAcc}
                error={bErr?.acceptedQuantity?.message}
                disabled
                readOnly
              />

              <Input
                type="number"
                size="sm"
                min={0}
                max={bRec}
                step="any"
                label={`Rejected (${line.unit})`}
                disabled={isSubmitting}
                value={bRej}
                error={bErr?.rejectedQuantity?.message}
                onChange={(e) => {
                  const parsed = Number(e.target.value || 0);
                  handleRejectedChange(batchIndex, Number.isFinite(parsed) ? parsed : 0);
                }}
              />

              <Input
                type="number"
                size="sm"
                min={0}
                max={bRej}
                step="any"
                label={`Damaged (${line.unit})`}
                disabled={isSubmitting || bRej <= 0}
                value={bDmg}
                error={bErr?.damagedQuantity?.message}
                onChange={(e) => {
                  const parsed = Number(e.target.value || 0);
                  handleDamagedChange(batchIndex, Number.isFinite(parsed) ? parsed : 0);
                }}
              />

              {batches.length > 1 && (
                <div className="flex items-end pb-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Remove batch ${batchIndex + 1}`}
                    onClick={() => onRemoveBatch(batchIndex)}
                    disabled={isSubmitting}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </div>
              )}
            </div>

            {isExpired && (
              <div className="sp-receive-batch-expired-banner">
                <span>
                  Expired date entered: expired goods cannot enter accepted inventory and must be
                  fully rejected.
                </span>
                {bAcc > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => handleRejectExpiredFull(batchIndex)}
                    disabled={isSubmitting}
                  >
                    Reject Full Qty
                  </Button>
                )}
              </div>
            )}

            {bRej > 0 && (
              <Input
                size="sm"
                label="Rejection Reason *"
                placeholder="e.g. Torn bags / moisture damage / expired on delivery"
                disabled={isSubmitting}
                value={batch.rejectionReason}
                error={bErr?.rejectionReason?.message}
                onChange={(e) =>
                  onBatchChange(batchIndex, { rejectionReason: e.target.value })
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
