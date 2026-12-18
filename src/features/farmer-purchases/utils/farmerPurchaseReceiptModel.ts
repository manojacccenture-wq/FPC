import type { FarmerDocumentLetterhead } from '../../farmers/types/farmerRegistrationDocument.types';
import type {
  ReceiptLineItemModel,
  ReceiptNoteModel,
  ReceiptPartyModel,
  TransactionReceiptModel,
} from '../../../shared/components/receipt';
import type {
  FarmerPurchaseDocumentDto,
  FarmerPurchaseFarmerDto,
  FarmerPurchaseReversalVoucherDto,
  FarmerPurchaseStoreDto,
} from '../types/farmerPurchase.types';
import { INPUT_CATEGORY_LABELS } from '../../supplier-procurement/constants/catalogueCategories';
import {
  displayIsoDate,
  farmerBatchSummary,
  farmerSaleStatusCode,
  farmerSaleStatusLabel,
  formatFarmerSalePaymentMethod,
  formatUnitQuantity,
} from './farmerPurchase.utils';

const TERMS: ReadonlyArray<string> = [
  '1. Goods are issued against the recorded farmer purchase transaction.',
  '2. Retain this receipt for all cancellation and return requests within 24 hours.',
  '3. Returned saleable stock is restored to store batch balances after inspection.',
];

function registrationLine(seller: FarmerPurchaseDocumentDto['seller']): string {
  return `CIN: ${seller.cin || '—'} | GSTIN: ${seller.gstin || '—'} | PAN: ${seller.pan || '—'}`;
}

function farmerParty(farmer: FarmerPurchaseFarmerDto): ReceiptPartyModel {
  return {
    title: 'FARMER / RECIPIENT',
    name: farmer.fullName || '—',
    fields: [
      { label: 'Member Code', value: farmer.memberCode || '—' },
      { label: 'Mobile', value: farmer.mobileNumber || '—' },
      { label: 'Village', value: farmer.village || '—' },
      { label: 'District / State', value: [farmer.district, farmer.state].filter(Boolean).join(', ') || '—' },
      { label: 'Address', value: farmer.address || '—' },
    ],
  };
}

function storeParty(store: FarmerPurchaseStoreDto, footer?: string | null): ReceiptPartyModel {
  return {
    title: 'ISSUING STORE',
    name: store.name || '—',
    fields: [
      { label: 'Store Code', value: store.code || '—' },
      { label: 'Address', value: store.address || '—' },
      { label: 'Store Manager', value: store.managerName || '—' },
      { label: 'Contact', value: store.contactPhone || '—' },
    ],
    footer,
  };
}

export function mapFarmerPurchaseDocumentToReceipt(
  doc: FarmerPurchaseDocumentDto,
  letterhead?: FarmerDocumentLetterhead
): TransactionReceiptModel {
  const { purchase, seller } = doc;
  const lines: ReceiptLineItemModel[] = purchase.lines
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((line) => ({
      id: line.id,
      description: line.productName,
      descriptionMeta: [line.packDescription, `Batch: ${farmerBatchSummary(line.batchAllocations)}`]
        .filter(Boolean)
        .join(' · '),
      categoryLabel: (INPUT_CATEGORY_LABELS[line.category as keyof typeof INPUT_CATEGORY_LABELS] ?? line.category)?.toUpperCase(),
      quantity: formatUnitQuantity(line.quantity, line.unit),
      quantityMeta:
        line.returnedQuantity > 0
          ? `Returned: ${formatUnitQuantity(line.returnedQuantity, line.unit)}`
          : null,
      unitRate: line.inclusiveUnitPrice,
      gstRatePercent: line.gstRatePercent,
      gstMeta: line.gstConfigured ? `GST ${line.gstRatePercent}% (incl.)` : 'GST not configured',
      gstAmount: line.gstAmount,
      totalAmount: line.lineTotalAmount,
    }));

  const notes: ReceiptNoteModel[] = [];
  if (purchase.remarks) notes.push({ title: 'Remarks', lines: [purchase.remarks] });
  if (purchase.reversals.length > 0) {
    notes.push({
      title: 'Reversal Vouchers',
      lines: purchase.reversals.map(
        (reversal) =>
          `${reversal.reversalNumber} · ${farmerSaleStatusLabel(reversal.reversalType)} · ${displayIsoDate(reversal.reversedAtUtc)} · ${reversal.reversedTotalAmount.toFixed(2)}`
      ),
    });
  }
  if (purchase.hasUnconfiguredTaxWarning) {
    notes.push({
      title: 'GST Configuration',
      lines: ['One or more products do not have active GST configuration. GST is recorded at 0%.'],
    });
  }

  return {
    header: {
      companyName: seller.fpcName || letterhead?.fpcName || '—',
      registeredOffice: seller.registeredOffice || letterhead?.addressLines?.join(', ') || null,
      registrationLine: registrationLine(seller),
      contactLine: `Email: ${seller.email || '—'} | Tel: ${seller.phone || '—'}`,
      logoUrl: letterhead?.logoUrl,
      logoInitials: letterhead?.initials,
      documentTitle: doc.documentTitle || 'FARMER ISSUE RECEIPT',
      documentNumberLabel: 'Receipt No',
      documentNumber: purchase.receiptNumber,
      dates: [
        { label: 'Transaction No', value: purchase.transactionNumber },
        { label: 'Date', value: displayIsoDate(purchase.transactionDate) },
        { label: 'Issued', value: displayIsoDate(purchase.issuedAtUtc) },
      ],
      status: farmerSaleStatusCode(purchase.status),
      statusLabel: farmerSaleStatusLabel(purchase.status),
    },
    parties: [
      farmerParty(purchase.farmer),
      storeParty(
        purchase.store,
        `Payment: ${formatFarmerSalePaymentMethod(purchase.paymentMethod)}${
          purchase.paymentReference ? ` (${purchase.paymentReference})` : ''
        }`
      ),
    ],
    lines,
    summary: {
      amountInWords: purchase.grandTotalInWords,
      notes,
      subtotalLabel: 'Taxable Subtotal',
      subtotalAmount: purchase.subtotalAmount,
      gstLabel: 'Included GST',
      totalGstAmount: purchase.gstAmount,
      grandTotalLabel: 'Grand Total (incl. GST)',
      grandTotalAmount: purchase.grandTotalAmount,
    },
    footer: {
      termsTitle: 'Terms & Conditions',
      terms: TERMS,
      signatoryRole: 'Issued By',
      signatoryName: purchase.issuedBy.displayName || seller.fpcName || '—',
    },
  };
}

export function mapFarmerReversalVoucherToReceipt(
  doc: FarmerPurchaseReversalVoucherDto,
  letterhead?: FarmerDocumentLetterhead
): TransactionReceiptModel {
  const { reversal, seller } = doc;
  const lines: ReceiptLineItemModel[] = reversal.lines
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((line) => ({
      id: line.id,
      description: line.productName,
      descriptionMeta: `${line.packDescription} · ${line.sku} · Restored batches: ${
        line.batchAllocations.length > 0
          ? line.batchAllocations
              .map(
                (allocation) =>
                  `${allocation.batchNumber} (${formatUnitQuantity(allocation.restoredToBatchQuantity, line.unit)})`
              )
              .join(' + ')
          : 'None'
      }`,
      categoryLabel: (INPUT_CATEGORY_LABELS[line.category as keyof typeof INPUT_CATEGORY_LABELS] ?? line.category)?.toUpperCase(),
      quantity: formatUnitQuantity(line.quantity, line.unit),
      quantityMeta: `Saleable: ${formatUnitQuantity(line.saleableReturnedQuantity, line.unit)} · Damaged: ${formatUnitQuantity(
        line.damagedOrUnsaleableQuantity,
        line.unit
      )}`,
      unitRate: line.inclusiveUnitPrice,
      gstRatePercent: line.gstRatePercent,
      gstMeta: line.gstConfigured ? `GST ${line.gstRatePercent}% (incl.)` : 'GST not configured',
      gstAmount: line.gstAmount,
      totalAmount: line.lineTotalAmount,
    }));

  const notes: ReceiptNoteModel[] = [
    {
      title: 'Original Transaction',
      lines: [`Receipt: ${reversal.receiptNumber} · Transaction: ${reversal.transactionNumber}`],
    },
    { title: 'Cancellation Reason', lines: [reversal.reason] },
    {
      title: 'Wallet / Refund',
      lines: [
        reversal.paymentMethod === 'FarmerWallet'
          ? `Wallet credit: ${reversal.walletCreditAmount.toFixed(2)} (opening ${reversal.walletOpeningBalance.toFixed(
              2
            )}, closing ${reversal.walletClosingBalance.toFixed(2)})`
          : `Refund: ${reversal.refundStatus} · Amount ${reversal.refundAmount.toFixed(2)} · Method ${
              reversal.refundMethod || '—'
            }${reversal.refundReference ? ` · Ref ${reversal.refundReference}` : ''}`,
      ],
    },
  ];

  return {
    header: {
      companyName: seller.fpcName || letterhead?.fpcName || '—',
      registeredOffice: seller.registeredOffice || letterhead?.addressLines?.join(', ') || null,
      registrationLine: registrationLine(seller),
      contactLine: `Email: ${seller.email || '—'} | Tel: ${seller.phone || '—'}`,
      logoUrl: letterhead?.logoUrl,
      logoInitials: letterhead?.initials,
      documentTitle: doc.documentTitle || 'FARMER ISSUE REVERSAL VOUCHER',
      documentNumberLabel: 'Reversal Voucher No',
      documentNumber: reversal.reversalNumber,
      dates: [
        { label: 'Original Receipt', value: reversal.receiptNumber },
        { label: 'Transaction Date', value: displayIsoDate(reversal.transactionDate) },
        { label: 'Reversed', value: displayIsoDate(reversal.reversedAtUtc) },
      ],
      status: 'reversal',
      statusLabel: reversal.reversalType === 'Full' ? 'Full Reversal' : 'Partial Reversal',
    },
    parties: [farmerParty(reversal.farmer), storeParty(reversal.store)],
    lines,
    summary: {
      amountInWords: reversal.reversedTotalInWords,
      notes,
      subtotalLabel: 'Reversed Taxable Subtotal',
      subtotalAmount: reversal.reversedSubtotalAmount,
      gstLabel: 'Reversed GST',
      totalGstAmount: reversal.reversedGstAmount,
      grandTotalLabel: 'Reversed Total',
      grandTotalAmount: reversal.reversedTotalAmount,
    },
    footer: {
      termsTitle: 'Reversal Notes',
      terms: [
        '1. This is a separate reversal voucher. The original receipt remains unchanged.',
        '2. Only saleable, non-expired returned units are restored to store batches.',
      ],
      signatoryRole: 'Reversed By',
      signatoryName: reversal.reversedByDisplayName || seller.fpcName || '—',
    },
  };
}
