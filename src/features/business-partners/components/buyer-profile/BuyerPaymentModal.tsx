import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
  MoneyValue,
  Select,
  Textarea,
} from '../../../../shared/components';
import { useRecordBuyerPaymentMutation } from '../../api/buyerFinanceApi';
import { BUYER_PAYMENT_METHOD_OPTIONS } from '../../constants/buyerFinance.constants';
import { buyerPaymentSchema } from '../../schemas/buyerPayment.schema';
import type {
  BuyerOutstandingInvoiceDto,
  BuyerPaymentMethod,
} from '../../types/businessPartner.types';
import { extractApiErrorMessage, todayIsoDate } from '../../utils/buyerFinance';

interface PaymentFormValues {
  amount: number;
  paymentDate: string;
  paymentMethod: BuyerPaymentMethod;
  referenceNumber?: string;
  notes?: string;
  salesOrderId?: string;
}

export interface BuyerPaymentModalProps {
  isOpen: boolean;
  buyerId: string;
  buyerName: string;
  openBalance: number;
  targetInvoice?: BuyerOutstandingInvoiceDto | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function BuyerPaymentModal({
  isOpen,
  buyerId,
  buyerName,
  openBalance,
  targetInvoice,
  onClose,
  onSuccess,
}: BuyerPaymentModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [recordPayment, { isLoading }] = useRecordBuyerPaymentMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(buyerPaymentSchema) as never,
    defaultValues: {
      amount: targetInvoice?.outstandingAmount ?? openBalance,
      paymentDate: todayIsoDate(),
      paymentMethod: 'BankTransfer',
      referenceNumber: '',
      notes: '',
      salesOrderId: targetInvoice?.salesOrderId ?? '',
    },
  });

  const onSubmit = async (values: PaymentFormValues) => {
    setServerError(null);
    if (values.amount > openBalance) {
      setServerError(`Amount cannot exceed open balance (${openBalance.toFixed(2)}).`);
      return;
    }

    try {
      const receipt = await recordPayment({
        buyerId,
        data: {
          amount: Number(values.amount),
          paymentDate: values.paymentDate,
          paymentMethod: values.paymentMethod,
          referenceNumber: values.referenceNumber?.trim() || null,
          notes: values.notes?.trim() || null,
          salesOrderId: values.salesOrderId?.trim() || null,
        },
      }).unwrap();
      onSuccess(`Payment ${receipt.paymentNumber} recorded successfully.`);
      onClose();
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Unable to record buyer payment.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={targetInvoice ? `Apply payment to ${targetInvoice.orderNumber}` : `Record payment — ${buyerName}`}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <p className="text-sm text-secondary">
          Open balance: <strong className="text-primary"><MoneyValue amount={openBalance} /></strong>
          {targetInvoice ? ' (selected invoice allocated first, remainder FIFO)' : ' (allocated FIFO by due date)'}.
        </p>

        {serverError && <Alert tone="danger">{serverError}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Amount (₹)" required error={errors.amount?.message}>
            <Input type="number" step="0.01" min="0.01" {...register('amount')} />
          </FormField>
          <FormField label="Payment date" required error={errors.paymentDate?.message}>
            <Input type="date" max={todayIsoDate()} {...register('paymentDate')} />
          </FormField>
        </div>

        <FormField label="Payment method" required error={errors.paymentMethod?.message}>
          <Select
            {...register('paymentMethod')}
            options={BUYER_PAYMENT_METHOD_OPTIONS}
          />
        </FormField>

        <FormField label="Reference / UTR number" error={errors.referenceNumber?.message}>
          <Input placeholder="Optional bank UTR or receipt reference" {...register('referenceNumber')} />
        </FormField>

        <FormField label="Notes" error={errors.notes?.message}>
          <Textarea rows={2} placeholder="Optional payment notes" {...register('notes')} />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Record payment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
