import React from 'react';
import { StatCard, StatCardGrid } from '../../../../../shared/components';
import type { StockTransferPreviewDto } from '../../../types/inventory.types';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { transferDomainLabel } from '../../../utils/stockTransferFormat';

interface StockTransferReviewCardsProps {
  preview: StockTransferPreviewDto;
  quantity: number;
}

export const StockTransferReviewCards: React.FC<StockTransferReviewCardsProps> = ({
  preview,
  quantity,
}) => (
  <StatCardGrid columns={4}>
    <StatCard label="From" value={preview.fromStoreName} hint="Source godown" />
    <StatCard label="To" value={preview.toStoreName} hint="Destination godown" />
    <StatCard
      label={preview.stockDomain === 'Produce' ? 'Commodity' : 'Farmer product'}
      value={preview.itemName}
      hint={`${preview.itemCode} · ${transferDomainLabel(preview.stockDomain)}`}
    />
    <StatCard
      label="Quantity"
      value={`${formatInventoryQuantity(quantity)} ${preview.unit}`}
      hint="Single-item transfer"
    />
  </StatCardGrid>
);
