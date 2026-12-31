import { formatIndianNumber } from '../../../shared/utils/money';
import { STOCK_TRANSFER_RULES } from '../constants/stockTransferRules';
import type { StockTransferFormState } from '../types/inventory.types';

export function validateTransferInformation(form: StockTransferFormState): string | null {
  if (!form.fromStoreId || !form.toStoreId) {
    return 'Select both source and destination godowns.';
  }
  if (form.fromStoreId === form.toStoreId) {
    return 'Source and destination godowns must be different.';
  }
  if (
    form.transferPurpose === 'QuarantineDisposal' &&
    form.expiredExceptionReason.trim().length < STOCK_TRANSFER_RULES.minQuarantineReason
  ) {
    return `Quarantine disposal requires a reason of at least ${STOCK_TRANSFER_RULES.minQuarantineReason} characters.`;
  }
  return null;
}

export function validateTransferItem(form: StockTransferFormState): string | null {
  if (!form.itemRefId) {
    return `Select the ${form.stockDomain === 'Produce' ? 'commodity' : 'farmer product'} to transfer.`;
  }
  const quantity = Number(form.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 'Enter a transfer quantity greater than zero.';
  }
  if (quantity > STOCK_TRANSFER_RULES.maxQuantity) {
    return `Transfer quantity cannot exceed ${formatIndianNumber(STOCK_TRANSFER_RULES.maxQuantity, 3)}.`;
  }
  return null;
}

export function validateActionReason(value: string, actionLabel: string): string | null {
  if (value.trim().length < STOCK_TRANSFER_RULES.minActionReason) {
    return `Enter a ${actionLabel} reason of at least ${STOCK_TRANSFER_RULES.minActionReason} characters.`;
  }
  return null;
}

export function validateGovernanceReason(value: string): string | null {
  if (value.trim().length < STOCK_TRANSFER_RULES.minGovernanceReason) {
    return `Enabling single-administrator self-approval requires at least ${STOCK_TRANSFER_RULES.minGovernanceReason} characters.`;
  }
  return null;
}

export function validateSelfApprovalJustification(value: string): string | null {
  if (value.trim().length < STOCK_TRANSFER_RULES.minGovernanceReason) {
    return `Enter a self-approval justification of at least ${STOCK_TRANSFER_RULES.minGovernanceReason} characters.`;
  }
  return null;
}

export function validateReversalQuantity(
  value: string,
  maxQuantity: number,
  unit: string
): string | null {
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 'Enter a reversal quantity greater than zero.';
  }
  if (quantity > maxQuantity) {
    return `Maximum reversible quantity is ${maxQuantity} ${unit}.`;
  }
  return null;
}
