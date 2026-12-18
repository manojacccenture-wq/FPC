import { z } from 'zod';

const roundQty3 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 1000) / 1000;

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
          receivingNow: z
            .number({ message: 'Enter a valid receiving quantity.' })
            .finite('Enter a valid receiving quantity.')
            .min(0, 'Receiving quantity cannot be negative.'),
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

    values.lines.forEach((line, index) => {
      const rec = roundQty3(line.receivingNow);
      const acc = roundQty3(line.acceptedQuantity);
      const rej = roundQty3(line.rejectedQuantity);
      const dmg = roundQty3(line.damagedQuantity);

      if (roundQty3(acc + rej) !== rec) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'acceptedQuantity'],
          message: 'Accepted + Rejected must equal Receiving Now.',
        });
      }
      if (dmg > rej + 0.0001) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'damagedQuantity'],
          message: 'Damaged quantity cannot exceed Rejected quantity.',
        });
      }
      if (rej > 0 && line.rejectionReason.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'rejectionReason'],
          message: 'Rejection reason is required when rejecting quantity.',
        });
      }
    });
  });

export type GoodsReceiptFormValues = z.infer<typeof goodsReceiptSchema>;
