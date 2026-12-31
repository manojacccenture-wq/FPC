import '../inventory.css';
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  PageLoadingFallback,
} from '../../../shared/components';
import { useGetInventoryTransferByIdQuery } from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { StockTransferInformationStep } from '../components/transfers/create/StockTransferInformationStep';
import { StockTransferItemStep } from '../components/transfers/create/StockTransferItemStep';
import { StockTransferReviewStep } from '../components/transfers/create/StockTransferReviewStep';
import { StockTransferStepper } from '../components/transfers/create/StockTransferStepper';
import { StockTransferValidationStep } from '../components/transfers/create/StockTransferValidationStep';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import { useStockTransferEditor } from '../hooks/useStockTransferEditor';
import type { StockTransferDetailDto } from '../types/inventory.types';

interface StockTransferEditorProps {
  initialDraft?: StockTransferDetailDto;
}

const StockTransferEditor: React.FC<StockTransferEditorProps> = ({ initialDraft }) => {
  const navigate = useNavigate();
  const { currentUser, canApprove } = useInventoryPermissions();

  const editor = useStockTransferEditor({
    initialDraft,
    onSubmitted: (id) =>
      navigate(INVENTORY_ROUTES.transferDetail(id), { state: { justSubmitted: true } }),
  });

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
          <h1 className="inventory-page-title">{editor.pageTitle}</h1>
          <p className="inventory-page-subtitle">
            Review stock, validate both godowns and confirm the transfer.
          </p>
        </div>
      </div>

      <StockTransferStepper currentStep={editor.step} />

      {editor.errorMsg && (
        <Alert tone="danger" variant="bordered" size="sm" onClose={editor.clearError}>
          {editor.errorMsg}
        </Alert>
      )}

      {editor.step === 1 && (
        <StockTransferInformationStep
          form={editor.form}
          initialDraft={initialDraft}
          currentUserName={currentUser?.fullName}
          canApprove={canApprove}
          busy={editor.busy}
          godownOptions={editor.godownOptions}
          destinationOptions={editor.destinationOptions}
          godownsLoading={editor.godownsLoading}
          godownsError={editor.godownsError}
          onRetryGodowns={editor.refetchGodowns}
          onChange={editor.updateForm}
          onDomainChange={editor.handleDomainChange}
          onPurposeChange={editor.handlePurposeChange}
          onNext={editor.handleNextFromInformation}
          onCancel={() => navigate(INVENTORY_ROUTES.transfers)}
        />
      )}

      {editor.step === 2 && (
        <StockTransferItemStep
          form={editor.form}
          itemOptions={editor.itemOptions}
          selectedItemFallback={editor.selectedItemFallback}
          itemSearch={editor.itemSearch}
          itemsLoading={editor.itemsLoading}
          itemsError={editor.itemsError}
          onItemSearchChange={editor.setItemSearch}
          onRetryItems={editor.refetchItems}
          onChange={editor.updateForm}
          onItemChange={editor.handleItemChange}
          onBack={editor.goToInformation}
          onValidate={editor.handleValidateStock}
          busy={editor.busy}
          isValidating={editor.isPreviewing || editor.isSavingDraft}
        />
      )}

      {editor.step === 3 && (
        <StockTransferValidationStep
          preview={editor.preview}
          draftSaveError={editor.draftSaveError}
          isSavingDraft={editor.isSavingDraft}
          isPreviewing={editor.isPreviewing}
          onRetrySaveDraft={() => {
            void editor.retrySaveDraft();
          }}
          onBack={editor.goToItems}
          onContinue={editor.goToReview}
        />
      )}

      {editor.step === 4 && editor.preview && (
        <StockTransferReviewStep
          preview={editor.preview}
          quantity={editor.quantityValue}
          form={editor.form}
          currentUserName={currentUser?.fullName}
          draftId={editor.draftId}
          draftReference={editor.draftReference}
          draftSaveError={editor.draftSaveError}
          isSavingDraft={editor.isSavingDraft}
          isPreviewing={editor.isPreviewing}
          isSubmitting={editor.isSubmitting}
          onRetrySaveDraft={() => {
            void editor.retrySaveDraft();
          }}
          onEditInformation={editor.goToInformation}
          onEditItem={editor.goToItems}
          onBack={editor.goToItems}
          onSubmit={editor.handleSubmit}
        />
      )}
    </div>
  );
};

const StockTransferEditLoader: React.FC<{ id: string }> = ({ id }) => {
  const navigate = useNavigate();
  const { data: draft, isLoading, isError, refetch } = useGetInventoryTransferByIdQuery({ id });

  if (isLoading) {
    return (
      <div className="inventory-page">
        <PageLoadingFallback />
      </div>
    );
  }

  if (isError || !draft) {
    return (
      <div className="inventory-page">
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <Alert tone="danger" variant="soft" size="sm" className="max-w-lg">
            Unable to load the transfer draft.
          </Alert>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  if (draft.status !== 'Draft') {
    return (
      <div className="inventory-page">
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-secondary">Only draft transfers can be edited.</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(INVENTORY_ROUTES.transferDetail(draft.id))}
          >
            View Transfer
          </Button>
        </Card>
      </div>
    );
  }

  return <StockTransferEditor key={draft.id} initialDraft={draft} />;
};

export const CreateStockTransferPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  if (id) return <StockTransferEditLoader id={id} />;
  return <StockTransferEditor />;
};

export default CreateStockTransferPage;
