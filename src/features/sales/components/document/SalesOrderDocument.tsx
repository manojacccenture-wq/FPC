import { useMemo } from 'react';
import {
  Alert,
  Button,
  MoneyValue,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { PrintPortal } from '../../../farmers/components/print/PrintPortal';
import { formatDateToDMY } from '../../../../shared/utils/date';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity } from '../../../../shared/utils/units';
import type { SalesDocumentDto, SalesOrderLineDto } from '../../types/sales.types';
import '../../../../styles/print-receipt.css';

interface SalesOrderDocumentProps {
  document: SalesDocumentDto;
  onClose?: () => void;
}

export function SalesOrderDocument({ document: doc, onClose }: SalesOrderDocumentProps) {
  const { order, seller } = doc;

  const columns = useMemo<TableColumn<SalesOrderLineDto>[]>(
    () => [
      { id: 'sl', header: 'SL.', tone: 'secondary', cell: (l) => l.displayOrder },
      {
        id: 'desc',
        header: 'PRODUCT DESCRIPTION',
        cell: (l) => (
          <div>
            <div className="font-semibold text-primary">{l.productNameSnapshot}</div>
            <div className="text-xs text-secondary">SKU: {l.skuSnapshot}</div>
          </div>
        ),
      },
      { id: 'grade', header: 'CATEGORY', tone: 'secondary', cell: (l) => l.gradeLabelSnapshot },
      {
        id: 'qty',
        header: 'QUANTITY',
        align: 'right',
        cell: (l) => formatQuantity(l.enteredQuantity, l.enteredUnit),
      },
      {
        id: 'rate',
        header: 'UNIT RATE',
        align: 'right',
        cell: (l) => <MoneyValue amount={l.unitRate} />,
      },
      {
        id: 'gstPct',
        header: 'GST %',
        align: 'right',
        cell: (l) => `${l.gstRatePercent}%`,
      },
      {
        id: 'gstAmt',
        header: 'GST AMT',
        align: 'right',
        cell: (l) => <MoneyValue amount={l.gstAmount} />,
      },
      {
        id: 'total',
        header: 'TOTAL (₹)',
        align: 'right',
        tone: 'strong',
        cell: (l) => <MoneyValue amount={l.lineTotalAmount} />,
      },
    ],
    []
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <Alert tone="success" className="print:hidden">
        Purchase Order <strong>{order.orderNumber}</strong> has been created with status{' '}
        <strong>Pending Delivery</strong>. Stock has been reserved and will be deducted upon
        dispatch.
      </Alert>

      <PrintPortal>
        <div className="receipt-sheet space-y-5 rounded-xl border border-default bg-white p-6">
          {/* Header Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-default pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-brand">{seller.fpcName}</h2>
              {seller.registeredOffice && (
                <p className="text-xs text-secondary">{seller.registeredOffice}</p>
              )}
              <p className="text-xs text-secondary">
                CIN: {seller.cin || '—'} | GSTIN: {seller.gstin || '—'} | PAN: {seller.pan || '—'}
              </p>
              <p className="text-xs text-secondary">
                Email: {seller.email || '—'} | Tel: {seller.phone || '—'}
              </p>
            </div>
            <div className="text-right">
              {/* BQ-04: Exact title PURCHASE ORDER */}
              <p className="text-lg font-bold tracking-wide text-brand">{doc.documentTitle}</p>
              <p className="text-sm font-semibold text-primary">SO No: {order.orderNumber}</p>
              <p className="text-xs text-secondary">
                Order Date: {formatDateToDMY(order.orderDate)}
              </p>
              <p className="text-xs text-secondary">Due Date: {formatDateToDMY(order.dueDate)}</p>
              <div className="mt-1">
                <StatusBadge status="Pending Delivery" />
              </div>
            </div>
          </div>

          {/* Seller / Buyer Party Blocks (NO unexplained 18 Dec 2026 date per BQ-11) */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-default bg-neutral-50 p-4 md:grid-cols-2">
            <div className="space-y-1 text-xs">
              <p className="font-semibold uppercase tracking-wide text-secondary">
                Seller / Supplier (FPC)
              </p>
              <p className="text-sm font-bold text-primary">{seller.fpcName}</p>
              <p className="text-secondary">CIN: {seller.cin || '—'}</p>
              <p className="text-secondary">GSTIN: {seller.gstin || '—'}</p>
              <p className="text-secondary">
                Contact: {seller.email || '—'} · {seller.phone || '—'}
              </p>
              <p className="font-semibold text-primary">Direction: Dispatch · OUTWARD</p>
            </div>

            <div className="space-y-1 text-xs">
              <p className="font-semibold uppercase tracking-wide text-secondary">
                Buyer / Customer (Registered Buyer)
              </p>
              <p className="text-sm font-bold text-primary">{order.buyerNameSnapshot}</p>
              <p className="font-medium text-primary">{order.buyerCodeSnapshot}</p>
              <p className="text-secondary">{order.buyerAddressSnapshot || '—'}</p>
              <p className="text-secondary">
                Business Type: {order.buyerBusinessTypeSnapshot || '—'}
              </p>
              <p className="text-secondary">GSTIN: {order.buyerGstinSnapshot || '—'}</p>
              <p className="text-secondary">
                Contact: {order.buyerContactPersonSnapshot || '—'} ({order.buyerMobileSnapshot || '—'})
              </p>
              <p className="text-secondary">
                Credit Limit: {formatIndianCurrency(order.buyerCreditLimitSnapshot)} (Payment:{' '}
                {order.paymentTermsDays} days)
              </p>
            </div>
          </div>

          <Table
            ariaLabel="Purchase Order line items"
            data={order.lines}
            columns={columns}
            getRowKey={(l) => l.id}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="space-y-3 md:col-span-7">
              <div className="rounded-lg bg-neutral-50 p-3">
                <p className="text-xs font-semibold uppercase text-secondary">Amount in words</p>
                <p className="mt-1 text-sm font-semibold text-brand">{order.grandTotalInWords}</p>
              </div>
              <Alert tone="warning">
                <strong>Pending delivery &amp; receivable:</strong> Stock has been reserved against
                this Purchase Order. Physical deduction occurs at dispatch; payment is due within{' '}
                {order.paymentTermsDays} days ({formatDateToDMY(order.dueDate)}).
              </Alert>
              {order.remarks && (
                <div className="rounded-lg border border-default p-3 text-xs">
                  <p className="font-semibold uppercase text-secondary">Remarks / Instructions</p>
                  <p className="mt-1 text-primary">{order.remarks}</p>
                </div>
              )}
            </div>

            <div className="md:col-span-5">
              <div className="space-y-2 rounded-lg border border-default bg-neutral-50 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-secondary">Subtotal:</span>
                  <span className="font-medium text-primary">
                    <MoneyValue amount={order.subtotalAmount} />
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Applicable GST:</span>
                  <span className="font-medium text-primary">
                    <MoneyValue amount={order.totalGstAmount} />
                  </span>
                </div>
                <div className="flex justify-between border-t border-default pt-2 text-base font-bold text-brand">
                  <span>Grand Total:</span>
                  <MoneyValue amount={order.grandTotalAmount} />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-default pt-4 text-xs text-secondary">
            <div className="space-y-1">
              <p className="font-semibold text-primary">Commercial Terms &amp; Advisory</p>
              <p>1. Payment terms: {order.paymentTermsDays} days credit from order date.</p>
              <p>2. Goods once inspected and accepted at godown cannot be returned.</p>
              <p>3. Please remit payments directly to the FPC primary settlement bank account.</p>
            </div>
            <div className="text-right">
              <div className="mb-2 w-44 border-t border-default pt-1 font-medium text-primary">
                Authorized Signatory
              </div>
              <p className="font-semibold text-primary">{seller.fpcName}</p>
            </div>
          </div>
        </div>
      </PrintPortal>

      {/* OD-01: Reuse browser PrintPortal / window.print() */}
      <div className="flex flex-wrap justify-end gap-2 print:hidden">
        <Button variant="outline" onClick={handlePrint}>
          Download File (PDF)
        </Button>
        <Button variant="primary" onClick={handlePrint}>
          Print Purchase Order
        </Button>
        {onClose && (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </div>
  );
}
