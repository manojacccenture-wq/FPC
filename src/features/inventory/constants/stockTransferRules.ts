export const STOCK_TRANSFER_RULES = {
  maxQuantity: 100_000_000,
  minQuantity: 0.001,
  minQuarantineReason: 15,
  minGovernanceReason: 20,
  minActionReason: 5,
  defaultPageSize: 10,
  itemPageSize: 25,
} as const;
