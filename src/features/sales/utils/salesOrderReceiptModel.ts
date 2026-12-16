import type { FarmerDocumentLetterhead } from '../../farmers/types/farmerRegistrationDocument.types';
import type {
  ReceiptLineItemModel,
  ReceiptNoteModel,
  ReceiptPartyModel,
  TransactionReceiptModel,
} from '../../../shared/components/receipt';
import { formatDateToDMY } from '../../../shared/utils/date';
import { formatIndianCurrency } from '../../../shared/utils/money';
import { formatQuantity } from '../../../shared/utils/units';
import type { SalesDocumentDto } from '../types/sales.types';

function displayStatus(status: string): string {
  return status === 'PendingDelivery' ? 'Pending Delivery' : status;
}

function buildParties(doc: SalesDocumentDto): ReceiptPartyModel[] {
  const { order, seller } = doc;

  return [
    {
      title: 'Seller / Supplier (FPC)',
      name: seller.fpcName || '—',
      fields: [
        { label: 'CIN', value: seller.cin || '—' },
        { label: 'GSTIN', value: seller.gstin || '—' },
        {
          label: 'Contact',
          value: `${seller.email || '—'} · ${seller.phone || '—'}`,
        },
        { label: 'Direction', value: 'Dispatch · OUTWARD', strong: true },
      ],
    },
    {
      title: 'Buyer / Customer (Registered Buyer)',
      name: order.buyerNameSnapshot || '—',
      fields: [
        { label: 'Buyer Code', value: order.buyerCodeSnapshot || '—', strong: true },
        { label: 'Address', value: order.buyerAddressSnapshot || '—' },
        { label: 'Business Type', value: order.buyerBusinessTypeSnapshot || '—' },
        { label: 'GSTIN', value: order.buyerGstinSnapshot || '—' },
        {
          label: 'Contact',
          value: `${order.buyerContactPersonSnapshot || '—'} (${order.buyerMobileSnapshot || '—'})`,
        },
        {
          label: 'Credit Limit',
          value: `${formatIndianCurrency(order.buyerCreditLimitSnapshot)} (Payment: ${order.paymentTermsDays} days)`,
        },
        { label: 'Buyer Reference', value: order.buyerReference || '—' },
        {
          label: 'Dispatch Godown',
          value: `${order.dispatchStoreNameSnapshot || '—'}${
            order.dispatchStoreCodeSnapshot ? ` (${order.dispatchStoreCodeSnapshot})` : ''
          }`,
        },
      ],
    },
  ];
}

function buildNotes(doc: SalesDocumentDto): ReceiptNoteModel[] {
  const { order } = doc;
  const notes: ReceiptNoteModel[] = [];
  const reservation = doc.stockReservations;

  if (reservation) {
    const reservationLines = reservation.lines ?? [];
    const lines: string[] = [
      `Dispatch godown: ${reservation.storeName || order.dispatchStoreNameSnapshot || '—'}`,
      `Active reservations: ${reservation.activeReservationCount} · Reserved quantity: ${formatQuantity(
        reservation.activeReservedQuantityKg,
        'Kg'
      )}`,
    ];

    if (reservationLines.length === 0) {
      lines.push('No persisted stock reservation lines are recorded for this order.');
    } else {
      for (const line of reservationLines) {
        lines.push(
          `${line.productName || '—'}${line.sku ? ` (${line.sku})` : ''} — ${formatQuantity(
            line.reservedQuantityKg,
            'Kg'
          )} (${line.status})`
        );
      }
    }

    notes.push({ title: 'Stock Reservation', lines });
  }

  if (order.remarks) {
    notes.push({ title: 'Remarks / Instructions', lines: [order.remarks] });
  }

  return notes;
}

export function mapSalesOrderDocumentToReceipt(
  doc: SalesDocumentDto,
  letterhead?: FarmerDocumentLetterhead
): TransactionReceiptModel {
  const { order, seller } = doc;

  const lines: ReceiptLineItemModel[] = order.lines.map((line) => ({
    id: line.id,
    description: line.productNameSnapshot,
    descriptionMeta: `SKU: ${line.skuSnapshot}`,
    categoryLabel: line.gradeLabelSnapshot,
    quantity: formatQuantity(line.enteredQuantity, line.enteredUnit),
    unitRate: line.unitRate,
    gstRatePercent: line.gstRatePercent,
    gstAmount: line.gstAmount,
    totalAmount: line.lineTotalAmount,
  }));

  return {
    header: {
      companyName: seller.fpcName || letterhead?.fpcName || '—',
      registeredOffice:
        seller.registeredOffice || letterhead?.addressLines.join(', ') || null,
      registrationLine: `CIN: ${seller.cin || '—'} | GSTIN: ${seller.gstin || '—'} | PAN: ${seller.pan || '—'}`,
      contactLine: `Email: ${seller.email || '—'} | Tel: ${seller.phone || '—'}`,
      logoUrl: letterhead?.logoUrl,
      logoInitials: letterhead?.initials,
      documentTitle: doc.documentTitle || 'PURCHASE ORDER',
      documentNumberLabel: 'SO No',
      documentNumber: order.orderNumber,
      dates: [
        { label: 'Order Date', value: formatDateToDMY(order.orderDate) },
        { label: 'Due Date', value: formatDateToDMY(order.dueDate) },
      ],
      status: displayStatus(order.status),
    },
    parties: buildParties(doc),
    lines,
    summary: {
      amountInWords: order.grandTotalInWords,
      callout: {
        tone: 'warning',
        title: 'Pending delivery & receivable:',
        body: `Stock has been reserved against this Purchase Order. Physical deduction occurs at dispatch; payment is due within ${order.paymentTermsDays} days (${formatDateToDMY(order.dueDate)}).`,
      },
      notes: buildNotes(doc),
      subtotalAmount: order.subtotalAmount,
      totalGstAmount: order.totalGstAmount,
      grandTotalAmount: order.grandTotalAmount,
    },
    footer: {
      termsTitle: 'Commercial Terms & Advisory',
      terms: [
        `1. Payment terms: ${order.paymentTermsDays} days credit from order date.`,
        '2. Goods once inspected and accepted at godown cannot be returned.',
        '3. Please remit payments directly to the FPC primary settlement bank account.',
      ],
      signatoryName: seller.fpcName || '—',
    },
  };
}
