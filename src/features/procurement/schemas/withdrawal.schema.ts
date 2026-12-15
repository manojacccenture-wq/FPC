import { z } from 'zod';

export const withdrawalRequestSchema = z.object({
  farmerId: z.string().uuid('Valid farmer ID is required.'),
  farmerBankAccountId: z.string().uuid('Select a registered farmer bank account.'),
  amount: z
    .number()
    .positive('Withdrawal amount must be greater than zero.')
    .refine(
      (n) => Math.round(n * 100) === n * 100,
      'Withdrawal amount supports at most 2 decimal places.'
    ),
});
