import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert, Button, PageHeader } from '../../../../../shared/components';
import { usePurchaseOrderCheckout } from '../hooks/usePurchaseOrderCheckout';
import { CheckoutProductsSummarySection } from '../components/checkout/CheckoutProductsSummarySection';
import { CheckoutScheduleSection } from '../components/checkout/CheckoutScheduleSection';
import { CheckoutStoreSection } from '../components/checkout/CheckoutStoreSection';
import { CheckoutSupplierSection } from '../components/checkout/CheckoutSupplierSection';

export function PurchaseOrderCheckoutPage() {
  const navigate = useNavigate();
  const state = usePurchaseOrderCheckout();
  const { cart, submitError, onSubmit } = state;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Services · Purchase Orders & Store Supply"
        description="Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses."
      />

      <div className="sp-checkout-shell">
        <div className="sp-checkout-topbar">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => navigate('/fpc/procurement/input-catalogue')}
          >
            Back to Cart &amp; Products
          </Button>
          <p className="sp-checkout-topbar__count">
            Purchase Order Checkout · {cart.totals.totalItems} Items Selected
          </p>
        </div>

        {cart.items.length === 0 ? (
          <div className="sp-empty-state space-y-3">
            <p>Your cart is empty. Add products from the catalogue before checkout.</p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate('/fpc/procurement/input-catalogue')}
            >
              Browse Product Catalogue
            </Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {submitError && <Alert tone="danger">{submitError}</Alert>}

            <CheckoutSupplierSection state={state} />
            <CheckoutStoreSection state={state} />
            <CheckoutScheduleSection state={state} />
            <CheckoutProductsSummarySection state={state} />
          </form>
        )}
      </div>
    </div>
  );
}

export default PurchaseOrderCheckoutPage;
