import React from 'react';
import { StatCard, StatCardGrid } from '../../../../../shared/components';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import {
  formatQuantityOrDash,
  isReversedTransferStatus,
} from '../../../utils/stockTransferFormat';

interface StockTransferBalanceCardsProps {
  detail: StockTransferDetailDto;
}

export const StockTransferBalanceCards: React.FC<StockTransferBalanceCardsProps> = ({ detail }) => {
  const posting = detail.posting;
  const isReversed = isReversedTransferStatus(detail.status);

  return (
    <section aria-label="Transfer balance summary">
      <StatCardGrid columns={4}>
        <StatCard
          label="Source balance before"
          value={formatQuantityOrDash(posting?.sourceOnHandBefore, detail.unit)}
          hint={detail.fromStoreName}
        />
        <StatCard
          label="Transferred quantity"
          value={`${formatInventoryQuantity(detail.quantity)} ${detail.unit}`}
          hint={isReversed ? 'Originally posted' : 'Posted once'}
        />
        <StatCard
          label="Source balance after"
          value={formatQuantityOrDash(posting?.sourceOnHandAfter, detail.unit)}
          hint={detail.fromStoreName}
        />
        <StatCard
          label="Destination after"
          value={formatQuantityOrDash(posting?.destinationOnHandAfter, detail.unit)}
          hint={detail.toStoreName}
        />
      </StatCardGrid>
    </section>
  );
};
