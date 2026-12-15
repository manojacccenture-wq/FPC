import { Alert } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { SalesOrderDetailDto } from '../../types/sales.types';

interface ReviewOrderWarningsProps {
  order: SalesOrderDetailDto;
}

export function ReviewOrderWarnings({ order }: ReviewOrderWarningsProps) {
  return (
    <>
      {order.creditLimitExceededWarning && (
        <Alert tone="warning">
          <strong>Credit limit exceeded:</strong> Order total (
          {formatIndianCurrency(order.grandTotalAmount)}) exceeds buyer credit limit (
          {formatIndianCurrency(order.buyerCreditLimitSnapshot)}) by{' '}
          <strong>{formatIndianCurrency(order.creditExcessAmount)}</strong>. Prior outstanding
          receivables are not yet tracked in this version. Submission is still allowed.
        </Alert>
      )}
      {order.hasUnconfiguredTaxWarning && (
        <Alert tone="warning">
          One or more commodities do not have an active GST configuration for the order date. A
          0% fallback rate has been applied.
        </Alert>
      )}
    </>
  );
}
