import { z } from 'zod';

export const buyerPaymentSchema = z.object({
  amount: z.coerce.number().positive('Enter an amount greater than zero.'),
  paymentDate: z.string().min(1, 'Payment date is required.'),
  paymentMethod: z.enum(['BankTransfer', 'Upi', 'Cash']),
  referenceNumber: z.string().trim().max(100, 'Reference can be at most 100 characters.').optional().or(z.literal('')),
  notes: z.string().trim().max(500, 'Notes can be at most 500 characters.').optional().or(z.literal('')),
  salesOrderId: z.string().optional().or(z.literal('')),
});
