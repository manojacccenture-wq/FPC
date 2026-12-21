import { z } from 'zod';
import { hasAtMostDecimals } from '../../../shared/utils/money';

export const purchaseLineSchema = z.object({
  commodityId: z.string().uuid('Select a valid produce commodity.'),
  storeId: z.string().uuid('Select a valid receiving warehouse godown.'),
  enteredQuantity: z
    .number()
    .positive('Quantity must be greater than zero.')
    .refine(
      (n) => hasAtMostDecimals(n, 3),
      'Quantity supports at most 3 decimal places.'
    ),
  enteredUnit: z.enum(['Kg', 'Quintal']),
  unitRate: z
    .number()
    .positive('Unit rate must be greater than zero.')
    .refine(
      (n) => hasAtMostDecimals(n, 4),
      'Unit rate supports at most 4 decimal places.'
    ),
});

export const producePurchaseDraftSchema = z.object({
  farmerId: z.string().uuid('Select an approved, active registered farmer.'),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid purchase date.'),
  paymentMethod: z.enum(['FarmerWallet', 'Cash', 'BankTransfer']),
  lines: z.array(purchaseLineSchema).min(1, 'At least one produce line item is required.'),
});

export const rejectVoucherSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Rejection reason must be at least 5 characters.')
    .max(500, 'Rejection reason cannot exceed 500 characters.'),
});
