import { Controller } from 'react-hook-form';
import {
  DatePicker,
  NumberedSectionCard,
  Textarea,
} from '../../../../../../shared/components';
import { formatDateToISO } from '../../../../../../shared/utils/date';
import type { PurchaseOrderCheckoutState } from '../../hooks/usePurchaseOrderCheckout';

export interface CheckoutScheduleSectionProps {
  state: PurchaseOrderCheckoutState;
}

export function CheckoutScheduleSection({ state }: CheckoutScheduleSectionProps) {
  const { schedule, form } = state;
  const { nextPoNumber, watchedOrderDate, watchedRemarks } = schedule;
  const { control, register, errors } = form;

  return (
    <NumberedSectionCard
      step={3}
      title="Schedule & Order Details"
      rightText={
        <span>
          Auto PO Number:{' '}
          <strong className="text-primary">
            {nextPoNumber ?? '—'}
          </strong>
        </span>
      }
    >
      <div className="sp-checkout-grid-2">
        <Controller
          control={control}
          name="orderDate"
          render={({ field }) => (
            <DatePicker
              id="checkout-order-date"
              label="Order Date"
              required
              value={field.value}
              onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
              onBlur={field.onBlur}
              error={errors.orderDate?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="expectedDeliveryDate"
          render={({ field }) => (
            <DatePicker
              id="checkout-expected-delivery"
              label="Expected Delivery Date *"
              required
              value={field.value}
              minDate={formatDateToISO(watchedOrderDate)}
              onDateChange={(_date, dateString) => field.onChange(dateString ?? '')}
              onBlur={field.onBlur}
              error={errors.expectedDeliveryDate?.message}
            />
          )}
        />
      </div>
      <Textarea
        id="checkout-remarks"
        label="Remarks / Instructions (Optional)"
        placeholder="Delivery bay instructions, weighment or quality expectations..."
        rows={2}
        maxLength={500}
        showCount
        value={watchedRemarks ?? ''}
        error={errors.remarks?.message}
        containerClassName="sp-checkout-remarks"
        {...register('remarks')}
      />
    </NumberedSectionCard>
  );
}
