import type { PaymentMethod } from '../types/procurement.types';

export const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string; hint: string }> = [
  {
    value: 'FarmerWallet',
    label: 'Farmer wallet',
    hint: 'Credited to the farmer wallet automatically on approval.',
  },
  {
    value: 'Cash',
    label: 'Cash',
    hint: 'Cash settlement is recorded separately after approval.',
  },
  {
    value: 'BankTransfer',
    label: 'Bank transfer',
    hint: 'Bank transfer with UTR and proof is recorded after approval.',
  },
];
