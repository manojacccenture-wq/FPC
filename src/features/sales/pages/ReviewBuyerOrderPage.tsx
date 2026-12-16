import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, PageHeader, PageLoadingFallback } from '../../../shared/components';
import { useGetSalesOrderByIdQuery, useSubmitSalesOrderMutation } from '../api/salesApi';
import { BuyerOrderDetailsCard } from '../components/review/BuyerOrderDetailsCard';
import { ReviewOrderItemsCard } from '../components/review/ReviewOrderItemsCard';
import { ReviewOrderWarnings } from '../components/review/ReviewOrderWarnings';
import { SalesOrderTotalsCard } from '../components/entry/SalesOrderTotalsCard';

export function ReviewBuyerOrderPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: order, isLoading, isError } = useGetSalesOrderByIdQuery(orderId, {
    skip: !orderId,
  });
  const [submitOrder, { isLoading: isSubmitting }] = useSubmitSalesOrderMutation();

  if (isLoading) return <PageLoadingFallback />;
  if (isError || !order) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">Sales order could not be loaded.</Alert>
        <Button variant="secondary" onClick={() => navigate('/fpc/sales/orders/new')}>
          Back to Enter produce sale
        </Button>
      </div>
    );
  }

  const handleSubmit = async () => {
    setSubmitError(null);
    try {
      const response = await submitOrder({
        id: order.id,
        body: { idempotencyKey: idempotencyKeyRef.current },
      }).unwrap();
      navigate(`/fpc/sales/orders/${response.orderId}/document`);
    } catch (err: unknown) {
      setSubmitError(
        (err as { data?: { message?: string } })?.data?.message ??
          'Failed to submit sales order. Please review and try again.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agri Business"
        title="Review buyer order"
        description="Review products, agreed unit rates and order totals before submitting."
        actions={
          <>
            <Button
              variant="secondary"
              disabled={isSubmitting || order.status !== 'Draft'}
              onClick={() => navigate(`/fpc/sales/orders/new?orderId=${order.id}`)}
            >
              Edit sale
            </Button>
            {order.status === 'Draft' ? (
              <Button variant="primary" disabled={isSubmitting} onClick={handleSubmit}>
                {isSubmitting ? 'Submitting...' : 'Submit order'}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => navigate(`/fpc/sales/orders/${order.id}/document`)}
              >
                View Purchase Order
              </Button>
            )}
          </>
        }
      />

      {/* BQ-04: Purchase Order wording (no "draft invoice") */}
      <Alert tone="info" variant="card" title="Order review">
        Confirm agreed pricing and quantities before the Purchase Order is generated.
      </Alert>

      <ReviewOrderWarnings order={order} />
      {submitError && <Alert tone="danger">{submitError}</Alert>}

      <BuyerOrderDetailsCard order={order} />
      <ReviewOrderItemsCard lines={order.lines} />

      <SalesOrderTotalsCard
        label="Order total"
        subtotalAmount={order.subtotalAmount}
        totalGstAmount={order.totalGstAmount}
        grandTotalAmount={order.grandTotalAmount}
      />
    </div>
  );
}

export default ReviewBuyerOrderPage;
