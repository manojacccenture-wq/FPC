import { useMemo, useState } from 'react';
import { useAppSelector } from '../../../app/store/hooks';
import { useQuoteFarmerPurchaseQuery } from '../api/farmerPurchasesApi';
import type {
  FarmerPurchaseLineRequest,
  FarmerSalePaymentMethod,
} from '../types/farmerPurchase.types';
import {
  buildFarmerPurchaseFingerprint,
  getOrCreateFarmerPurchaseIdempotencyKey,
  clearFarmerPurchaseIdempotencyKey,
} from '../utils/farmerPurchase.utils';

export interface FarmerPurchaseReviewFormState {
  farmerId: string;
  storeId: string;
  paymentMethod: FarmerSalePaymentMethod;
  upiReference: string;
  remarks: string;
}

const initialForm: FarmerPurchaseReviewFormState = {
  farmerId: '',
  storeId: '',
  paymentMethod: 'Cash',
  upiReference: '',
  remarks: '',
};

export function useFarmerPurchaseReview(
  lines: ReadonlyArray<FarmerPurchaseLineRequest>,
  cartFingerprintPart: string,
  defaultStoreId = ''
) {
  const [form, setForm] = useState<FarmerPurchaseReviewFormState>(initialForm);
  const effectiveStoreId = form.storeId || defaultStoreId;
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId ?? 'anon');
  const userId = useAppSelector((state) => state.auth.currentUser?.userId ?? 'anon');

  const updateForm = (patch: Partial<FarmerPurchaseReviewFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const trimmedUpi = form.upiReference.trim();
  const trimmedRemarks = form.remarks.trim();

  const quoteRequest = useMemo(
    () => ({
      farmerId: form.farmerId,
      storeId: effectiveStoreId,
      lines: lines.map((line) => ({
        inputProductId: line.inputProductId,
        quantity: line.quantity,
        unit: line.unit,
      })),
    }),
    [form.farmerId, effectiveStoreId, lines]
  );

  const canQuote = Boolean(form.farmerId && effectiveStoreId && lines.length > 0);
  const {
    data: quote,
    isFetching: isQuoteFetching,
    isError: isQuoteError,
    error: quoteError,
    refetch: refetchQuote,
  } = useQuoteFarmerPurchaseQuery(quoteRequest, {
    skip: !canQuote,
    refetchOnMountOrArgChange: true,
  });

  const fingerprint = useMemo(
    () =>
      buildFarmerPurchaseFingerprint({
        cart: cartFingerprintPart,
        farmerId: form.farmerId,
        storeId: effectiveStoreId,
        paymentMethod: form.paymentMethod,
        upiReference: trimmedUpi,
        remarks: trimmedRemarks,
      }),
    [
      cartFingerprintPart,
      form.farmerId,
      effectiveStoreId,
      form.paymentMethod,
      trimmedUpi,
      trimmedRemarks,
    ]
  );

  const scope = `create:${activeFpcId}:${userId}`;
  const getIdempotencyKey = () => getOrCreateFarmerPurchaseIdempotencyKey(scope, fingerprint);
  const clearIdempotencyKey = () => clearFarmerPurchaseIdempotencyKey(scope);

  const hasBlockingIssues = (quote?.blockingIssues.length ?? 0) > 0;
  const canSubmit = Boolean(
    quote &&
      quote.canSubmit &&
      !hasBlockingIssues &&
      (form.paymentMethod !== 'Upi' || trimmedUpi.length > 0) &&
      (form.paymentMethod !== 'FarmerWallet' || quote.walletSufficient)
  );

  return {
    form,
    effectiveStoreId,
    updateForm,
    quote,
    isQuoteFetching,
    isQuoteError,
    quoteError,
    refetchQuote,
    canQuote,
    canSubmit,
    getIdempotencyKey,
    clearIdempotencyKey,
  };
}
