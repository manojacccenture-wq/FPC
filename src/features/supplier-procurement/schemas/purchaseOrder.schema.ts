import { z } from 'zod';
import { parseDateString } from '../../../shared/utils/date';

const dateStringSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((value) => parseDateString(value) !== null, `${label} must be a valid date.`);

export const purchaseOrderCheckoutSchema = z
  .object({
    supplierId: z.string(),
    storeId: z.string(),
    orderDate: dateStringSchema('Order date'),
    expectedDeliveryDate: dateStringSchema('Expected delivery date'),
    remarks: z.string().max(500, 'Remarks must be 500 characters or fewer.'),
  })
  .superRefine((values, ctx) => {
    const order = parseDateString(values.orderDate);
    const expected = parseDateString(values.expectedDeliveryDate);
    if (order && expected && expected < order) {
      ctx.addIssue({
        code: 'custom',
        path: ['expectedDeliveryDate'],
        message: 'Expected delivery date cannot be before order date.',
      });
    }
  });

export type PurchaseOrderCheckoutFormValues = z.infer<typeof purchaseOrderCheckoutSchema>;
