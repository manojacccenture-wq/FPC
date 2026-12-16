import { describe, expect, it } from 'vitest';
import type { SalesDocumentDto } from '../types/sales.types';
import { mapSalesOrderDocumentToReceipt } from './salesOrderReceiptModel';

const makeDocument = (): SalesDocumentDto => ({
  documentTitle: 'PURCHASE ORDER',
  seller: {
    fpcName: 'Green Valley FPC Ltd',
    registeredOffice: 'Belur, Hassan, Karnataka',
    cin: 'U01100KA2024PTC000001',
    gstin: '29AAAAA0000A1Z5',
    pan: 'AAAAA0000A',
    email: 'office@greenvalley.test',
    phone: '9876543210',
  },
  order: {
    id: 'order-1',
    orderNumber: 'SO-2026-0001',
    financialYear: '2026',
    buyerId: 'buyer-1',
    buyerNameSnapshot: 'Balaji Rice Mills',
    buyerCodeSnapshot: 'BUY-001',
    buyerGstinSnapshot: '21BBBBB1111B1Z5',
    buyerAddressSnapshot: 'Cuttack Industrial Estate',
    buyerBusinessTypeSnapshot: 'Mill',
    buyerContactPersonSnapshot: 'R. Mahapatra',
    buyerMobileSnapshot: '9437001001',
    buyerCreditLimitSnapshot: 500000,
    buyerReference: 'BOR-2026-0007',
    dispatchStoreId: 'store-1',
    dispatchStoreCodeSnapshot: 'GDN-01',
    dispatchStoreNameSnapshot: 'Main Godown',
    orderDate: '2026-12-15',
    paymentTermsDays: 15,
    dueDate: '2026-12-30',
    remarks: 'Deliver before noon.',
    status: 'PendingDelivery',
    subtotalAmount: 3600,
    totalGstAmount: 180,
    grandTotalAmount: 3780,
    grandTotalInWords: 'Rupees Three Thousand Seven Hundred Eighty Only',
    creditLimitExceededWarning: false,
    creditExposureAmount: 3780,
    creditExcessAmount: 0,
    duplicateBuyerRefWarning: false,
    hasUnconfiguredTaxWarning: false,
    submittedAtUtc: '2026-12-15T09:00:00Z',
    createdAtUtc: '2026-12-15T08:00:00Z',
    lines: [
      {
        id: 'line-1',
        commodityId: 'commodity-1',
        salesProductSkuId: 'sku-1',
        productNameSnapshot: 'Tomato',
        skuSnapshot: 'TOM-A',
        gradeLabelSnapshot: 'Grade A',
        baseRateUnitSnapshot: 'Kg',
        baseSellingRateSnapshot: 30,
        enteredQuantity: 120,
        enteredUnit: 'Kg',
        baseQuantityKg: 120,
        unitRate: 30,
        taxableAmount: 3600,
        gstRatePercent: 5,
        gstAmount: 180,
        lineTotalAmount: 3780,
        lineStatus: 'Confirmed',
        displayOrder: 1,
      },
    ],
  },
  stockReservations: {
    storeId: 'store-1',
    storeName: 'Main Godown',
    activeReservationCount: 1,
    activeReservedQuantityKg: 120,
    lines: [
      {
        lineId: 'line-1',
        commodityId: 'commodity-1',
        productName: 'Tomato',
        sku: 'TOM-A',
        gradeLabel: 'Grade A',
        reservedQuantityKg: 120,
        status: 'Active',
      },
    ],
  },
});

describe('salesOrderReceiptModel', () => {
  it('maps persisted order fields, reservation summary, and remarks to the shared receipt model', () => {
    const model = mapSalesOrderDocumentToReceipt(makeDocument());

    expect(model.header.documentTitle).toBe('PURCHASE ORDER');
    expect(model.header.documentNumberLabel).toBe('SO No');
    expect(model.header.documentNumber).toBe('SO-2026-0001');
    expect(model.header.status).toBe('Pending Delivery');
    expect(model.header.dates).toEqual([
      { label: 'Order Date', value: '15-12-2026' },
      { label: 'Due Date', value: '30-12-2026' },
    ]);

    const buyer = model.parties[1];
    expect(buyer.name).toBe('Balaji Rice Mills');
    expect(buyer.fields).toEqual(
      expect.arrayContaining([
        { label: 'Buyer Reference', value: 'BOR-2026-0007' },
        { label: 'Dispatch Godown', value: 'Main Godown (GDN-01)' },
      ])
    );

    expect(model.lines[0]).toMatchObject({
      description: 'Tomato',
      descriptionMeta: 'SKU: TOM-A',
      categoryLabel: 'Grade A',
      quantity: '120 kg',
      gstRatePercent: 5,
      totalAmount: 3780,
    });

    expect(model.summary.notes).toEqual([
      {
        title: 'Stock Reservation',
        lines: [
          'Dispatch godown: Main Godown',
          'Active reservations: 1 · Reserved quantity: 120 kg',
          'Tomato (TOM-A) — 120 kg (Active)',
        ],
      },
      {
        title: 'Remarks / Instructions',
        lines: ['Deliver before noon.'],
      },
    ]);
  });
});
