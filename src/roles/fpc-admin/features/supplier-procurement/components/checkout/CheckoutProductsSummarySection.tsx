import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2 } from 'lucide-react';
import {
  Alert,
  Button,
  NumberedSectionCard,
  TotalsCard,
} from '../../../../../../shared/components';
import { CheckoutProductsTable } from '../../../../../../features/supplier-procurement/components/checkout/CheckoutProductsTable';
import type { PurchaseOrderCheckoutState } from '../../hooks/usePurchaseOrderCheckout';

export interface CheckoutProductsSummarySectionProps {
  state: PurchaseOrderCheckoutState;
}

export function CheckoutProductsSummarySection({ state }: CheckoutProductsSummarySectionProps) {
  const navigate = useNavigate();
  const { summary, cart, isCreating, hasNoEligibleSupplier } = state;
  const {
    checkoutLines,
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
    amountInWords,
    hasUnconfiguredTax,
    blockingIssues,
    hasBlockingTaxIssue,
    supplyType,
  } = summary;

  return (
    <NumberedSectionCard
      step={4}
      title="Ordered Products & Tax Summary"
      rightText={`${cart.items.length} Products${supplyType ? ` · ${supplyType === 'InterState' ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}` : ''}`}
    >
      {blockingIssues.length > 0 ? (
        <Alert tone="danger" variant="bordered">
          <div className="space-y-1">
            <p className="font-semibold">
              Purchase order cannot be created until the following GST configuration or
              place-of-supply issues are resolved:
            </p>
            <ul className="list-disc pl-4 text-xs">
              {blockingIssues.map((issue) => (
                <li key={`${issue.code}-${issue.inputProductId ?? issue.field}`}>
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        </Alert>
      ) : (
        hasUnconfiguredTax && (
          <Alert tone="warning" variant="bordered">
            One or more products do not have an active GST configuration for the selected
            order date. Contact TSF Admin to configure GST rates before placing the order.
          </Alert>
        )
      )}
      <CheckoutProductsTable lines={checkoutLines} />
      <TotalsCard
        subtotalAmount={subtotalAmount}
        totalGstAmount={totalGstAmount}
        grandTotalAmount={grandTotalAmount}
        amountInWords={amountInWords}
        showAmountInWords
      />
      <div className="sp-checkout-actions">
        <Button
          type="button"
          variant="outline"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate('/fpc/procurement/input-catalogue')}
          disabled={isCreating}
        >
          Back to Cart
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          loading={isCreating}
          loadingText="Placing Purchase Order..."
          disabled={hasNoEligibleSupplier || hasBlockingTaxIssue}
          leftIcon={<Building2 className="h-3.5 w-3.5" />}
        >
          Confirm &amp; Place Purchase Order
        </Button>
      </div>
    </NumberedSectionCard>
  );
}
