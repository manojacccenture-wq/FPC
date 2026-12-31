import '../inventory.css';
import React, { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  PageLoadingFallback,
} from '../../../shared/components';
import {
  useGetInventoryTransferByIdQuery,
  useGetStockTransferPolicyQuery,
} from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { StockTransferActionPanel } from '../components/transfers/detail/StockTransferActionPanel';
import { StockTransferAuditSections } from '../components/transfers/detail/StockTransferAuditSections';
import { StockTransferBalanceCards } from '../components/transfers/detail/StockTransferBalanceCards';
import { StockTransferInfoCards } from '../components/transfers/detail/StockTransferInfoCards';
import { StockTransferLedgerSection } from '../components/transfers/detail/StockTransferLedgerSection';
import { StockTransferMovementsModal } from '../components/transfers/detail/StockTransferMovementsModal';
import { StockTransferStatusBanner } from '../components/transfers/detail/StockTransferStatusBanner';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import {
  isPostedTransferStatus,
  transferStatusLabel,
} from '../utils/stockTransferFormat';

export const StockTransferDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, canUpdate, canApprove } = useInventoryPermissions();

  const [movementOpen, setMovementOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(() => {
    const state = location.state as { justSubmitted?: boolean } | null;
    return state?.justSubmitted
      ? 'Transfer submitted for approval. Stock will not change until an authorized approver posts it.'
      : null;
  });

  const { data: detail, isLoading, isError, refetch } = useGetInventoryTransferByIdQuery(
    { id: id ?? '' },
    { skip: !id }
  );
  const policyQuery = useGetStockTransferPolicyQuery(undefined, {
    skip: !detail || detail.status !== 'Pending',
  });

  if (isLoading) {
    return (
      <div className="inventory-page">
        <PageLoadingFallback />
      </div>
    );
  }

  if (isError || !detail) {
    return (
      <div className="inventory-page">
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <Alert tone="danger" variant="soft" size="sm" className="max-w-lg">
            Unable to load this stock transfer.
          </Alert>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(INVENTORY_ROUTES.transfers)}
            >
              Transfer Register
            </Button>
            <Button type="button" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const posted = isPostedTransferStatus(detail.status);
  const pageTitle =
    detail.status === 'Completed'
      ? 'Transfer completed'
      : detail.status === 'Pending'
        ? 'Stock Transfer Review'
        : detail.status === 'Draft'
          ? 'Stock Transfer Draft'
          : `Stock Transfer · ${transferStatusLabel(detail.status)}`;
  const pageSubtitle =
    detail.status === 'Completed'
      ? `${detail.referenceNumber} posted and both godown balances updated`
      : detail.status === 'Pending'
        ? `Review stock and approve or reject ${detail.referenceNumber}.`
        : detail.status === 'Draft'
          ? `Continue or cancel draft ${detail.referenceNumber}. Stock is unchanged.`
          : `${detail.referenceNumber} · ${transferStatusLabel(detail.status)}`;

  return (
    <div className="inventory-page">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        leadingIcon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
        className="self-start h-auto p-0 min-w-0 text-xs font-semibold text-brand hover:text-brand-hover hover:bg-transparent hover:underline"
        onClick={() => navigate(INVENTORY_ROUTES.transfers)}
      >
        Back to Stock Transfers
      </Button>

      <div className="inventory-godown-header">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">{pageTitle}</h1>
          <p className="inventory-page-subtitle">{pageSubtitle}</p>
        </div>
        <div className="inventory-actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(INVENTORY_ROUTES.transfers)}
          >
            Transfer Register
          </Button>
        </div>
      </div>

      {bannerMsg && (
        <Alert tone="success" variant="soft" size="sm" onClose={() => setBannerMsg(null)}>
          {bannerMsg}
        </Alert>
      )}

      <StockTransferStatusBanner detail={detail} />

      {posted && <StockTransferBalanceCards detail={detail} />}

      <StockTransferInfoCards detail={detail} />

      {posted && (
        <StockTransferLedgerSection
          detail={detail}
          onViewMovements={() => setMovementOpen(true)}
          onOpenGodowns={() => navigate(INVENTORY_ROUTES.godowns)}
        />
      )}

      <StockTransferActionPanel
        key={`${detail.id}-${detail.status}-${detail.reversibleQuantity}`}
        detail={detail}
        currentUserId={currentUser?.userId}
        canUpdate={canUpdate}
        canApprove={canApprove}
        policy={policyQuery.data}
        policyLoading={policyQuery.isLoading}
        policyError={policyQuery.isError}
        onRetryPolicy={() => {
          void policyQuery.refetch();
        }}
        onDone={setBannerMsg}
      />

      <StockTransferAuditSections detail={detail} />

      <StockTransferMovementsModal
        detail={movementOpen ? detail : null}
        onClose={() => setMovementOpen(false)}
      />
    </div>
  );
};

export default StockTransferDetailPage;
