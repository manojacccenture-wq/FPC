import type { FarmerDocumentLetterhead } from '../../farmers/types/farmerRegistrationDocument.types';
import type {
  ReceiptLineItemModel,
  ReceiptNoteModel,
  ReceiptPartyModel,
  TransactionReceiptModel,
} from '../../../shared/components/receipt';
import type { PurchaseOrderDocumentDto } from '../types/supplierProcurement.types';
import { INPUT_CATEGORY_LABELS } from '../constants/catalogueCategories';
import {
  displayIsoDate,
  formatUnitQuantity,
  purchaseOrderStatusCode,
  purchaseOrderStatusLabel,
} from './supplierProcurement.utils';

const DEFAULT_TERMS: ReadonlyArray<string> = [
  '1. Goods must conform strictly to statutory FSSAI/Seed Act specifications.',
  '2. Delivery Challan and Tax Invoice must accompany the consignment.',
  '3. Final inventory inward is subject to quality and weighment verification at destination.',
];

function buildSupplierParty(doc: PurchaseOrderDocumentDto): ReceiptPartyModel {
  const { supplier } = doc.order;
  return {
    title: 'VENDOR / SUPPLIER',
    name: supplier.name || '—',
    fields: [
      { label: 'Supplier ID', value: supplier.code || '—' },
      { label: 'GSTIN', value: supplier.gstin || '—' },
      {
        label: 'Contact',
        value: `${supplier.contactPerson || '—'}${supplier.phone ? ` (${supplier.phone})` : ''}`,
      },
      { label: 'Address', value: supplier.address || '—' },
      { label: 'Payment Terms', value: `${supplier.paymentTermsDays ?? 0} Days Net` },
    ],
  };
}

function buildDestinationParty(doc: PurchaseOrderDocumentDto): ReceiptPartyModel {
  const { store, expectedDeliveryDate } = doc.order;
  return {
    title: 'DELIVERY DESTINATION / WAREHOUSE',
    name: store.name || '—',
    fields: [
      { label: 'Store ID', value: store.code || '—' },
      { label: 'Address', value: store.address || store.location || '—' },
      {
        label: 'Store Manager',
        value: `${store.managerName || '—'}${store.contactPhone ? ` (${store.contactPhone})` : ''}`,
      },
    ],
    footer: `Expected Delivery Date: ${displayIsoDate(expectedDeliveryDate)}`,
  };
}

function buildNotes(doc: PurchaseOrderDocumentDto): ReceiptNoteModel[] {
  const notes: ReceiptNoteModel[] = [];
  if (doc.order.status === 'Cancelled' && doc.order.cancellationReason) {
    notes.push({
      title: 'Cancellation Reason',
      lines: [doc.order.cancellationReason],
    });
  }
  if (doc.order.remarks) {
    notes.push({
      title: 'Remarks / Instructions',
      lines: [doc.order.remarks],
    });
  }
  return notes;
}

function formatLineTaxMeta(line: PurchaseOrderDocumentDto['order']['lines'][number]): string | null {
  const cgst = line.cgstRatePercent ?? 0;
  const sgst = line.sgstRatePercent ?? 0;
  const igst = line.igstRatePercent ?? 0;
  if (igst > 0) {
    return `IGST ${igst}%`;
  }
  if (cgst > 0 || sgst > 0) {
    return `CGST ${cgst}% + SGST ${sgst}%`;
  }
  return null;
}

export function mapPurchaseOrderDocumentToReceipt(
  doc: PurchaseOrderDocumentDto,
  letterhead?: FarmerDocumentLetterhead
): TransactionReceiptModel {
  const { order, seller } = doc;
  const lines: ReceiptLineItemModel[] = order.lines.map((line) => ({
    id: line.id,
    description: line.productName,
    descriptionMeta: line.packDescription || `Per ${line.unit}`,
    categoryLabel:
      (INPUT_CATEGORY_LABELS[line.category] ?? line.category)?.toUpperCase() ?? line.category,
    quantity: formatUnitQuantity(line.quantity, line.unit),
    quantityMeta: `Received: ${formatUnitQuantity(line.receivedQuantity, line.unit)}`,
    unitRate: line.unitPrice,
    gstRatePercent: line.gstPercentage,
    gstMeta: formatLineTaxMeta(line),
    gstAmount: line.gstAmount,
    totalAmount: line.lineTotalAmount,
  }));

  return {
    header: {
      companyName: seller.fpcName || letterhead?.fpcName || '—',
      registeredOffice:
        seller.registeredOffice || letterhead?.addressLines?.join(', ') || null,
      registrationLine: `CIN: ${seller.cin || '—'} | GSTIN: ${seller.gstin || '—'} | PAN: ${seller.pan || '—'}`,
      contactLine: `Email: ${seller.email || '—'} | Tel: ${seller.phone || '—'}`,
      logoUrl: letterhead?.logoUrl,
      logoInitials: letterhead?.initials,
      documentTitle: doc.documentTitle || 'PURCHASE ORDER',
      documentNumberLabel: 'PO No',
      documentNumber: order.poNumber,
      dates: [{ label: 'Date', value: displayIsoDate(order.orderDate) }],
      status: purchaseOrderStatusCode(order.status),
      statusLabel: purchaseOrderStatusLabel(order.status),
    },
    parties: [buildSupplierParty(doc), buildDestinationParty(doc)],
    lines,
    summary: {
      amountInWords: order.grandTotalInWords,
      callout: order.hasUnconfiguredTaxWarning
        ? {
            tone: 'warning',
            title: 'GST configuration pending:',
            body: 'One or more products do not have an active tax configuration. GST has been recorded at 0% pending review.',
          }
        : null,
      notes: buildNotes(doc),
      subtotalLabel: 'Subtotal',
      subtotalAmount: order.subtotalAmount,
      gstLabel: 'Applicable GST',
      totalGstAmount: order.gstAmount,
      grandTotalLabel: 'Grand Total',
      grandTotalAmount: order.grandTotalAmount,
    },
    footer: {
      termsTitle: 'Terms & Conditions:',
      terms: DEFAULT_TERMS,
      signatoryRole: 'Authorized Signatory',
      signatoryName: seller.fpcName || '—',
    },
  };
}
