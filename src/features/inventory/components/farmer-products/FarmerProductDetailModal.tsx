import React, { useState } from 'react';
import { Button, Modal } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { useGetInventoryFarmerProductDetailQuery } from '../../api/inventoryApi';
import type { InventoryFarmerProductDetailDto } from '../../types/inventory.types';
import {
  costBasisLabel,
  farmerProductCategoryLabel,
  farmerProductStatusClass,
  farmerProductStatusLabel,
} from '../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';
import {
  FarmerProductBatchesSection,
  FarmerProductGodownStockSection,
  FarmerProductMovementsSection,
  FarmerProductSuppliersSection,
} from './FarmerProductDetailTables';
import { LotLineageModal } from './LotLineageModal';

interface FarmerProductDetailModalProps {
  inputProductId: string | null;
  storeId?: string;
  canUpdate: boolean;
  onClose: () => void;
  onEditSettings: (detail: InventoryFarmerProductDetailDto) => void;
  onOpenFullMovements: (inputProductId: string) => void;
}

export const FarmerProductDetailModal: React.FC<FarmerProductDetailModalProps> = ({
  inputProductId,
  storeId,
  canUpdate,
  onClose,
  onEditSettings,
  onOpenFullMovements,
}) => {
  const { data: detail, isLoading, isError, refetch } = useGetInventoryFarmerProductDetailQuery(
    { inputProductId: inputProductId ?? '', storeId },
    { skip: !inputProductId }
  );
  const [lineageBatch, setLineageBatch] = useState<{
    rootLotId: string;
    batchNumber: string;
  } | null>(null);

  return (
    <>
    <Modal
      isOpen={Boolean(inputProductId)}
      onClose={onClose}
      title={detail ? detail.name : 'Farmer Product Details'}
      description={
        detail
          ? `${detail.sku} · ${farmerProductCategoryLabel(detail.category)} · Unit: ${detail.unit}`
          : undefined
      }
      size="2xl"
      showCloseButton
      footer={
        <>
          {detail && canUpdate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditSettings(detail)}
            >
              Edit settings
            </Button>
          )}
          <Button type="button" variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {isLoading && <p className="inventory-empty-state">Loading product details…</p>}
      {isError && (
        <div className="inventory-form-error" role="alert">
          Could not load product details.{' '}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      )}
      {!isLoading && !isError && detail && (
        <div className="inventory-fp-detail">
          <div className="inventory-fp-detail__summary">
            <dl className="inventory-detail-list">
              <dt>Status</dt>
              <dd>
                <span className={`inventory-status ${farmerProductStatusClass(detail.stockStatus)}`}>
                  {farmerProductStatusLabel(detail.stockStatus)}
                </span>
              </dd>
              <dt>On hand</dt>
              <dd>
                {formatInventoryQuantity(detail.onHandQuantity)} {detail.unit}
              </dd>
              <dt>Reserved</dt>
              <dd>
                {formatInventoryQuantity(detail.reservedQuantity)} {detail.unit}
              </dd>
              <dt>Available</dt>
              <dd>
                {formatInventoryQuantity(detail.availableQuantity)} {detail.unit}
              </dd>
              <dt>Reorder level</dt>
              <dd>
                {detail.reorderLevel !== null
                  ? `${formatInventoryQuantity(detail.reorderLevel)} ${detail.unit}`
                  : 'Not configured'}
              </dd>
              <dt>Purchase value</dt>
              <dd>
                {detail.purchaseValue !== null
                  ? formatIndianCurrency(detail.purchaseValue, { stripZeroDecimals: true })
                  : 'Not configured'}
              </dd>
              <dt>Cost basis</dt>
              <dd>{costBasisLabel(detail.costBasis)}</dd>
              <dt>Tracking</dt>
              <dd>
                {[
                  detail.isBatchTracked ? 'Batch' : null,
                  detail.isExpiryTracked ? 'Expiry' : null,
                  detail.isManufacturingDateTracked ? 'Mfg date' : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Standard'}
              </dd>
            </dl>
          </div>

          <FarmerProductGodownStockSection stocks={detail.stocks} unit={detail.unit} />

          <FarmerProductBatchesSection
            batches={detail.batches}
            onViewLineage={setLineageBatch}
          />

          <FarmerProductSuppliersSection suppliers={detail.suppliers} />

          <FarmerProductMovementsSection
            movements={detail.recentMovements}
            onViewAll={() => onOpenFullMovements(detail.inputProductId)}
          />
        </div>
      )}
    </Modal>
    <LotLineageModal
      rootLotId={lineageBatch?.rootLotId ?? null}
      batchNumber={lineageBatch?.batchNumber}
      onClose={() => setLineageBatch(null)}
    />
    </>
  );
};
