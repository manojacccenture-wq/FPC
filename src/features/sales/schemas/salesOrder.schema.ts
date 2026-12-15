import { z } from 'zod';

export const salesOrderHeaderSchema = z.object({
  buyerId: z.string().min(1, 'Select an active registered buyer.'),
  dispatchStoreId: z.string().min(1, 'Select an active warehouse dispatch godown.'),
  orderDate: z.string().min(1, 'Order date is required.'),
  remarks: z.string().max(500, 'Remarks must be 500 characters or fewer.').optional().default(''),
});

export const salesLineComposerSchema = z.object({
  skuId: z.string().min(1, 'Select a produce product.'),
  quantity: z
    .number()
    .finite('Enter a valid quantity.')
    .positive('Quantity must be greater than zero.'),
  unit: z.enum(['Kg', 'Quintal']),
});
