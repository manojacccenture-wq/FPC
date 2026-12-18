import { describe, expect, it } from 'vitest';
import { computeInclusiveLineTaxBreakdown, computeLineTaxBreakdown } from '../../../shared/utils/tax';
import {
  buildFarmerPurchaseFingerprint,
  clearFarmerPurchaseIdempotencyKey,
  computeInclusiveCartTotals,
  farmerBatchSummary,
  formatFarmerSalePaymentMethod,
  getOrCreateFarmerPurchaseIdempotencyKey,
} from './farmerPurchase.utils';
import {
  cancelFarmerPurchaseSchema,
  confirmFarmerRefundSchema,
  farmerPurchaseCreateSchema,
  farmerSellingPriceSchema,
  productApprovalSchema,
} from '../schemas/farmerPurchase.schema';
import farmerPurchaseCartReducer, {
  addFarmerCartItem,
  clearFarmerCart,
  decrementFarmerCartItem,
  incrementFarmerCartItem,
  removeFarmerCartItem,
  setFarmerCartItemQuantity,
} from '../store/farmerPurchaseCartSlice';
import {
  clearFarmerScopedCart,
  readFarmerScopedCart,
  writeFarmerScopedCart,
} from '../store/farmerPurchaseCartPersistence';
import type { FarmerCartItemState, FarmerPurchaseDocumentDto, FarmerPurchaseReversalVoucherDto } from '../types/farmerPurchase.types';
import {
  mapFarmerPurchaseDocumentToReceipt,
  mapFarmerReversalVoucherToReceipt,
} from './farmerPurchaseReceiptModel';

const cartItem: Omit<FarmerCartItemState, 'quantity'> = {
  productId: 'p1',
  name: 'Urea 45kg',
  sku: 'U001',
  category: 'Fertilizer',
  packDescription: '45 kg bag',
  unit: 'Bag',
  unitPrice: 118,
  gstPercentage: 18,
  gstConfigured: true,
  cgstRatePercent: 9,
  sgstRatePercent: 9,
  igstRatePercent: 18,
  supplyType: 'IntraState',
  availableQuantity: 3,
};

describe('farmer purchase GST-inclusive totals', () => {
  it('extracts included GST and reconciles taxable + GST == line total', () => {
    const result = computeInclusiveLineTaxBreakdown({
      quantity: 2,
      unitPrice: 118,
      cgstRatePercent: 9,
      sgstRatePercent: 9,
      igstRatePercent: 18,
      supplyType: 'IntraState',
    });
    expect(result.lineTotalAmount).toBe(236);
    expect(result.totalGstAmount).toBe(36);
    expect(result.taxableAmount).toBe(200);
    expect(result.cgstAmount).toBe(18);
    expect(result.sgstAmount).toBe(18);
    expect(result.taxableAmount + result.totalGstAmount).toBe(result.lineTotalAmount);
  });

  it('keeps existing exclusive ComputeLineTax flow unchanged', () => {
    const result = computeLineTaxBreakdown({
      quantity: 2,
      unitPrice: 100,
      cgstRatePercent: 9,
      sgstRatePercent: 9,
      igstRatePercent: 18,
      supplyType: 'IntraState',
    });
    expect(result.taxableAmount).toBe(200);
    expect(result.totalGstAmount).toBe(36);
    expect(result.lineTotalAmount).toBe(236);
  });

  it('treats unconfigured tax as zero GST with taxable equal to total', () => {
    const result = computeInclusiveLineTaxBreakdown({
      quantity: 1,
      unitPrice: 100,
      cgstRatePercent: 0,
      sgstRatePercent: 0,
      igstRatePercent: 0,
      supplyType: 'IntraState',
      taxConfigured: false,
    });
    expect(result.totalGstAmount).toBe(0);
    expect(result.taxableAmount).toBe(100);
  });

  it('computes totals from cart items', () => {
    const totals = computeInclusiveCartTotals([{ ...cartItem, quantity: 2 }]);
    expect(totals.totalItems).toBe(1);
    expect(totals.totalUnits).toBe(2);
    expect(totals.grandTotalAmount).toBe(236);
    expect(totals.totalGstAmount).toBe(36);
    expect(totals.lines[0].lineTotalAmount).toBe(236);
  });

  it('formats FEFO multi-batch summary with expiry', () => {
    const summary = farmerBatchSummary([
      { batchNumber: 'U001', allocatedQuantity: 40, expiryDate: '2027-01-31' },
      { batchNumber: 'U002', allocatedQuantity: 10, expiryDate: '2027-06-30' },
    ]);
    expect(summary).toContain('U001 · 40');
    expect(summary).toContain('U002 · 10');
    expect(summary).toContain('+');
  });

  it('formats payment method labels', () => {
    expect(formatFarmerSalePaymentMethod('FarmerWallet')).toBe('Farmer Wallet');
    expect(formatFarmerSalePaymentMethod('Upi')).toBe('UPI');
    expect(formatFarmerSalePaymentMethod('Cash')).toBe('Cash');
  });
});

describe('farmer cart slice (BC-03 whole-number bounds)', () => {
  const base = farmerPurchaseCartReducer(undefined, { type: 'init' });

  it('adds integer quantity clamped to available stock floor', () => {
    const state = farmerPurchaseCartReducer(
      base,
      addFarmerCartItem({ ...cartItem, availableQuantity: 2.9 })
    );
    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(1);
    const incremented = farmerPurchaseCartReducer(state, incrementFarmerCartItem('p1'));
    expect(incremented.items[0].quantity).toBe(2);
    const over = farmerPurchaseCartReducer(incremented, incrementFarmerCartItem('p1'));
    expect(over.items[0].quantity).toBe(2);
    expect(Number.isInteger(over.items[0].quantity)).toBe(true);
  });

  it('ignores add when no available stock and removes at zero', () => {
    const emptyStock = farmerPurchaseCartReducer(
      base,
      addFarmerCartItem({ ...cartItem, availableQuantity: 0 })
    );
    expect(emptyStock.items).toHaveLength(0);

    const added = farmerPurchaseCartReducer(base, addFarmerCartItem(cartItem));
    const decremented = farmerPurchaseCartReducer(added, decrementFarmerCartItem('p1'));
    expect(decremented.items).toHaveLength(0);
  });

  it('clamps fractional set quantity and removes on zero', () => {
    const added = farmerPurchaseCartReducer(base, addFarmerCartItem(cartItem));
    const set = farmerPurchaseCartReducer(
      added,
      setFarmerCartItemQuantity({ productId: 'p1', quantity: 2.8 })
    );
    expect(set.items[0].quantity).toBe(2);
    const zero = farmerPurchaseCartReducer(
      set,
      setFarmerCartItemQuantity({ productId: 'p1', quantity: 0 })
    );
    expect(zero.items).toHaveLength(0);
  });

  it('removes and clears items', () => {
    const state = farmerPurchaseCartReducer(base, addFarmerCartItem(cartItem));
    expect(farmerPurchaseCartReducer(state, removeFarmerCartItem('p1')).items).toHaveLength(0);
    expect(farmerPurchaseCartReducer(state, clearFarmerCart()).items).toHaveLength(0);
  });
});

describe('farmer cart persistence scoped by FPC and user', () => {
  it('stores and reads only for matching FPC + user scope', () => {
    clearFarmerScopedCart();
    writeFarmerScopedCart('fpc-1', 'user-1', [{ ...cartItem, quantity: 2 }]);
    expect(readFarmerScopedCart('fpc-1', 'user-1')).toHaveLength(1);
    expect(readFarmerScopedCart('fpc-2', 'user-1')).toHaveLength(0);
    expect(readFarmerScopedCart('fpc-1', 'user-2')).toHaveLength(0);
    clearFarmerScopedCart('fpc-1', 'user-1');
    expect(readFarmerScopedCart('fpc-1', 'user-1')).toHaveLength(0);
  });
});

describe('farmer purchase Zod schemas', () => {
  it('accepts valid create payload and rejects fractional quantity or missing UPI reference', () => {
    const valid = farmerPurchaseCreateSchema.safeParse({
      farmerId: 'f1',
      storeId: 's1',
      paymentMethod: 'Cash',
      remarks: '',
      lines: [{ inputProductId: 'p1', quantity: 2, unit: 'Bag' }],
    });
    expect(valid.success).toBe(true);

    expect(
      farmerPurchaseCreateSchema.safeParse({
        farmerId: 'f1',
        storeId: 's1',
        paymentMethod: 'Cash',
        lines: [{ inputProductId: 'p1', quantity: 1.5, unit: 'Bag' }],
      }).success
    ).toBe(false);

    expect(
      farmerPurchaseCreateSchema.safeParse({
        farmerId: 'f1',
        storeId: 's1',
        paymentMethod: 'Upi',
        upiReference: '',
        lines: [{ inputProductId: 'p1', quantity: 1, unit: 'Bag' }],
      }).success
    ).toBe(false);
  });

  it('validates partial return inspection sums and immediate refund reference', () => {
    expect(
      cancelFarmerPurchaseSchema.safeParse({
        reversalType: 'Partial',
        reason: 'Farmer returned damaged stock',
        lines: [
          {
            lineId: 'l1',
            returnQty: 5,
            saleableQty: 3,
            damagedQty: 2,
            condition: 'DamagedOrUnsaleable',
          },
        ],
      }).success
    ).toBe(true);

    expect(
      cancelFarmerPurchaseSchema.safeParse({
        reversalType: 'Partial',
        reason: 'Farmer returned damaged stock',
        lines: [{ lineId: 'l1', returnQty: 5, saleableQty: 3, damagedQty: 1 }],
      }).success
    ).toBe(false);

    expect(
      cancelFarmerPurchaseSchema.safeParse({
        reversalType: 'Full',
        reason: 'Duplicate issue',
        confirmImmediateRefund: true,
        refundReference: '',
      }).success
    ).toBe(false);
  });

  it('requires refund reference, valid pricing method fields and approval reason where mandatory', () => {
    expect(confirmFarmerRefundSchema.safeParse({ refundReference: '' }).success).toBe(false);
    expect(confirmFarmerRefundSchema.safeParse({ refundReference: 'UTR-123' }).success).toBe(true);
    expect(
      farmerSellingPriceSchema.safeParse({
        pricingMethod: 'Manual',
        manualInclusivePrice: 118,
      }).success
    ).toBe(true);
    expect(
      farmerSellingPriceSchema.safeParse({
        pricingMethod: 'MarginPercentage',
        benchmarkCostPrice: 100,
        marginPercent: 10,
      }).success
    ).toBe(true);
    expect(
      farmerSellingPriceSchema.safeParse({
        pricingMethod: 'MarginPercentage',
        benchmarkCostPrice: 100,
      }).success
    ).toBe(false);
    expect(productApprovalSchema.safeParse({ toStatus: 'Rejected', reason: '' }).success).toBe(false);
    expect(productApprovalSchema.safeParse({ toStatus: 'Revoked', reason: 'Expired' }).success).toBe(true);
  });
});

describe('farmer idempotency fingerprinting', () => {
  it('reuses key for unchanged payload and regenerates for changed payload', () => {
    const scope = 'test:create';
    clearFarmerPurchaseIdempotencyKey(scope);
    const first = buildFarmerPurchaseFingerprint({ cart: 'a', farmerId: 'f1' });
    const key1 = getOrCreateFarmerPurchaseIdempotencyKey(scope, first);
    const key2 = getOrCreateFarmerPurchaseIdempotencyKey(scope, first);
    expect(key1).toBe(key2);
    const changed = buildFarmerPurchaseFingerprint({ cart: 'a', farmerId: 'f2' });
    const key3 = getOrCreateFarmerPurchaseIdempotencyKey(scope, changed);
    expect(key3).not.toBe(key1);
    clearFarmerPurchaseIdempotencyKey(scope);
  });
});

describe('FIR / RV receipt mappers', () => {
  const farmer = {
    id: 'f1',
    memberCode: 'F001',
    fullName: 'Ramesh Kumar',
    mobileNumber: '9876543210',
    village: 'Rampur',
    district: 'Patna',
    state: 'Bihar',
    address: 'Village Rampur',
  };
  const store = {
    id: 's1',
    code: 'ST01',
    name: 'Main Store',
    address: 'Main Road',
    managerName: 'Suresh',
    contactPhone: '9999999999',
  };
  const seller = {
    fpcName: 'Kisan FPC',
    registeredOffice: 'Patna',
    cin: 'U01100BR2020PTC000001',
    gstin: '10ABCDE1234F1Z5',
    pan: 'ABCDE1234F',
    email: 'fpc@example.com',
    phone: '9999999999',
  };

  it('maps farmer issue document preserving multi-batch allocation and inclusive tax', () => {
    const doc: FarmerPurchaseDocumentDto = {
      documentTitle: 'FARMER ISSUE RECEIPT',
      seller,
      purchase: {
        id: 'fp1',
        transactionNumber: 'FI-2026-27-0001',
        receiptNumber: 'FIR-2026-27-0001',
        financialYear: '2026-27',
        transactionDate: '2026-12-18',
        issuedAtUtc: '2026-12-18T10:00:00Z',
        status: 'Issued',
        paymentStatus: 'Recorded',
        paymentMethod: 'Cash',
        paymentReference: null,
        subtotalAmount: 500,
        gstAmount: 90,
        grandTotalAmount: 590,
        grandTotalInWords: 'Rupees Five Hundred Ninety Only',
        remarks: null,
        hasUnconfiguredTaxWarning: false,
        supplyType: 'IntraState',
        farmer,
        store,
        issuedBy: { userId: 'u1', displayName: 'Admin' },
        lines: [
          {
            id: 'l1',
            inputProductId: 'p1',
            productName: 'Urea 45kg',
            sku: 'U001',
            category: 'Fertilizer',
            packDescription: '45 kg bag',
            quantity: 5,
            unit: 'Bag',
            unitPrice: 100,
            gstRatePercent: 18,
            gstConfigured: true,
            cgstRatePercent: 9,
            cgstAmount: 45,
            sgstRatePercent: 9,
            sgstAmount: 45,
            igstRatePercent: 0,
            igstAmount: 0,
            taxableAmount: 500,
            gstAmount: 90,
            lineTotalAmount: 590,
            displayOrder: 1,
            inclusiveUnitPrice: 118,
            returnedQuantity: 0,
            batchAllocations: [
              {
                id: 'a1',
                storeInputBatchId: 'b1',
                batchNumber: 'U001',
                expiryDate: '2027-01-31',
                allocatedQuantity: 4,
                returnedQuantity: 0,
                remainingReturnableQuantity: 4,
              },
              {
                id: 'a2',
                storeInputBatchId: 'b2',
                batchNumber: 'U002',
                expiryDate: '2027-06-30',
                allocatedQuantity: 1,
                returnedQuantity: 0,
                remainingReturnableQuantity: 1,
              },
            ],
          },
        ],
        payment: null,
        walletOpeningBalance: 0,
        walletDebitAmount: 0,
        walletClosingBalance: 0,
        reversedSubtotalAmount: 0,
        reversedGstAmount: 0,
        reversedTotalAmount: 0,
        cancelledAtUtc: null,
        lastReversedAtUtc: null,
        cancellationWindowEndsAtUtc: '2026-12-19T10:00:00Z',
        canCancel: true,
        reversals: [],
      },
    };
    const receipt = mapFarmerPurchaseDocumentToReceipt(doc);
    expect(receipt.header.documentNumber).toBe('FIR-2026-27-0001');
    expect(receipt.header.documentTitle).toBe('FARMER ISSUE RECEIPT');
    expect(receipt.lines[0].descriptionMeta).toContain('U001 · 4');
    expect(receipt.lines[0].descriptionMeta).toContain('U002 · 1');
    expect(receipt.lines[0].unitRate).toBe(118);
    expect(receipt.summary.grandTotalAmount).toBe(590);
  });

  it('maps separate reversal voucher with refund and batch restoration details', () => {
    const voucher: FarmerPurchaseReversalVoucherDto = {
      documentTitle: 'FARMER ISSUE REVERSAL VOUCHER',
      seller,
      reversal: {
        id: 'r1',
        farmerPurchaseId: 'fp1',
        reversalNumber: 'RV-2026-27-0001',
        financialYear: '2026-27',
        reversalType: 'Partial',
        reversedAtUtc: '2026-12-18T11:00:00Z',
        reversedByUserId: 'u1',
        reversedByDisplayName: 'Admin',
        reason: 'Farmer returned one bag',
        reversedSubtotalAmount: 100,
        reversedGstAmount: 18,
        reversedTotalAmount: 118,
        reversedTotalInWords: 'Rupees One Hundred Eighteen Only',
        paymentMethod: 'Cash',
        walletOpeningBalance: 0,
        walletCreditAmount: 0,
        walletClosingBalance: 0,
        refundStatus: 'PendingRefund',
        refundMethod: 'Cash',
        refundAmount: 118,
        refundReference: null,
        refundedAtUtc: null,
        refundProcessedByUserId: null,
        refundRemarks: null,
        transactionNumber: 'FI-2026-27-0001',
        receiptNumber: 'FIR-2026-27-0001',
        transactionDate: '2026-12-18',
        issuedAtUtc: '2026-12-18T10:00:00Z',
        purchaseStatus: 'PartiallyCancelled',
        farmer,
        store,
        lines: [
          {
            id: 'rl1',
            farmerPurchaseLineId: 'l1',
            productName: 'Urea 45kg',
            sku: 'U001',
            category: 'Fertilizer',
            packDescription: '45 kg bag',
            unit: 'Bag',
            quantity: 1,
            inclusiveUnitPrice: 118,
            unitPrice: 100,
            gstRatePercent: 18,
            gstConfigured: true,
            cgstRatePercent: 9,
            cgstAmount: 9,
            sgstRatePercent: 9,
            sgstAmount: 9,
            igstRatePercent: 0,
            igstAmount: 0,
            taxableAmount: 100,
            gstAmount: 18,
            lineTotalAmount: 118,
            saleableReturnedQuantity: 1,
            damagedOrUnsaleableQuantity: 0,
            restockCondition: 'Saleable',
            inspectionNotes: null,
            displayOrder: 1,
            batchAllocations: [
              {
                id: 'rba1',
                farmerPurchaseLineBatchAllocationId: 'a1',
                storeInputBatchId: 'b1',
                batchNumber: 'U001',
                expiryDate: '2027-01-31',
                returnedQuantity: 1,
                saleableReturnedQuantity: 1,
                damagedOrUnsaleableQuantity: 0,
                restoredToBatchQuantity: 1,
              },
            ],
          },
        ],
      },
    };
    const receipt = mapFarmerReversalVoucherToReceipt(voucher);
    expect(receipt.header.documentNumber).toBe('RV-2026-27-0001');
    expect(receipt.header.documentTitle).toBe('FARMER ISSUE REVERSAL VOUCHER');
    expect(receipt.lines[0].descriptionMeta).toContain('U001 (1 Bag)');
    expect(receipt.summary.grandTotalAmount).toBe(118);
  });
});
