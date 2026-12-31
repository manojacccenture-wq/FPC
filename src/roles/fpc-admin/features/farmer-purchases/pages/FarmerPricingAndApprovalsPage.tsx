import { useNavigate } from 'react-router-dom';
import { Alert, Button, PageHeader, TabNav } from '../../../../../shared/components';
import { FarmerPricingModal } from '../../../../../features/farmer-purchases/components/manage/FarmerPricingModal';
import { ProductApprovalModal } from '../../../../../features/farmer-purchases/components/manage/ProductApprovalModal';
import { ApprovalHistoryModal } from '../../../../../features/farmer-purchases/components/manage/ApprovalHistoryModal';
import { StoreBatchIntakeModal } from '../../../../../features/farmer-purchases/components/manage/StoreBatchIntakeModal';
import { useFarmerPricingApprovals } from '../hooks/useFarmerPricingApprovals';
import { ApprovalsTab } from '../components/ApprovalsTab';
import { BatchesTab } from '../components/BatchesTab';
import { PricingTab } from '../components/PricingTab';

export function FarmerPricingAndApprovalsPage() {
  const navigate = useNavigate();
  const state = useFarmerPricingApprovals();
  const { activeTab, handleTabChange, actionError, actionSuccess, modals, mutations, handlers } = state;
  const { storeOptions, productOptions } = state;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Pricing & Product Approvals"
        description="Manage store-wise GST-inclusive farmer selling prices, control farmer product visibility, and inspect store batch stock."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-tour="fo-purchase-history"
              onClick={() => navigate('/fpc/procurement/farmer-orders/history')}
            >
              Purchase History
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              data-tour="fo-farmer-products"
              onClick={() => navigate('/fpc/procurement/farmer-orders')}
            >
              Farmer Products
            </Button>
          </div>
        }
      />

      {actionError && (
        <Alert tone="danger" variant="bordered">
          {actionError}
        </Alert>
      )}
      {actionSuccess && (
        <Alert tone="success" variant="bordered">
          {actionSuccess}
        </Alert>
      )}

      <TabNav
        items={[
          { key: 'pricing', label: 'Store-wise Selling Prices' },
          { key: 'approvals', label: 'Product Approvals' },
          { key: 'batches', label: 'Store Input Batches' },
        ]}
        activeKey={activeTab}
        onChange={handleTabChange}
        ariaLabel="Farmer pricing and approval workspaces"
      />

      {activeTab === 'pricing' && <PricingTab state={state} />}
      {activeTab === 'approvals' && <ApprovalsTab state={state} />}
      {activeTab === 'batches' && <BatchesTab state={state} />}

      {modals.pricingModal.open && (
        <FarmerPricingModal
          isOpen
          initial={modals.pricingModal.initial}
          products={productOptions}
          stores={storeOptions}
          isLoading={mutations.isSavingPrice}
          onClose={modals.closePricingModal}
          onSubmit={handlers.handlePriceSubmit}
        />
      )}
      {modals.approvalTarget && (
        <ProductApprovalModal
          isOpen
          item={modals.approvalTarget}
          isLoading={mutations.isUpdatingApproval}
          onClose={() => modals.setApprovalTarget(null)}
          onSubmit={handlers.handleApprovalSubmit}
        />
      )}
      {modals.historyTarget && (
        <ApprovalHistoryModal
          productId={modals.historyTarget.productId}
          productName={modals.historyTarget.name}
          onClose={() => modals.setHistoryTarget(null)}
        />
      )}
      {modals.batchModalOpen && (
        <StoreBatchIntakeModal
          isOpen
          stores={storeOptions}
          products={productOptions}
          isLoading={mutations.isCreatingBatch}
          onClose={() => modals.setBatchModalOpen(false)}
          onSubmit={handlers.handleBatchSubmit}
        />
      )}
    </div>
  );
}

export default FarmerPricingAndApprovalsPage;
