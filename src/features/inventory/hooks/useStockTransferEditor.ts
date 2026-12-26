import { useCallback, useState } from 'react';
import {
  useCreateTransferDraftMutation,
  usePreviewStockTransferMutation,
  useSubmitTransferRequestMutation,
  useUpdateTransferDraftMutation,
} from '../api/inventoryApi';
import type {
  StockDomain,
  StockTransferDetailDto,
  StockTransferFormState,
  StockTransferPreviewDto,
  TransferPurpose,
} from '../types/inventory.types';
import {
  createClientKey,
  extractApiErrorMessage,
} from '../utils/stockTransferFormat';
import {
  validateTransferInformation,
  validateTransferItem,
} from '../utils/stockTransferValidation';
import { useStockTransferOptions } from './useStockTransferOptions';

type EditorStep = 1 | 2 | 3 | 4;

interface UseStockTransferEditorArgs {
  initialDraft?: StockTransferDetailDto;
  onSubmitted?: (id: string) => void;
}

const initialFormFromDraft = (draft?: StockTransferDetailDto | null): StockTransferFormState => ({
  stockDomain: draft?.stockDomain ?? 'Produce',
  transferPurpose: draft?.transferPurpose ?? 'Standard',
  itemRefId: draft?.itemRefId ?? '',
  itemLabel: draft ? `${draft.itemName} · ${draft.itemCode}` : '',
  itemUnit: draft?.unit ?? 'kg',
  fromStoreId: draft?.fromStoreId ?? '',
  toStoreId: draft?.toStoreId ?? '',
  quantity: draft ? String(draft.quantity) : '',
  expiredExceptionReason: draft?.expiredExceptionReason ?? '',
  remarks: draft?.remarks ?? '',
});

export function useStockTransferEditor({
  initialDraft,
  onSubmitted,
}: UseStockTransferEditorArgs = {}) {
  const [step, setStep] = useState<EditorStep>(1);
  const [form, setForm] = useState<StockTransferFormState>(() =>
    initialFormFromDraft(initialDraft)
  );
  const [draftId, setDraftId] = useState<string | null>(initialDraft?.id ?? null);
  const [draftReference, setDraftReference] = useState<string | null>(
    initialDraft?.referenceNumber ?? null
  );
  const [idempotencyKey] = useState(() => createClientKey('trf'));
  const [preview, setPreview] = useState<StockTransferPreviewDto | null>(null);
  const [itemSearch, setItemSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null);

  const options = useStockTransferOptions({
    stockDomain: form.stockDomain,
    transferPurpose: form.transferPurpose,
    itemSearch,
  });

  const [previewStockTransfer, { isLoading: isPreviewing }] = usePreviewStockTransferMutation();
  const [createDraft, { isLoading: isCreating }] = useCreateTransferDraftMutation();
  const [updateDraft, { isLoading: isUpdating }] = useUpdateTransferDraftMutation();
  const [submitTransfer, { isLoading: isSubmitting }] = useSubmitTransferRequestMutation();

  const isSavingDraft = isCreating || isUpdating;
  const busy = isPreviewing || isSavingDraft || isSubmitting;

  const clearError = useCallback(() => setErrorMsg(null), []);

  const updateForm = (patch: Partial<StockTransferFormState>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setPreview(null);
    setErrorMsg(null);
  };

  const handleDomainChange = (nextDomain: StockDomain) => {
    const nextPurpose: TransferPurpose =
      nextDomain === 'Produce' && form.transferPurpose === 'QuarantineDisposal'
        ? 'Standard'
        : form.transferPurpose;
    updateForm({
      stockDomain: nextDomain,
      transferPurpose: nextPurpose,
      itemRefId: '',
      itemLabel: '',
      itemUnit: 'kg',
    });
    setItemSearch('');
  };

  const handlePurposeChange = (nextPurpose: TransferPurpose) => {
    updateForm({ transferPurpose: nextPurpose, toStoreId: '' });
  };

  const handleItemChange = (itemId: string) => {
    const selection = options.resolveItemSelection(itemId);
    updateForm({
      itemRefId: itemId,
      itemLabel: selection?.label ?? '',
      itemUnit: selection?.unit ?? (form.stockDomain === 'Produce' ? 'kg' : 'unit'),
    });
  };

  const handleNextFromInformation = () => {
    const error = validateTransferInformation(form);
    if (error) {
      setErrorMsg(error);
      return;
    }
    setErrorMsg(null);
    setStep(2);
  };

  const saveDraftForCurrentForm = async (): Promise<boolean> => {
    const quantity = Number(form.quantity);
    const includeExpired = form.transferPurpose === 'QuarantineDisposal';
    const expiredExceptionReason = includeExpired
      ? form.expiredExceptionReason.trim()
      : undefined;
    const remarks = form.remarks.trim() || undefined;

    setDraftSaveError(null);
    try {
      if (draftId) {
        const updated = await updateDraft({
          id: draftId,
          data: {
            transferPurpose: form.transferPurpose,
            itemRefId: form.itemRefId,
            fromStoreId: form.fromStoreId,
            toStoreId: form.toStoreId,
            quantity,
            batchSelectionMode: 'FEFO',
            includeExpired,
            expiredExceptionReason,
            remarks,
          },
        }).unwrap();
        setDraftId(updated.id);
        setDraftReference(updated.referenceNumber);
      } else {
        const created = await createDraft({
          stockDomain: form.stockDomain,
          transferPurpose: form.transferPurpose,
          itemRefId: form.itemRefId,
          fromStoreId: form.fromStoreId,
          toStoreId: form.toStoreId,
          quantity,
          batchSelectionMode: 'FEFO',
          includeExpired,
          expiredExceptionReason,
          remarks,
          idempotencyKey,
        }).unwrap();
        setDraftId(created.id);
        setDraftReference(created.referenceNumber);
      }
      return true;
    } catch (err) {
      setDraftSaveError(extractApiErrorMessage(err, 'Unable to save the transfer draft.'));
      return false;
    }
  };

  const handleValidateStock = async () => {
    setErrorMsg(null);
    setDraftSaveError(null);
    const validationError = validateTransferItem(form);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const quantity = Number(form.quantity);
    const includeExpired = form.transferPurpose === 'QuarantineDisposal';
    const expiredExceptionReason = includeExpired
      ? form.expiredExceptionReason.trim()
      : undefined;

    const previewRequest = previewStockTransfer({
      stockDomain: form.stockDomain,
      transferPurpose: form.transferPurpose,
      itemRefId: form.itemRefId,
      fromStoreId: form.fromStoreId,
      toStoreId: form.toStoreId,
      quantity,
      batchSelectionMode: 'FEFO',
      includeExpired,
      expiredExceptionReason,
    })
      .unwrap()
      .then((result) => {
        setPreview(result);
        setStep(3);
      })
      .catch((err) => {
        setErrorMsg(extractApiErrorMessage(err, 'Unable to validate transfer stock.'));
      });

    const draftRequest = saveDraftForCurrentForm();

    await Promise.allSettled([previewRequest, draftRequest]);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!draftId || !preview?.isValid) {
      setErrorMsg('Validate the stock before submitting this transfer.');
      return;
    }
    try {
      await submitTransfer(draftId).unwrap();
      onSubmitted?.(draftId);
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Unable to submit the transfer for approval.'));
    }
  };

  const selectedItemFallback = form.itemRefId
    ? { value: form.itemRefId, label: form.itemLabel || 'Selected item' }
    : null;

  return {
    step,
    form,
    draftId,
    draftReference,
    preview,
    itemSearch,
    setItemSearch,
    errorMsg,
    draftSaveError,
    clearError,
    isPreviewing,
    isSavingDraft,
    isSubmitting,
    busy,
    pageTitle: initialDraft ? 'Edit Stock Transfer' : 'Create Stock Transfer',
    quantityValue: Number(form.quantity) || 0,
    godownOptions: options.godownOptions,
    destinationOptions: options.destinationOptions,
    itemOptions: options.itemOptions,
    selectedItemFallback,
    godownsLoading: options.godownsLoading,
    godownsError: options.godownsError,
    refetchGodowns: options.refetchGodowns,
    itemsLoading: options.itemsLoading,
    itemsError: options.itemsError,
    refetchItems: options.refetchItems,
    updateForm,
    handleDomainChange,
    handlePurposeChange,
    handleItemChange,
    handleNextFromInformation,
    handleValidateStock,
    retrySaveDraft: saveDraftForCurrentForm,
    handleSubmit,
    goToInformation: () => {
      setPreview(null);
      setErrorMsg(null);
      setStep(1);
    },
    goToItems: () => {
      setPreview(null);
      setErrorMsg(null);
      setStep(2);
    },
    goToReview: () => {
      if (preview?.isValid) setStep(4);
    },
  };
}
