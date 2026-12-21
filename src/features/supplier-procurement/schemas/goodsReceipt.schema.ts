import { z } from 'zod';
import { getStartOfToday, isPastDate, parseDateString } from '../../../shared/utils/date';

const roundQty3 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 1000) / 1000;

export const goodsReceiptBatchSchema = z.object({
  batchNumber: z
    .string()
    .trim()
    .max(80, 'Batch number must be 80 characters or fewer.'),
  expiryDate: z.string().trim(),
  manufacturingDate: z.string().trim(),
  receivedQuantity: z
    .number({ message: 'Enter a valid batch quantity.' })
    .finite('Enter a valid batch quantity.')
    .min(0, 'Batch quantity cannot be negative.'),
  acceptedQuantity: z
    .number({ message: 'Enter a valid accepted quantity.' })
    .finite('Enter a valid accepted quantity.')
    .min(0, 'Accepted quantity cannot be negative.'),
  rejectedQuantity: z
    .number({ message: 'Enter a valid rejected quantity.' })
    .finite('Enter a valid rejected quantity.')
    .min(0, 'Rejected quantity cannot be negative.'),
  damagedQuantity: z
    .number({ message: 'Enter a valid damaged quantity.' })
    .finite('Enter a valid damaged quantity.')
    .min(0, 'Damaged quantity cannot be negative.'),
  rejectionReason: z
    .string()
    .trim()
    .max(500, 'Rejection reason must be 500 characters or fewer.'),
});

export type GoodsReceiptBatchFormValues = z.infer<typeof goodsReceiptBatchSchema>;

export const goodsReceiptSchema = z
  .object({
    deliveryChallanNumber: z
      .string()
      .trim()
      .min(1, 'Delivery challan / invoice number is required.')
      .max(64, 'Delivery challan / invoice number must be 64 characters or fewer.'),
    receivingOfficer: z
      .string()
      .trim()
      .max(150, 'Receiving officer must be 150 characters or fewer.'),
    inspectorName: z
      .string()
      .trim()
      .max(150, 'Inspector name must be 150 characters or fewer.'),
    inspectionNotes: z
      .string()
      .trim()
      .max(500, 'Inspection notes must be 500 characters or fewer.'),
    lines: z
      .array(
        z.object({
          purchaseOrderLineId: z.string(),
          isBatchTracked: z.boolean(),
          isExpiryTracked: z.boolean(),
          isManufacturingDateTracked: z.boolean(),
          receivingNow: z
            .number({ message: 'Enter a valid receiving quantity.' })
            .finite('Enter a valid receiving quantity.')
            .min(0, 'Receiving quantity cannot be negative.'),
          batches: z.array(goodsReceiptBatchSchema),
        })
      )
      .min(1, 'At least one receiving line is required.'),
  })
  .superRefine((values, ctx) => {
    const hasPositive = values.lines.some((line) => line.receivingNow > 0);
    if (!hasPositive) {
      ctx.addIssue({
        code: 'custom',
        path: ['lines'],
        message: 'Enter a receiving quantity greater than zero for at least one line.',
      });
    }

    const todayStart = getStartOfToday();

    values.lines.forEach((line, lineIndex) => {
      const rec = roundQty3(line.receivingNow);
      if (rec <= 0) return;

      if (!line.batches || line.batches.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', lineIndex, 'batches'],
          message: 'At least one batch / inspection entry is required.',
        });
        return;
      }

      if (!line.isBatchTracked && line.batches.length > 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', lineIndex, 'batches'],
          message: 'Non-batch-tracked products cannot be split across multiple batches.',
        });
      }

      const seenBatchKeys = new Set<string>();
      let batchQtySum = 0;

      line.batches.forEach((batch, batchIndex) => {
        const bRec = roundQty3(batch.receivedQuantity);
        const bAcc = roundQty3(batch.acceptedQuantity);
        const bRej = roundQty3(batch.rejectedQuantity);
        const bDmg = roundQty3(batch.damagedQuantity);
        batchQtySum = roundQty3(batchQtySum + bRec);

        if (bRec <= 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'receivedQuantity'],
            message: 'Batch quantity must be greater than zero.',
          });
        }

        const trimmedBatch = batch.batchNumber.trim();
        if (line.isBatchTracked && trimmedBatch.length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'batchNumber'],
            message: 'Batch number is required.',
          });
        }

        const expiryStr = batch.expiryDate.trim();
        const expiryDateObj = expiryStr ? parseDateString(expiryStr) : null;
        if (line.isExpiryTracked && !expiryDateObj) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'expiryDate'],
            message: 'Valid expiry date is required.',
          });
        } else if (expiryStr && !expiryDateObj) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'expiryDate'],
            message: 'Enter a valid expiry date.',
          });
        }

        const mfgStr = batch.manufacturingDate.trim();
        const mfgDateObj = mfgStr ? parseDateString(mfgStr) : null;
        if (line.isManufacturingDateTracked && !mfgDateObj) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'manufacturingDate'],
            message: 'Valid manufacturing date is required.',
          });
        } else if (mfgStr && !mfgDateObj) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'manufacturingDate'],
            message: 'Enter a valid manufacturing date.',
          });
        }

        if (mfgDateObj && mfgDateObj > todayStart) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'manufacturingDate'],
            message: 'Manufacturing date cannot be in the future.',
          });
        }

        if (mfgDateObj && expiryDateObj && expiryDateObj < mfgDateObj) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'expiryDate'],
            message: 'Expiry date cannot be earlier than manufacturing date.',
          });
        }

        if (line.isBatchTracked && trimmedBatch.length > 0) {
          const dedupeKey = `${trimmedBatch.toLowerCase()}|${expiryStr.toLowerCase()}`;
          if (seenBatchKeys.has(dedupeKey)) {
            ctx.addIssue({
              code: 'custom',
              path: ['lines', lineIndex, 'batches', batchIndex, 'batchNumber'],
              message: 'Duplicate batch and expiry date on this line.',
            });
          } else {
            seenBatchKeys.add(dedupeKey);
          }
        }

        if (roundQty3(bAcc + bRej) !== bRec) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'acceptedQuantity'],
            message: 'Accepted + Rejected must equal Batch Qty.',
          });
        }

        if (bDmg > bRej + 0.0001) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'damagedQuantity'],
            message: 'Damaged quantity cannot exceed Rejected quantity.',
          });
        }

        if (bRej > 0 && batch.rejectionReason.trim().length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'rejectionReason'],
            message: 'Rejection reason is required when rejecting quantity.',
          });
        }

        // BD-04: Expired stock cannot enter accepted inventory; full rejection required.
        if (expiryDateObj && isPastDate(expiryDateObj, true) && bAcc > 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', lineIndex, 'batches', batchIndex, 'acceptedQuantity'],
            message: 'Expired goods cannot enter accepted stock. Reject full quantity.',
          });
        }
      });

      if (batchQtySum !== rec) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', lineIndex, 'batches'],
          message: `Batch quantities total (${batchQtySum}) must match Receiving Now (${rec}).`,
        });
      }
    });
  });

export type GoodsReceiptFormValues = z.infer<typeof goodsReceiptSchema>;
