import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, PageHeader } from '../../../shared/components';
import { getCurrentFinancialYearStart } from '../../../shared/utils/financialYear';
import { useGetBusinessCatalogQuery } from '../../onboarding/api/businessCatalogApi';
import { useGetFarmerDetailByIdQuery } from '../../farmers/api/farmersApi';
import {
  useGetEligibleWarehousesQuery,
  usePreviewPurchaseVoucherTaxQuery,
  useSavePurchaseVoucherDraftMutation,
  useSubmitPurchaseVoucherMutation,
} from '../api/procurementApi';
import type {
  EligibleFarmerOptionDto,
  PreviewPurchaseVoucherTaxRequest,
  PurchaseVoucherDetailDto,
} from '../types/procurement.types';
import type { FarmerLookupResultItem } from '../../farmers/components/lookup/FarmerLookupSelect';
import type { EntityLookupOption } from '../../../shared/types/entityLookup.types';
import { producePurchaseDraftSchema } from '../schemas/producePurchase.schema';
import { ProcurementStepTabs } from '../components/ProcurementStepTabs';
import { PurchaseLineModal, type DraftPurchaseLine } from '../components/PurchaseLineModal';
import { PurchaseReceiptCard } from '../components/PurchaseReceiptCard';
import {
  ProducePurchaseEntryStep,
  type PurchaseDraftState,
} from '../components/entry/ProducePurchaseEntryStep';
import { ProducePurchaseReviewStep } from '../components/entry/ProducePurchaseReviewStep';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ProducePurchasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedFarmerId = searchParams.get('farmerId') ?? '';

  const [step, setStep] = useState<'entry' | 'review' | 'receipt'>('entry');
  const [draft, setDraft] = useState<PurchaseDraftState>(() => ({
    farmerId: preselectedFarmerId,
    purchaseDate: getTodayIso(),
    paymentMethod: 'FarmerWallet',
    lines: [],
  }));
  const updateDraft = <K extends keyof PurchaseDraftState>(
    key: K,
    value: PurchaseDraftState[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<DraftPurchaseLine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedVoucher, setSubmittedVoucher] = useState<PurchaseVoucherDetailDto | null>(null);
  const [selectedFarmerState, setSelectedFarmerState] = useState<EligibleFarmerOptionDto | null>(null);

  const { data: preselectedFarmerDetail } = useGetFarmerDetailByIdQuery(preselectedFarmerId, {
    skip: !preselectedFarmerId || selectedFarmerState?.id === preselectedFarmerId,
  });
  const { data: warehouses = [] } = useGetEligibleWarehousesQuery();
  const { data: businessCatalog } = useGetBusinessCatalogQuery();
  const commodities = useMemo(
    () =>
      (businessCatalog?.commodities ?? []).filter(
        (c) => c.isActive && c.itemKind === 'PRODUCE'
      ),
    [businessCatalog?.commodities]
  );

  const [saveDraft, { isLoading: isSaving }] = useSavePurchaseVoucherDraftMutation();
  const [submitVoucher, { isLoading: isSubmitting }] = useSubmitPurchaseVoucherMutation();

  const fyStart = getCurrentFinancialYearStart();
  const minDate = `${fyStart}-04-01`;
  const maxDate = getTodayIso();

  const selectedFarmer = useMemo<EligibleFarmerOptionDto | null>(() => {
    if (!draft.farmerId) return null;
    if (selectedFarmerState?.id === draft.farmerId) return selectedFarmerState;
    if (preselectedFarmerDetail?.id === draft.farmerId) {
      return {
        id: preselectedFarmerDetail.id,
        memberCode: preselectedFarmerDetail.memberCode,
        fullName: preselectedFarmerDetail.fullName,
        village: preselectedFarmerDetail.village,
      };
    }
    return null;
  }, [draft.farmerId, preselectedFarmerDetail, selectedFarmerState]);

  const selectedFarmerFallback = useMemo<EntityLookupOption<FarmerLookupResultItem> | null>(() => {
    if (!selectedFarmer) return null;
    return {
      value: selectedFarmer.id,
      label: `${selectedFarmer.fullName} · ${selectedFarmer.memberCode}`,
      description: selectedFarmer.village || undefined,
      raw: selectedFarmer,
    };
  }, [selectedFarmer]);

  // Build backend-authoritative GST preview request and debounce calls by 300ms.
  const previewRequest = useMemo<{ key: string; body: PreviewPurchaseVoucherTaxRequest } | null>(() => {
    if (!draft.farmerId || !draft.purchaseDate || draft.lines.length === 0) return null;
    if (draft.purchaseDate < minDate || draft.purchaseDate > maxDate) return null;
    const body: PreviewPurchaseVoucherTaxRequest = {
      farmerId: draft.farmerId,
      purchaseDate: draft.purchaseDate,
      lines: draft.lines.map((l) => ({
        commodityId: l.commodityId,
        storeId: l.storeId,
        enteredQuantity: l.enteredQuantity,
        enteredUnit: l.enteredUnit,
        unitRate: l.unitRate,
      })),
    };
    return { key: JSON.stringify(body), body };
  }, [draft.farmerId, draft.lines, draft.purchaseDate, maxDate, minDate]);

  const [debouncedPreview, setDebouncedPreview] = useState<{
    key: string;
    body: PreviewPurchaseVoucherTaxRequest;
  } | null>(null);

  useEffect(() => {
    if (!previewRequest) return;
    const timer = window.setTimeout(() => {
      setDebouncedPreview(previewRequest);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [previewRequest]);

  const {
    data: taxPreviewData,
    isFetching: isPreviewFetching,
    error: taxPreviewQueryError,
    refetch: refetchTaxPreview,
  } = usePreviewPurchaseVoucherTaxQuery(debouncedPreview?.body as PreviewPurchaseVoucherTaxRequest, {
    skip: !previewRequest || !debouncedPreview || step !== 'entry',
  });

  const isPreviewStale = Boolean(
    previewRequest && (!debouncedPreview || previewRequest.key !== debouncedPreview.key)
  );
  const effectiveTaxPreview =
    !previewRequest || isPreviewStale || isPreviewFetching ? null : (taxPreviewData ?? null);
  const isPreviewLoading = Boolean(previewRequest && (isPreviewStale || isPreviewFetching));
  const previewErrorMessage =
    !isPreviewStale && !isPreviewFetching && taxPreviewQueryError
      ? (taxPreviewQueryError as { data?: { message?: string } })?.data?.message ??
        'Unable to calculate GST preview from server. Totals will be calculated on save.'
      : null;

  const handleSaveLine = (saved: DraftPurchaseLine) => {
    setDraft((prev) => {
      const exists = prev.lines.some((l) => l.clientId === saved.clientId);
      const nextLines = exists
        ? prev.lines.map((l) => (l.clientId === saved.clientId ? saved : l))
        : [...prev.lines, saved];
      return { ...prev, lines: nextLines };
    });
    setEditingLine(null);
  };

  const handleRemoveLine = (clientId: string) => {
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.length <= 1 ? prev.lines : prev.lines.filter((l) => l.clientId !== clientId),
    }));
  };

  const saveDraftPayload = () =>
    saveDraft({
      voucherId: submittedVoucher?.id ?? null,
      farmerId: draft.farmerId,
      purchaseDate: draft.purchaseDate,
      paymentMethod: draft.paymentMethod,
      lines: draft.lines.map((l) => ({
        commodityId: l.commodityId,
        storeId: l.storeId,
        enteredQuantity: l.enteredQuantity,
        enteredUnit: l.enteredUnit,
        unitRate: l.unitRate,
      })),
    }).unwrap();

  const handleProceedToReview = async () => {
    setError(null);
    if (!draft.purchaseDate || draft.purchaseDate < minDate || draft.purchaseDate > maxDate) {
      setError(`Purchase date must be between ${minDate} and ${maxDate} (current Indian FY).`);
      return;
    }

    const parsed = producePurchaseDraftSchema.safeParse({
      farmerId: draft.farmerId,
      purchaseDate: draft.purchaseDate,
      paymentMethod: draft.paymentMethod,
      lines: draft.lines.map((l) => ({
        commodityId: l.commodityId,
        storeId: l.storeId,
        enteredQuantity: l.enteredQuantity,
        enteredUnit: l.enteredUnit,
        unitRate: l.unitRate,
      })),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the produce purchase details.');
      return;
    }

    const seenPairs = new Set<string>();
    for (const line of draft.lines) {
      const pairKey = `${line.commodityId}|${line.storeId}`;
      if (seenPairs.has(pairKey)) {
        setError(
          'Duplicate commodity and receiving godown combinations are not allowed. Update the existing line instead.'
        );
        return;
      }
      seenPairs.add(pairKey);
    }

    try {
      const saved = await saveDraftPayload();
      setSubmittedVoucher(saved);
      setStep('review');
    } catch (err: unknown) {
      setError(
        (err as { data?: { message?: string } })?.data?.message ??
          'Unable to save purchase draft before review.'
      );
    }
  };

  const handleConfirmPurchase = async () => {
    setError(null);
    try {
      const saved = await saveDraftPayload();
      const submitted = await submitVoucher(saved.id).unwrap();
      setSubmittedVoucher(submitted);
      setStep('receipt');
    } catch (err: unknown) {
      setError(
        (err as { data?: { message?: string } })?.data?.message ??
          'Unable to submit produce purchase. Please verify details and try again.'
      );
    }
  };

  const hasSubmittedReceipt = Boolean(submittedVoucher && submittedVoucher.status !== 'Draft');
  const canReview = Boolean(draft.farmerId && draft.lines.length > 0 && submittedVoucher);
  const isBusy = isSaving || isSubmitting;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Farmer Management"
        title={
          step === 'entry'
            ? 'Enter produce purchase'
            : step === 'review'
              ? 'Review produce purchase'
              : 'Produce purchase receipt'
        }
        description={
          step === 'entry'
            ? 'Record received produce and choose how the farmer will be paid.'
            : step === 'review'
              ? 'Verify the server-calculated totals, quantities, and payment before submitting.'
              : 'Voucher reserved and submitted for approval.'
        }
        actions={
          <>
            {step === 'entry' && (
              <>
                <Button variant="secondary" onClick={() => navigate('/fpc/procurement')}>
                  Back
                </Button>
                <Button variant="primary" onClick={handleProceedToReview} disabled={isBusy}>
                  Review purchase
                </Button>
              </>
            )}
            {step === 'review' && (
              <>
                <Button variant="secondary" onClick={() => setStep('entry')} disabled={isBusy}>
                  Edit purchase
                </Button>
                <Button variant="primary" onClick={handleConfirmPurchase} disabled={isBusy}>
                  {isBusy ? 'Submitting...' : 'Confirm purchase'}
                </Button>
              </>
            )}
            {step === 'receipt' && (
              <>
                <Link to="/fpc/procurement">
                  <Button variant="primary">Go to Approval queue</Button>
                </Link>
                <Button
                  variant="secondary"
                  onClick={() => {
                    updateDraft('lines', []);
                    setSubmittedVoucher(null);
                    setStep('entry');
                  }}
                >
                  New purchase
                </Button>
              </>
            )}
          </>
        }
      />

      <ProcurementStepTabs
        active={step}
        canReview={canReview && !hasSubmittedReceipt}
        hasReceipt={hasSubmittedReceipt}
        onSelectStep={(next) => {
          if (next === 'entry' && !hasSubmittedReceipt) setStep('entry');
          if (next === 'review' && canReview && !hasSubmittedReceipt) setStep('review');
          if (next === 'receipt' && hasSubmittedReceipt) setStep('receipt');
        }}
      />

      {error && <Alert tone="danger">{error}</Alert>}

      {step === 'entry' && (
        <ProducePurchaseEntryStep
          draft={draft}
          selectedFarmerFallback={selectedFarmerFallback}
          minDate={minDate}
          maxDate={maxDate}
          taxPreview={effectiveTaxPreview}
          isPreviewLoading={isPreviewLoading}
          previewError={previewErrorMessage}
          onRetryPreview={() => {
            if (debouncedPreview) void refetchTaxPreview();
          }}
          onUpdateDraft={updateDraft}
          onSelectFarmer={(farmerId, farmer) => {
            updateDraft('farmerId', farmerId);
            setSelectedFarmerState(
              farmer
                ? {
                    id: farmer.id,
                    memberCode: farmer.memberCode,
                    fullName: farmer.fullName,
                    village: farmer.village,
                  }
                : null
            );
          }}
          onAddItem={() => {
            setEditingLine(null);
            setLineModalOpen(true);
          }}
          onEditLine={(line) => {
            setEditingLine(line);
            setLineModalOpen(true);
          }}
          onRemoveLine={handleRemoveLine}
        />
      )}

      {step === 'review' && submittedVoucher && (
        <ProducePurchaseReviewStep
          selectedFarmer={selectedFarmer}
          voucher={submittedVoucher}
        />
      )}

      {step === 'receipt' && submittedVoucher && (
        <PurchaseReceiptCard voucher={submittedVoucher} />
      )}

      <PurchaseLineModal
        key={editingLine?.clientId ?? (lineModalOpen ? 'new' : 'closed')}
        isOpen={lineModalOpen}
        onClose={() => {
          setLineModalOpen(false);
          setEditingLine(null);
        }}
        onSave={handleSaveLine}
        initialLine={editingLine}
        existingLines={draft.lines}
        commodities={commodities}
        warehouses={warehouses}
      />
    </div>
  );
}

export default ProducePurchasePage;
