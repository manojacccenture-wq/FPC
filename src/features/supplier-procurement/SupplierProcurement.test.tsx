import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import {
  ProductCard,
  QuantityStepper,
  ReceiveQuantityTable,
} from '../../shared/components';
import { PurchaseOrderTable } from './components/orders/PurchaseOrderTable';
import cartReducer, {
  addCartItem,
  applyValidatedCart,
  clearCart,
  decrementCartItem,
  incrementCartItem,
  setCartItemQuantity,
} from './store/cartSlice';
import {
  clearScopedCart,
  readScopedCart,
  writeScopedCart,
} from './store/cartPersistence';
import { hasAnyPermission } from '../../shared/guards/permissions';
import type {
  CartItemState,
  PurchaseOrderDocumentDto,
  PurchaseOrderListItemDto,
} from './types/supplierProcurement.types';
import { computeLineTaxBreakdown } from '../../shared/utils/tax';
import { taxConfigSchema } from '../../roles/tsf-admin/features/catalog/schemas/taxConfig.schema';
import {
  inputProductSchema,
  linkSupplierSchema,
} from './schemas/inputCatalogue.schema';
import { BatchReceiptLineCard } from './components/receipt/BatchReceiptLineCard';
import {
  buildStablePayloadFingerprint,
  clearScopedIdempotencyKey,
  computeCartTotals,
  formatGstPercent,
  formatUnitQuantity,
  getOrCreateScopedIdempotencyKey,
  purchaseOrderStatusLabel,
} from './utils/supplierProcurement.utils';
import { mapPurchaseOrderDocumentToReceipt } from './utils/purchaseOrderReceiptModel';
import { goodsReceiptSchema } from './schemas/goodsReceipt.schema';
import { purchaseOrderCheckoutSchema } from './schemas/purchaseOrder.schema';
import { amountToIndianWords } from './utils/numberToIndianWords';

const makeItem = (overrides: Partial<CartItemState> = {}): CartItemState => ({
  productId: 'p1',
  name: 'Paddy seed MTU-1010',
  category: 'Seeds',
  packDescription: 'Per kg',
  sku: 'SEED-MTU-1010',
  unit: 'kg',
  unitPrice: 52,
  gstPercentage: 0,
  gstConfigured: true,
  availableQuantity: 10,
  supplierId: 'sup-1',
  supplierCode: 'SUP-001',
  supplierName: 'Utkal Agro Inputs Pvt Ltd',
  supplierSku: 'SEED-MTU-1010',
  quantity: 3,
  ...overrides,
});

const makeOrder = (overrides: Partial<PurchaseOrderListItemDto> = {}): PurchaseOrderListItemDto => ({
  id: 'po-1',
  poNumber: 'PO-2026-0005',
  orderDate: '2026-12-11',
  supplierCode: 'SUP-001',
  supplierName: 'Utkal Agro Inputs Pvt Ltd',
  storeCode: 'STR-01',
  storeName: 'Main FPC Store & Agro Centre (Keonjhar)',
  storeLocation: 'Keonjhar, Odisha',
  grandTotalAmount: 156,
  expectedDeliveryDate: '2026-12-18',
  status: 'PendingDelivery',
  hasOutstanding: true,
  ...overrides,
});

describe('supplier procurement cart and calculations', () => {
  it('adds items, increments without pre-PO stock cap, and clears cart', () => {
    let state = cartReducer(undefined, { type: 'init' });
    state = cartReducer(state, addCartItem(makeItem({ availableQuantity: 0, quantity: 1 })));
    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(1);

    state = cartReducer(state, addCartItem(makeItem({ availableQuantity: 0, quantity: 50 })));
    expect(state.items[0].quantity).toBe(51);

    state = cartReducer(state, incrementCartItem('p1'));
    expect(state.items[0].quantity).toBe(52);

    state = cartReducer(state, setCartItemQuantity({ productId: 'p1', quantity: 4 }));
    expect(state.items[0].quantity).toBe(4);

    state = cartReducer(state, decrementCartItem('p1'));
    expect(state.items[0].quantity).toBe(3);

    state = cartReducer(state, setCartItemQuantity({ productId: 'p1', quantity: 0 }));
    expect(state.items).toEqual([]);

    state = cartReducer(state, addCartItem(makeItem()));
    state = cartReducer(state, clearCart());
    expect(state.items).toEqual([]);
  });

  it('computes subtotal, GST, and grand total with financial rounding', () => {
    const totals = computeCartTotals([
      makeItem(),
      makeItem({
        productId: 'p2',
        name: 'DAP fertiliser',
        category: 'Fertiliser',
        unit: 'bag',
        unitPrice: 1350,
        gstPercentage: 5,
        quantity: 2,
      }),
    ]);

    expect(totals.totalItems).toBe(2);
    expect(totals.totalUnits).toBe(5);
    expect(totals.subtotalAmount).toBe(2856);
    expect(totals.totalGstAmount).toBe(135);
    expect(totals.grandTotalAmount).toBe(2991);
    expect(totals.lines[0].lineTotalAmount).toBe(156);
  });

  it('formats unit quantities, GST labels, and statuses', () => {
    expect(formatUnitQuantity(3, 'kg')).toBe('3 kg');
    expect(formatUnitQuantity(1.5, 'litre')).toBe('1.5 litre');
    expect(formatGstPercent(5, true)).toBe('GST 5%');
    expect(formatGstPercent(0, false)).toBe('GST not configured');
    expect(purchaseOrderStatusLabel('PendingDelivery')).toBe('Pending Delivery');
    expect(purchaseOrderStatusLabel('PartiallyReceived')).toBe('Partially Received');
    expect(amountToIndianWords(156)).toBe('Rupees One Hundred Fifty Six Only');
  });
});

describe('supplier procurement shared components', () => {
  it('enforces quantity stepper boundaries', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <QuantityStepper value={0} min={0} max={3} onChange={onChange} ariaLabel="Quantity" />
    );
    expect(screen.getByLabelText('Decrease quantity')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Increase quantity'));
    expect(onChange).toHaveBeenCalledWith(1);

    rerender(<QuantityStepper value={3} min={0} max={3} onChange={onChange} ariaLabel="Quantity" />);
    expect(screen.getByLabelText('Increase quantity')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Decrease quantity'));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('renders a product card with availability, price, GST and cart state', () => {
    const onAdd = vi.fn();
    render(
      <ProductCard
        product={{
          productId: 'p1',
          name: 'Paddy seed MTU-1010',
          category: 'Seeds',
          packDescription: 'Per kg',
          unit: 'kg',
          unitPrice: 52,
          gstPercentage: 0,
          gstConfigured: true,
          availableQuantity: 776,
          supplierName: 'Utkal Agro Inputs Pvt Ltd',
          batchNumber: 'MTU-1010-2610',
          expiryDate: '2027-06-30',
        }}
        categoryLabel="Seeds"
        gstLabel="GST 0%"
        quantityInCart={0}
        onAdd={onAdd}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
      />
    );

    expect(screen.getByText('Paddy seed MTU-1010')).toBeInTheDocument();
    expect(screen.getByText('776 kg available')).toBeInTheDocument();
    expect(screen.getByText('GST 0%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Add' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('allows ordering on ProductCard when orderWithoutStockCap is true even with 0 pre-PO stock', () => {
    const onAdd = vi.fn();
    render(
      <ProductCard
        orderWithoutStockCap
        product={{
          productId: 'p2',
          name: 'Urea 45kg',
          category: 'Fertiliser',
          packDescription: '45 kg Bag',
          unit: 'bag',
          unitPrice: 266,
          gstPercentage: 5,
          gstConfigured: true,
          availableQuantity: 0,
          supplierName: 'Utkal Agro',
          isBatchTracked: true,
        }}
        categoryLabel="Fertiliser"
        gstLabel="CGST 2.5% + SGST 2.5%"
        quantityInCart={0}
        onAdd={onAdd}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
      />
    );

    expect(screen.getByText('Batch on receipt')).toBeInTheDocument();
    expect(screen.queryByText(/Exp:/i)).not.toBeInTheDocument();
    const addBtn = screen.getByRole('button', { name: '+ Add' });
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('renders list orders with Receive only when outstanding exists', () => {
    const onReceive = vi.fn();
    render(
      <PurchaseOrderTable
        orders={[
          makeOrder(),
          makeOrder({
            id: 'po-2',
            poNumber: 'PO-2026-0004',
            status: 'Received',
            hasOutstanding: false,
          }),
        ]}
        isLoading={false}
        onView={vi.fn()}
        onReceive={onReceive}
      />
    );

    expect(screen.getByText('PO-2026-0005')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-0004')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Receive' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Receive' }));
    expect(onReceive).toHaveBeenCalledWith(expect.objectContaining({ id: 'po-1' }));
  });

  it('renders receive quantity table and reports input changes', () => {
    const onChange = vi.fn();
    render(
      <ReceiveQuantityTable
        rows={[
          {
            lineId: 'l1',
            productName: 'Paddy seed MTU-1010',
            packDescription: 'Per kg',
            ordered: 3,
            unit: 'kg',
            received: 0,
            remaining: 3,
            receivingNow: 0,
          },
        ]}
        onChange={onChange}
      />
    );

    expect(screen.getByText('Paddy seed MTU-1010')).toBeInTheDocument();
    expect(screen.getByText('0 kg')).toBeInTheDocument();
    const input = screen.getByLabelText('Receiving quantity for Paddy seed MTU-1010');
    fireEvent.change(input, { target: { value: '2' } });
    expect(onChange).toHaveBeenCalledWith('l1', 2);
  });
});

describe('supplier procurement schemas and receipt model', () => {
  it('validates checkout date ordering', () => {
    const invalid = purchaseOrderCheckoutSchema.safeParse({
      supplierId: 'sup-1',
      storeId: 'store-1',
      orderDate: '18-12-2026',
      expectedDeliveryDate: '11-12-2026',
      remarks: '',
    });
    expect(invalid.success).toBe(false);

    const valid = purchaseOrderCheckoutSchema.safeParse({
      supplierId: 'sup-1',
      storeId: 'store-1',
      orderDate: '11-12-2026',
      expectedDeliveryDate: '18-12-2026',
      remarks: 'Deliver at warehouse dock.',
    });
    expect(valid.success).toBe(true);
  });

  it('validates goods receipt multi-batch split, tracking rules, expired rejection (BD-04), and non-batch products', () => {
    // Valid multi-batch receipt on tracked line + per-batch inspection breakdown
    expect(
      goodsReceiptSchema.safeParse({
        deliveryChallanNumber: 'DC-53767',
        receivingOfficer: 'Bijay Kumar Mohanty',
        inspectorName: 'QA Inspector',
        inspectionNotes: '',
        lines: [
          {
            purchaseOrderLineId: 'l1',
            isBatchTracked: true,
            isExpiryTracked: true,
            isManufacturingDateTracked: true,
            receivingNow: 5,
            batches: [
              {
                batchNumber: 'LOT-A',
                expiryDate: '2029-06-30',
                manufacturingDate: '2026-01-10',
                receivedQuantity: 3,
                acceptedQuantity: 3,
                rejectedQuantity: 0,
                damagedQuantity: 0,
                rejectionReason: '',
              },
              {
                batchNumber: 'LOT-B',
                expiryDate: '2029-09-30',
                manufacturingDate: '2026-02-15',
                receivedQuantity: 2,
                acceptedQuantity: 1,
                rejectedQuantity: 1,
                damagedQuantity: 1,
                rejectionReason: 'Torn bag',
              },
            ],
          },
        ],
      }).success
    ).toBe(true);

    // Non-batch product without batch number succeeds cleanly
    expect(
      goodsReceiptSchema.safeParse({
        deliveryChallanNumber: 'DC-53768',
        receivingOfficer: 'Officer',
        inspectorName: '',
        inspectionNotes: '',
        lines: [
          {
            purchaseOrderLineId: 'l2',
            isBatchTracked: false,
            isExpiryTracked: false,
            isManufacturingDateTracked: false,
            receivingNow: 4,
            batches: [
              {
                batchNumber: '',
                expiryDate: '',
                manufacturingDate: '',
                receivedQuantity: 4,
                acceptedQuantity: 4,
                rejectedQuantity: 0,
                damagedQuantity: 0,
                rejectionReason: '',
              },
            ],
          },
        ],
      }).success
    ).toBe(true);

    // Batch-tracked product missing batchNumber fails
    expect(
      goodsReceiptSchema.safeParse({
        deliveryChallanNumber: 'DC-53769',
        receivingOfficer: '',
        inspectorName: '',
        inspectionNotes: '',
        lines: [
          {
            purchaseOrderLineId: 'l1',
            isBatchTracked: true,
            isExpiryTracked: false,
            isManufacturingDateTracked: false,
            receivingNow: 2,
            batches: [
              {
                batchNumber: '',
                expiryDate: '',
                manufacturingDate: '',
                receivedQuantity: 2,
                acceptedQuantity: 2,
                rejectedQuantity: 0,
                damagedQuantity: 0,
                rejectionReason: '',
              },
            ],
          },
        ],
      }).success
    ).toBe(false);

    // BD-04: Expired stock acceptedQuantity > 0 fails; acceptedQuantity = 0 (full rejection) succeeds
    expect(
      goodsReceiptSchema.safeParse({
        deliveryChallanNumber: 'DC-EXP',
        receivingOfficer: '',
        inspectorName: '',
        inspectionNotes: '',
        lines: [
          {
            purchaseOrderLineId: 'l1',
            isBatchTracked: true,
            isExpiryTracked: true,
            isManufacturingDateTracked: false,
            receivingNow: 2,
            batches: [
              {
                batchNumber: 'OLD-1',
                expiryDate: '2020-01-01',
                manufacturingDate: '',
                receivedQuantity: 2,
                acceptedQuantity: 1,
                rejectedQuantity: 1,
                damagedQuantity: 0,
                rejectionReason: 'Expired',
              },
            ],
          },
        ],
      }).success
    ).toBe(false);

    expect(
      goodsReceiptSchema.safeParse({
        deliveryChallanNumber: 'DC-EXP',
        receivingOfficer: '',
        inspectorName: '',
        inspectionNotes: '',
        lines: [
          {
            purchaseOrderLineId: 'l1',
            isBatchTracked: true,
            isExpiryTracked: true,
            isManufacturingDateTracked: false,
            receivingNow: 2,
            batches: [
              {
                batchNumber: 'OLD-1',
                expiryDate: '2020-01-01',
                manufacturingDate: '',
                receivedQuantity: 2,
                acceptedQuantity: 0,
                rejectedQuantity: 2,
                damagedQuantity: 0,
                rejectionReason: 'Expired on arrival',
              },
            ],
          },
        ],
      }).success
    ).toBe(true);
  });

  it('renders BatchReceiptLineCard dynamically per tracking config', () => {
    const onAddBatch = vi.fn();
    const { rerender } = render(
      <BatchReceiptLineCard
        line={{
          lineId: 'l1',
          inputProductId: 'p1',
          productName: 'Urea 45kg',
          category: 'Fertiliser',
          packDescription: '45kg',
          quantity: 10,
          unit: 'bag',
          receivedQuantity: 0,
          remainingQuantity: 10,
          isBatchTracked: true,
          isExpiryTracked: true,
          isManufacturingDateTracked: true,
        }}
        receivingNow={10}
        batches={[
          {
            batchNumber: '',
            expiryDate: '',
            manufacturingDate: '',
            receivedQuantity: 10,
            acceptedQuantity: 10,
            rejectedQuantity: 0,
            damagedQuantity: 0,
            rejectionReason: '',
          },
        ]}
        isSubmitting={false}
        onAddBatch={onAddBatch}
        onRemoveBatch={vi.fn()}
        onBatchChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Batch Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expiry Date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mfg\. Date/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Batch/i }));
    expect(onAddBatch).toHaveBeenCalledTimes(1);

    rerender(
      <BatchReceiptLineCard
        line={{
          lineId: 'l2',
          inputProductId: 'p2',
          productName: 'Sprayer',
          category: 'Equipment',
          packDescription: '16L',
          quantity: 2,
          unit: 'unit',
          receivedQuantity: 0,
          remainingQuantity: 2,
          isBatchTracked: false,
          isExpiryTracked: false,
          isManufacturingDateTracked: false,
        }}
        receivingNow={2}
        batches={[
          {
            batchNumber: '',
            expiryDate: '',
            manufacturingDate: '',
            receivedQuantity: 2,
            acceptedQuantity: 2,
            rejectedQuantity: 0,
            damagedQuantity: 0,
            rejectionReason: '',
          },
        ]}
        isSubmitting={false}
        onAddBatch={vi.fn()}
        onRemoveBatch={vi.fn()}
        onBatchChange={vi.fn()}
      />
    );

    expect(screen.getByText('Non-batch product')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Batch Number/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Batch/i })).not.toBeInTheDocument();
  });

  it('maps PO document DTO to the shared receipt model', () => {
    const doc: PurchaseOrderDocumentDto = {
      documentTitle: 'PURCHASE ORDER',
      seller: {
        fpcName: 'Green Valley Farmer Producer Company Ltd.',
        registeredOffice: 'Plot No. 12, Keonjhar, Odisha',
        cin: 'U01100OD2021PTC036512',
        gstin: '21AAACG1234F1Z5',
        pan: 'AAACG1234F',
        email: 'office@greenvalleyfpc.in',
        phone: '+919437004412',
      },
      order: {
        id: 'po-1',
        poNumber: 'PO-2026-0005',
        financialYear: '2026',
        status: 'PendingDelivery',
        orderDate: '2026-12-11',
        expectedDeliveryDate: '2026-12-18',
        subtotalAmount: 156,
        gstAmount: 0,
        grandTotalAmount: 156,
        grandTotalInWords: 'Rupees One Hundred Fifty Six Only',
        remarks: 'Delivery at specified warehouse unloading dock.',
        hasUnconfiguredTaxWarning: false,
        supplier: {
          id: 'sup-1',
          code: 'SUP-001',
          name: 'Utkal Agro Inputs Pvt Ltd',
          gstin: '21AABCU1234A1Z5',
          contactPerson: 'Anil Mishra',
          phone: '06742550001',
          address: 'Plot 44, Rasulgarh, Bhubaneswar, Odisha',
          paymentTermsDays: 30,
        },
        store: {
          id: 'store-1',
          code: 'STR-01',
          name: 'Main FPC Store & Agro Centre (Keonjhar)',
          location: 'Keonjhar, Odisha',
          address: 'Plot No. 12, Industrial Estate, Keonjhar, Odisha 758001',
          managerName: 'Mamata Jena',
          contactPhone: '+919437004412',
        },
        lines: [
          {
            id: 'line-1',
            inputProductId: 'p1',
            productName: 'Paddy seed MTU-1010',
            category: 'Seeds',
            packDescription: 'Per kg',
            quantity: 3,
            unit: 'kg',
            unitPrice: 52,
            gstPercentage: 0,
            taxableAmount: 156,
            gstAmount: 0,
            lineTotalAmount: 156,
            receivedQuantity: 0,
            remainingQuantity: 3,
            displayOrder: 1,
          },
        ],
        receipts: [],
        createdAtUtc: '2026-12-11T10:00:00Z',
        createdByUserId: 'user-1',
      },
    };

    const receipt = mapPurchaseOrderDocumentToReceipt(doc);
    expect(receipt.header.documentTitle).toBe('PURCHASE ORDER');
    expect(receipt.header.documentNumber).toBe('PO-2026-0005');
    expect(receipt.header.statusLabel).toBe('Pending Delivery');
    expect(receipt.parties[0].name).toBe('Utkal Agro Inputs Pvt Ltd');
    expect(receipt.parties[1].footer).toContain('18-12-2026');
    expect(receipt.lines[0].quantity).toBe('3 kg');
    expect(receipt.lines[0].quantityMeta).toBe('Received: 0 kg');
    expect(receipt.summary.amountInWords).toBe('Rupees One Hundred Fifty Six Only');
    expect(receipt.summary.notes?.[0].title).toBe('Remarks / Instructions');
    expect(receipt.footer.signatoryName).toBe('Green Valley Farmer Producer Company Ltd.');
  });
});

describe('supplier procurement cart store', () => {
  it('keeps cart items in a configured store', () => {
    const store = configureStore({ reducer: { supplierProcurementCart: cartReducer } });
    store.dispatch(addCartItem(makeItem()));
    expect(store.getState().supplierProcurementCart.items).toHaveLength(1);
  });
});

describe('input catalogue validation schemas', () => {
  it('validates input product with tracking flags and supplier link forms', () => {
    expect(
      inputProductSchema.safeParse({
        commodityId: '',
        name: '',
        category: 'Fertiliser',
        unit: 'bag',
        packDescription: '',
        isActive: true,
        isBatchTracked: true,
        isExpiryTracked: false,
        isManufacturingDateTracked: false,
      }).success
    ).toBe(false);

    expect(
      inputProductSchema.safeParse({
        commodityId: 'c1',
        name: 'Neem Coated Urea',
        category: 'Fertiliser',
        unit: 'bag',
        packDescription: '45 kg Bag',
        isActive: true,
        isBatchTracked: true,
        isExpiryTracked: true,
        isManufacturingDateTracked: false,
      }).success
    ).toBe(true);

    expect(
      linkSupplierSchema.safeParse({
        supplierId: 's1',
        supplierSku: 'SUP-UREA',
        unitPrice: 0,
        isPreferred: true,
      }).success
    ).toBe(false);

    expect(
      linkSupplierSchema.safeParse({
        supplierId: 's1',
        supplierSku: 'SUP-UREA',
        unitPrice: 266.5,
        isPreferred: true,
      }).success
    ).toBe(true);
  });
});

describe('centralized GST tax utilities and schema', () => {
  it('computes intra-state CGST+SGST and inter-state IGST separately', () => {
    const intra = computeLineTaxBreakdown({
      quantity: 10,
      unitPrice: 50,
      cgstRatePercent: 2.5,
      sgstRatePercent: 2.5,
      igstRatePercent: 5,
      supplyType: 'IntraState',
      taxConfigured: true,
    });
    expect(intra.taxableAmount).toBe(500);
    expect(intra.cgstAmount).toBe(12.5);
    expect(intra.sgstAmount).toBe(12.5);
    expect(intra.igstAmount).toBe(0);
    expect(intra.totalGstAmount).toBe(25);
    expect(intra.lineTotalAmount).toBe(525);

    const inter = computeLineTaxBreakdown({
      quantity: 10,
      unitPrice: 50,
      cgstRatePercent: 2.5,
      sgstRatePercent: 2.5,
      igstRatePercent: 5,
      supplyType: 'InterState',
      taxConfigured: true,
    });
    expect(inter.cgstAmount).toBe(0);
    expect(inter.sgstAmount).toBe(0);
    expect(inter.igstAmount).toBe(25);
    expect(inter.lineTotalAmount).toBe(525);
  });

  it('validates GST config form ranges and effective dates', () => {
    expect(
      taxConfigSchema.safeParse({
        commodityId: 'c1',
        cgstRatePercent: 2.5,
        sgstRatePercent: 2.5,
        igstRatePercent: 5,
        effectiveFromDate: '2026-12-01',
        effectiveToDate: '2026-11-30',
        isActive: true,
      }).success
    ).toBe(false);

    expect(
      taxConfigSchema.safeParse({
        commodityId: 'c1',
        cgstRatePercent: 2.5,
        sgstRatePercent: 2.5,
        igstRatePercent: 5,
        effectiveFromDate: '2026-12-01',
        effectiveToDate: '',
        isActive: true,
      }).success
    ).toBe(true);
  });

  it('formats component GST badges and computes intra/inter-state cart totals cleanly', () => {
    expect(
      formatGstPercent(3, true, {
        cgstRatePercent: 1,
        sgstRatePercent: 2,
        igstRatePercent: 3,
        supplyType: 'IntraState',
      })
    ).toBe('CGST 1% + SGST 2%');

    expect(
      formatGstPercent(3, true, {
        cgstRatePercent: 1,
        sgstRatePercent: 2,
        igstRatePercent: 3,
        supplyType: 'InterState',
      })
    ).toBe('IGST 3%');

    expect(
      formatGstPercent(0, true, {
        cgstRatePercent: 0,
        sgstRatePercent: 0,
        igstRatePercent: 0,
        supplyType: 'IntraState',
      })
    ).toBe('GST 0% (Exempt)');

    const cartTotals = computeCartTotals([
      makeItem({
        productId: 'p-intra',
        unitPrice: 20,
        quantity: 10,
        gstConfigured: true,
        gstPercentage: 3,
        cgstRatePercent: 1,
        sgstRatePercent: 2,
        igstRatePercent: 3,
        supplyType: 'IntraState',
      }),
      makeItem({
        productId: 'p-unconfigured',
        unitPrice: 50,
        quantity: 2,
        gstConfigured: false,
        gstPercentage: 99,
      }),
    ]);

    expect(cartTotals.subtotalAmount).toBe(300);
    expect(cartTotals.totalGstAmount).toBe(6);
    expect(cartTotals.grandTotalAmount).toBe(306);
  });

  it('persists cart scoped per FPC and user, clears on logout/FPC switch, and applies server revalidation', () => {
    clearScopedCart();
    const item = makeItem({ productId: 'prod-1', quantity: 3, unitPrice: 40 });
    writeScopedCart('fpc-1', 'user-1', [item]);

    expect(readScopedCart('fpc-1', 'user-1')).toHaveLength(1);
    expect(readScopedCart('fpc-2', 'user-1')).toHaveLength(0);
    expect(readScopedCart('fpc-1', 'user-2')).toHaveLength(0);

    const store = configureStore({
      reducer: { cart: cartReducer },
    });

    store.dispatch({
      type: 'auth/setCredentials',
      payload: { user: { userId: 'user-1', activeFpcId: 'fpc-1' } },
    });
    expect(store.getState().cart.items).toHaveLength(1);

    // Server validation refreshes unitPrice to 55 and clamps qty 3 -> 2
    store.dispatch(
      applyValidatedCart({
        items: [
          {
            productId: 'prod-1',
            requestedQuantity: 3,
            clampedQuantity: 2,
            isValid: true,
            issueCode: 'QUANTITY_ADJUSTED',
            issueMessage: 'Adjusted',
            product: {
              productId: 'prod-1',
              name: 'Paddy Seed',
              category: 'Seeds',
              packDescription: '10 kg Bag',
              sku: 'INP-2026-0001',
              unit: 'kg',
              unitPrice: 55,
              gstPercentage: 5,
              gstConfigured: true,
              availableQuantity: 2,
              availabilityLabel: 'Available from catalogue batches',
              supplierId: 'sup-1',
              supplierCode: 'SUP-001',
              supplierName: 'Agro Co',
              supplierSku: 'SSKU-1',
              isActive: true,
            },
          },
        ],
        issues: [{ code: 'QUANTITY_ADJUSTED', message: 'Adjusted', productId: 'prod-1' }],
      })
    );
    expect(store.getState().cart.items[0].quantity).toBe(2);
    expect(store.getState().cart.items[0].unitPrice).toBe(55);
    expect(store.getState().cart.validationIssues).toHaveLength(1);

    store.dispatch({ type: 'auth/loggedOut' });
    expect(store.getState().cart.items).toHaveLength(0);
    clearScopedCart();
  });

  it('reuses idempotency key for identical payload fingerprint and rotates on change', () => {
    const scope = 'test-checkout-scope';
    clearScopedIdempotencyKey(scope);
    const fp1 = buildStablePayloadFingerprint({ supplierId: 'sup-1', qty: 5 });
    const fp2 = buildStablePayloadFingerprint({ supplierId: 'sup-1', qty: 6 });

    const k1 = getOrCreateScopedIdempotencyKey(scope, fp1);
    const k1Again = getOrCreateScopedIdempotencyKey(scope, fp1);
    const k2 = getOrCreateScopedIdempotencyKey(scope, fp2);

    expect(k1Again).toBe(k1);
    expect(k2).not.toBe(k1);
    clearScopedIdempotencyKey(scope);
  });

  it('evaluates permission guard helpers accurately for TsfAdmin read-only vs FpcAdmin write', () => {
    const tsfUser = {
      userId: 'u-tsf',
      email: 'tsf@example.com',
      fullName: 'TSF User',
      isTwoFactorEnabled: false,
      activeFpcId: 'fpc-1',
      activeFpcName: 'Test FPC',
      activeRoleCode: 'TsfAdmin',
      permissions: ['tsf_admin:all', 'supplier_procurement:view'],
      memberships: [],
    };
    const fpcUser = {
      ...tsfUser,
      userId: 'u-fpc',
      activeRoleCode: 'FpcAdmin',
      permissions: [
        'supplier_procurement:view',
        'supplier_procurement:create',
        'supplier_procurement:receive',
      ],
    };

    expect(hasAnyPermission(tsfUser, ['supplier_procurement:view'])).toBe(true);
    expect(hasAnyPermission(tsfUser, ['supplier_procurement:create'])).toBe(false);
    expect(hasAnyPermission(fpcUser, ['supplier_procurement:create'])).toBe(true);
    expect(hasAnyPermission(fpcUser, ['supplier_procurement:receive'])).toBe(true);
  });

  it('renders Cancel button only for cancellable PO statuses when permitted', () => {
    const onView = vi.fn();
    const onReceive = vi.fn();
    const onCancel = vi.fn();
    const orders: PurchaseOrderListItemDto[] = [
      {
        id: 'po-pend',
        poNumber: 'PO-1',
        orderDate: '2026-12-11',
        supplierCode: 'SUP-001',
        supplierName: 'Agro',
        storeCode: 'STR-01',
        storeName: 'Store 1',
        storeLocation: 'Odisha',
        grandTotalAmount: 100,
        expectedDeliveryDate: '2026-12-18',
        status: 'PendingDelivery',
        hasOutstanding: true,
      },
      {
        id: 'po-recv',
        poNumber: 'PO-2',
        orderDate: '2026-12-11',
        supplierCode: 'SUP-001',
        supplierName: 'Agro',
        storeCode: 'STR-01',
        storeName: 'Store 1',
        storeLocation: 'Odisha',
        grandTotalAmount: 100,
        expectedDeliveryDate: '2026-12-18',
        status: 'Received',
        hasOutstanding: false,
      },
    ];

    render(
      <PurchaseOrderTable
        orders={orders}
        isLoading={false}
        onView={onView}
        onReceive={onReceive}
        onCancel={onCancel}
        canReceive
        canCancel
      />
    );

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel' });
    expect(cancelButtons).toHaveLength(1);
    fireEvent.click(cancelButtons[0]);
    expect(onCancel).toHaveBeenCalledWith(orders[0]);
  });
});
