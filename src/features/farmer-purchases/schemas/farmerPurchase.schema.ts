import { z } from 'zod';

const wholeQuantity = z
  .number()
  .int('Quantity must be a whole number.')
  .positive('Quantity must be greater than zero.');

export const farmerPurchaseCreateSchema = z.object({
  farmerId: z.string().min(1, 'Farmer is required.'),
  storeId: z.string().min(1, 'Store is required.'),
  paymentMethod: z.enum(['FarmerWallet', 'Cash', 'Upi']),
  upiReference: z
    .string()
    .trim()
    .max(100, 'UPI reference must be 100 characters or fewer.')
    .nullable()
    .optional(),
  remarks: z
    .string()
    .trim()
    .max(500, 'Remarks must be 500 characters or fewer.')
    .nullable()
    .optional(),
  lines: z
    .array(
      z.object({
        inputProductId: z.string().min(1),
        quantity: wholeQuantity,
        unit: z.string().optional(),
      })
    )
    .min(1, 'Add at least one product line.'),
}).superRefine((value, ctx) => {
  if (value.paymentMethod === 'Upi' && !(value.upiReference ?? '').trim()) {
    ctx.addIssue({
      code: 'custom',
      path: ['upiReference'],
      message: 'UPI reference is required for UPI payments.',
    });
  }
});

export const cancelFarmerPurchaseSchema = z
  .object({
    reversalType: z.enum(['Full', 'Partial']),
    reason: z
      .string()
      .trim()
      .min(3, 'Cancellation reason must be at least 3 characters.')
      .max(500, 'Cancellation reason must be 500 characters or fewer.'),
    lines: z
      .array(
        z.object({
          lineId: z.string().min(1),
          returnQty: z.number().positive('Return quantity must be greater than zero.'),
          saleableQty: z.number().min(0),
          damagedQty: z.number().min(0),
          condition: z.string().nullable().optional(),
          notes: z.string().trim().max(500).nullable().optional(),
        })
      )
      .nullable()
      .optional(),
    confirmImmediateRefund: z.boolean().optional(),
    refundReference: z.string().trim().max(120).nullable().optional(),
    refundRemarks: z.string().trim().max(500).nullable().optional(),
    writeOffReason: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.confirmImmediateRefund && !(value.refundReference ?? '').trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['refundReference'],
        message: 'Refund reference is required to confirm an immediate refund.',
      });
    }
    if (value.reversalType === 'Full') return;
    if (!value.lines || value.lines.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['lines'],
        message: 'Select at least one line for a partial return.',
      });
      return;
    }
    value.lines.forEach((line, index) => {
      if (Math.abs(line.saleableQty + line.damagedQty - line.returnQty) > 0.0001) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'saleableQty'],
          message: 'Saleable and damaged quantity must add up to the return quantity.',
        });
      }
    });
  });

export const confirmFarmerRefundSchema = z.object({
  refundReference: z
    .string()
    .trim()
    .min(1, 'Refund reference is required.')
    .max(120, 'Refund reference must be 120 characters or fewer.'),
  refundedAtUtc: z.string().nullable().optional(),
  refundRemarks: z.string().trim().max(500).nullable().optional(),
});

export const farmerSellingPriceSchema = z
  .object({
    storeId: z.string().nullable().optional(),
    pricingMethod: z.enum(['Manual', 'MarginPercentage']),
    manualInclusivePrice: z.number().positive().nullable().optional(),
    benchmarkCostPrice: z.number().positive().nullable().optional(),
    marginPercent: z.number().positive().max(1000).nullable().optional(),
    effectiveFromDate: z.string().nullable().optional(),
    costBasisSource: z.string().trim().max(120).nullable().optional(),
    remarks: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.pricingMethod === 'Manual') {
      if (!value.manualInclusivePrice || value.manualInclusivePrice <= 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualInclusivePrice'],
          message: 'Manual GST-inclusive price must be greater than zero.',
        });
      }
    } else {
      if (!value.benchmarkCostPrice || value.benchmarkCostPrice <= 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['benchmarkCostPrice'],
          message: 'Benchmark cost price must be greater than zero.',
        });
      }
      if (!value.marginPercent || value.marginPercent <= 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['marginPercent'],
          message: 'Margin percentage must be greater than zero.',
        });
      }
    }
  });

export const productApprovalSchema = z
  .object({
    toStatus: z.enum(['Approved', 'Rejected', 'Revoked']),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.toStatus === 'Rejected' || value.toStatus === 'Revoked') && !(value.reason ?? '').trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'A reason is required when rejecting or revoking a product.',
      });
    }
  });
