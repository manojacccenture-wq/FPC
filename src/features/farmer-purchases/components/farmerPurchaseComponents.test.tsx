import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BalanceSourceNote, ProductCard, WalletDeltaCards } from '../../../shared/components';
import { ReviewItemsTable } from './review/ReviewItemsTable';
import { PaymentMethodCard } from './review/PaymentMethodCard';
import { ConfirmRefundModal } from './modals/ConfirmRefundModal';
import { ProductApprovalModal } from './manage/ProductApprovalModal';
import type {
  FarmerPurchaseQuoteDto,
  FarmerPurchaseQuoteLineDto,
  FarmerPurchaseReversalSummaryDto,
  InputProductApprovalItemDto,
} from '../types/farmerPurchase.types';

const quoteLine: FarmerPurchaseQuoteLineDto = {
  inputProductId: 'p1',
  name: 'Urea 45kg',
  sku: 'U001',
  category: 'Fertilizer',
  packDescription: '45 kg bag',
  unit: 'Bag',
  requestedQuantity: 50,
  availableStoreQuantity: 60,
  unitPrice: 100,
  gstRatePercent: 18,
  gstConfigured: true,
  supplyType: 'IntraState',
  cgstRatePercent: 9,
  cgstAmount: 450,
  sgstRatePercent: 9,
  sgstAmount: 450,
  igstRatePercent: 0,
  igstAmount: 0,
  taxableAmount: 5000,
  gstAmount: 900,
  lineTotalAmount: 5900,
  isAvailable: true,
  inclusiveUnitPrice: 118,
  batchAllocations: [
    { storeInputBatchId: 'b1', batchNumber: 'U001', expiryDate: '2027-01-31', allocatedQuantity: 40 },
    { storeInputBatchId: 'b2', batchNumber: 'U002', expiryDate: '2027-06-30', allocatedQuantity: 10 },
  ],
};

const quote: FarmerPurchaseQuoteDto = {
  farmerId: 'f1',
  farmerCode: 'F001',
  farmerName: 'Ramesh Kumar',
  storeId: 's1',
  storeCode: 'ST01',
  storeName: 'Main Store',
  farmerEligible: true,
  subtotalAmount: 5000,
  gstAmount: 900,
  grandTotalAmount: 5900,
  grandTotalInWords: 'Rupees Five Thousand Nine Hundred Only',
  hasUnconfiguredTaxWarning: false,
  postedWalletBalance: 6000,
  activeWalletHolds: 500,
  availableWalletBalance: 5500,
  walletSufficient: false,
  lines: [quoteLine],
  blockingIssues: [],
  canSubmit: true,
  supplyType: 'IntraState',
};

describe('shared farmer wallet components', () => {
  it('renders server-supplied wallet opening, debit movement and closing balances', () => {
    render(
      <WalletDeltaCards openingBalance={9196} movementAmount={156} closingBalance={9040} />
    );
    expect(screen.getByText(/Opening balance/i)).toBeInTheDocument();
    expect(screen.getByText(/Wallet movement/i)).toBeInTheDocument();
    expect(screen.getByText(/Closing balance/i)).toBeInTheDocument();
    expect(screen.getAllByText(/9,196/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/9,040/).length).toBeGreaterThan(0);
  });

  it('explains posted balance vs active holds vs available balance', () => {
    render(
      <BalanceSourceNote postedBalance={6000} activeHolds={500} availableBalance={5500} />
    );
    expect(screen.getByText(/Posted balance/i)).toBeInTheDocument();
    expect(screen.getByText(/active holds/i)).toBeInTheDocument();
    expect(screen.getAllByText(/5,500/).length).toBeGreaterThan(0);
  });
});

describe('farmer product card additivity', () => {
  it('keeps supplier identity visible when showSupplier is not set', () => {
    const { container } = render(
      <ProductCard
        product={{
          productId: 'p1',
          name: 'Urea 45kg',
          category: 'Fertilizer',
          packDescription: '45 kg bag',
          unit: 'Bag',
          unitPrice: 118,
          gstPercentage: 18,
          gstConfigured: true,
          availableQuantity: 5,
          supplierName: 'Visible Supplier Pvt Ltd',
        }}
        categoryLabel="Fertilizer"
        gstLabel="GST 18%"
        quantityInCart={0}
        onAdd={vi.fn()}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
      />
    );
    expect(container.textContent).toContain('Visible Supplier Pvt Ltd');
  });

  it('hides supplier identity when showSupplier is false', () => {
    const { container } = render(
      <ProductCard
        product={{
          productId: 'p1',
          name: 'Urea 45kg',
          category: 'Fertilizer',
          packDescription: '45 kg bag',
          unit: 'Bag',
          unitPrice: 118,
          gstPercentage: 18,
          gstConfigured: true,
          availableQuantity: 5,
          supplierName: 'Secret Supplier Pvt Ltd',
          batchNumber: 'U001',
          expiryDate: '2027-01-31T00:00:00Z',
        }}
        showSupplier={false}
        categoryLabel="Fertilizer"
        gstLabel="GST 18%"
        quantityInCart={0}
        onAdd={vi.fn()}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
      />
    );
    expect(container.textContent).not.toContain('Secret Supplier');
    expect(container.textContent).toContain('Batch: U001');
  });
});

describe('review items and payment selection', () => {
  it('shows FEFO multi-batch split preview on review table', () => {
    render(<ReviewItemsTable lines={[quoteLine]} />);
    expect(screen.getByText(/FEFO split:/i)).toBeInTheDocument();
    expect(screen.getByText(/U001 · 40 Bag/i)).toBeInTheDocument();
    expect(screen.getByText(/U002 · 10 Bag/i)).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('requires UPI reference only for UPI and blocks insufficient wallet', async () => {
    const user = userEvent.setup();
    const onMethodChange = vi.fn();
    const { rerender } = render(
      <PaymentMethodCard
        paymentMethod="Cash"
        upiReference=""
        onMethodChange={onMethodChange}
        onUpiReferenceChange={vi.fn()}
        quote={quote}
      />
    );
    expect(screen.queryByLabelText(/UPI reference/i)).not.toBeInTheDocument();

    rerender(
      <PaymentMethodCard
        paymentMethod="Upi"
        upiReference=""
        onMethodChange={onMethodChange}
        onUpiReferenceChange={vi.fn()}
        quote={quote}
      />
    );
    expect(screen.getByLabelText(/UPI reference/i)).toBeInTheDocument();

    rerender(
      <PaymentMethodCard
        paymentMethod="FarmerWallet"
        upiReference=""
        onMethodChange={onMethodChange}
        onUpiReferenceChange={vi.fn()}
        quote={quote}
      />
    );
    expect(screen.getByText(/Insufficient farmer wallet balance/i)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'UPI' }));
    expect(onMethodChange).toHaveBeenCalledWith('Upi');
  });
});

describe('farmer cancel / refund / approval modals', () => {
  const reversal: FarmerPurchaseReversalSummaryDto = {
    id: 'r1',
    reversalNumber: 'RV-2026-27-0001',
    reversalType: 'Partial',
    reversedAtUtc: '2026-12-18T11:00:00Z',
    reason: 'Returned',
    reversedTotalAmount: 118,
    refundStatus: 'PendingRefund',
    refundMethod: 'Cash',
    refundAmount: 118,
    refundReference: null,
    refundedAtUtc: null,
  };

  it('validates mandatory refund reference before submitting confirm refund', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <ConfirmRefundModal
        isOpen
        reversal={reversal}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );
    await user.click(screen.getByRole('button', { name: /Confirm Refund Paid/i }));
    expect(screen.getByText(/Refund reference is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Refund reference/i), 'UTR-123');
    await user.click(screen.getByRole('button', { name: /Confirm Refund Paid/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ refundReference: 'UTR-123' })
    );
  });

  it('requires a reason when rejecting or revoking a product approval', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const item: InputProductApprovalItemDto = {
      productId: 'p1',
      commodityId: 'c1',
      name: 'Urea 45kg',
      sku: 'U001',
      category: 'Fertilizer',
      packDescription: '45 kg bag',
      unit: 'Bag',
      isActive: true,
      farmerApprovalStatus: 'Pending',
      hasActiveSupplierLink: false,
      eligibleStoreStockQuantity: 10,
    };
    render(
      <ProductApprovalModal
        isOpen
        item={item}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );
    await user.click(screen.getByRole('radio', { name: 'Reject' }));
    await user.click(screen.getByRole('button', { name: /Update Approval/i }));
    expect(screen.getByText(/reason is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Reason/i), 'Not suitable for farmers');
    await user.click(screen.getByRole('button', { name: /Update Approval/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ toStatus: 'Rejected', reason: 'Not suitable for farmers' })
    );
  });
});
