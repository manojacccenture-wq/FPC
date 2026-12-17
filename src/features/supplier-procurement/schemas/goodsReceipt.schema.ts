import { z } from 'zod';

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
            .finite('Enter a valid receiving quantity.'),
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
  });

export type GoodsReceiptFormValues = z.infer<typeof goodsReceiptSchema>;
