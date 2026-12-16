import type { FarmerDocumentLetterhead } from '../../farmers/types/farmerRegistrationDocument.types';
import type {
  ReceiptCalloutModel,
  ReceiptLineItemModel,
  ReceiptPartyModel,
  TransactionReceiptModel,
} from '../../../shared/components/receipt';
import { formatQuantity, formatRateUnit } from '../../../shared/utils/units';
import type { PurchaseVoucherDetailDto } from '../types/procurement.types';

const CATEGORY_LABELS: Record<string, string> = {
  PRODUCE: 'Produce',
  PROCESSED_PRODUCT: 'Processed',
  LIVESTOCK_PRODUCT: 'Livestock',
  INPUT_SUPPLY: 'Input Supply',
  SERVICE_EQUIPMENT: 'Service',
  Produce: 'Produce',
  ProcessedProduct: 'Processed',
  LivestockProduct: 'Livestock',
  InputSupply: 'Input Supply',
  ServiceEquipment: 'Service',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  FarmerWallet: 'Farmer wallet',
  Cash: 'Cash',
  BankTransfer: 'Bank transfer',
};

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapCategoryLabel(category?: string | null): string | null {
  if (!category) return null;
  return CATEGORY_LABELS[category] ?? category;
}

function buildParties(
  voucher: PurchaseVoucherDetailDto,
  letterhead: FarmerDocumentLetterhead
): ReceiptPartyModel[] {
  const companyName = voucher.fpcName || letterhead.fpcName || '—';
  const fpcAddress = voucher.fpcAddress || letterhead.addressLines.join(', ') || '—';

  const uniqueGodowns = Array.from(
    new Set(voucher.lines.map((line) => `${line.storeName} (${line.storeCode})`))
  );
  const godownLabel =
    uniqueGodowns.length === 0
      ? '—'
      : uniqueGodowns.length === 1
        ? uniqueGodowns[0]
        : uniqueGodowns.length <= 2
          ? uniqueGodowns.join(', ')
          : `Multiple godowns (${uniqueGodowns.length})`;

  const bankSummary = voucher.farmerMaskedAccount
    ? `${voucher.farmerBankName ? `${voucher.farmerBankName} · ` : ''}A/C ${voucher.farmerMaskedAccount}${
        voucher.farmerIfsc ? ` (IFSC: ${voucher.farmerIfsc})` : ''
      }`
    : null;

  const sellerFields = [
    { label: 'Farmer ID', value: voucher.farmerMemberCode || '—' },
    { label: 'Address', value: voucher.farmerAddress || '—' },
    { label: 'Contact No', value: voucher.farmerMobile || '—' },
  ];
  if (bankSummary) {
    sellerFields.push({ label: 'Bank & DBT', value: bankSummary });
  }

  return [
    {
      title: 'Seller / Farmer Details',
      name: voucher.farmerName || '—',
      fields: sellerFields,
    },
    {
      title: 'Buyer / Purchaser (FPC) Details',
      fields: [
        { label: 'Purchaser', value: companyName, strong: true },
        { label: 'CIN / Reg No', value: voucher.fpcCin || '—' },
        { label: 'Office Address', value: fpcAddress },
        { label: 'Receiving Godown', value: godownLabel },
        { label: 'Business Flow', value: 'Farmer → FPC (Procurement - INWARD)' },
      ],
      footer: formatDisplayDate(voucher.purchaseDate),
    },
  ];
}

function buildCallout(voucher: PurchaseVoucherDetailDto): ReceiptCalloutModel {
  const isApproved = voucher.status === 'Approved';
  const isRejected = voucher.status === 'Rejected';
  const isWalletAutoSettled = isApproved && voucher.paymentMethod === 'FarmerWallet';
  const isSettled = voucher.settlementStatus === 'Settled' || isWalletAutoSettled;
  const paymentMethodLabel =
    PAYMENT_METHOD_LABELS[voucher.paymentMethod] ?? voucher.paymentMethod;

  if (isRejected) {
    return {
      tone: 'danger',
      title: 'Voucher rejected',
      body: voucher.rejectionRemarks || 'This produce purchase voucher was rejected.',
    };
  }

  if (isWalletAutoSettled) {
    return {
      tone: 'success',
      title: 'Credited to farmer wallet',
      body: 'Approved amount has been credited to the farmer wallet.',
    };
  }

  if (isSettled) {
    return {
      tone: 'success',
      title: `Settled via ${paymentMethodLabel}`,
      body: `Payment recorded on ${voucher.settlement?.settlementDate ?? voucher.purchaseDate}${
        voucher.settlement?.utrReferenceNumber
          ? ` (UTR: ${voucher.settlement.utrReferenceNumber})`
          : ''
      }.`,
    };
  }

  if (isApproved) {
    return {
      tone: 'warning',
      title: 'Settlement pending',
      body: `Approved for ${paymentMethodLabel.toLowerCase()}. Record settlement separately from the approval queue.`,
    };
  }

  return {
    tone: 'warning',
    title: 'Payment pending',
    body: 'Produce purchase entry submitted for review. Payment proceeds upon administrative approval.',
  };
}

export function mapPurchaseVoucherToReceipt(
  voucher: PurchaseVoucherDetailDto,
  letterhead: FarmerDocumentLetterhead
): TransactionReceiptModel {
  const companyName = voucher.fpcName || letterhead.fpcName || '—';
  const registeredOffice =
    voucher.fpcAddress || letterhead.addressLines.join(', ') || null;
  const registrationLine = [
    voucher.fpcCin ? `CIN: ${voucher.fpcCin}` : null,
    voucher.fpcGstin ? `GSTIN: ${voucher.fpcGstin}` : null,
    voucher.fpcPan ? `PAN: ${voucher.fpcPan}` : null,
  ]
    .filter(Boolean)
    .join(' | ');
  const contactLine =
    [
      voucher.fpcEmail ? `Email: ${voucher.fpcEmail}` : null,
      voucher.fpcPhone ? `Tel: ${voucher.fpcPhone}` : null,
    ]
      .filter(Boolean)
      .join(' | ') || letterhead.contactLine;

  const lines: ReceiptLineItemModel[] = voucher.lines.map((line) => ({
    id: line.id,
    description: line.commodityName,
    descriptionMeta: `Per ${formatRateUnit(line.enteredUnit)}`,
    categoryLabel: mapCategoryLabel(line.commodityCategory),
    quantity: formatQuantity(line.enteredQuantity, line.enteredUnit),
    unitRate: line.unitRate,
    gstRatePercent: line.gstRatePercent,
    gstAmount: line.gstAmount,
    totalAmount: line.lineTotalAmount,
  }));

  return {
    header: {
      companyName,
      registeredOffice,
      registrationLine: registrationLine || null,
      contactLine: contactLine || null,
      logoUrl: letterhead.logoUrl,
      logoInitials: letterhead.initials,
      documentTitle: 'PRODUCE PURCHASE RECEIPT',
      documentNumberLabel: 'Voucher No',
      documentNumber: voucher.voucherNumber,
      dates: [{ label: 'Date', value: formatDisplayDate(voucher.purchaseDate) }],
      status: voucher.status,
    },
    parties: buildParties(voucher, letterhead),
    lines,
    summary: {
      amountInWords: voucher.amountInWords,
      callout: buildCallout(voucher),
      subtotalAmount: voucher.subtotalAmount,
      totalGstAmount: voucher.totalGstAmount,
      grandTotalAmount: voucher.grandTotalAmount,
    },
    footer: {
      termsTitle: 'Terms & Conditions:',
      terms: [
        '1. Admin verifies and approves or rejects the request.',
        '2. Approved amount is confirmed.',
        '3. Funds are transferred using the selected payment mode.',
      ],
      signatoryName: companyName,
    },
  };
}
