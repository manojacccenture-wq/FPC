import React from 'react';
import {
  Button,
  Modal,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { formatInventoryDateTime, formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { buildTransferLegSnapshots } from '../../../utils/stockTransferFormat';
import { StockTransferFactList, type StockTransferFact } from '../StockTransferFactList';

interface MovementRow {
  id: string;
  storeName: string;
  direction: string;
  quantity: string;
  movementId: string;
}

interface StockTransferMovementsModalProps {
  detail: StockTransferDetailDto | null;
  onClose: () => void;
}

export const StockTransferMovementsModal: React.FC<StockTransferMovementsModalProps> = ({
  detail,
  onClose,
}) => {
  const facts: StockTransferFact[] = detail
    ? [
        { label: 'Reference', value: detail.referenceNumber },
        { label: 'Status', value: 'Posted' },
        {
          label: 'Posted at',
          value:
            detail.posting?.postedAtUtc || detail.reviewedAtUtc
              ? formatInventoryDateTime(detail.posting?.postedAtUtc || detail.reviewedAtUtc || '')
              : '—',
        },
        {
          label: 'Item',
          value: `${detail.itemName} · ${formatInventoryQuantity(detail.quantity)} ${detail.unit}`,
        },
        { label: 'Route', value: `${detail.fromStoreName} → ${detail.toStoreName}` },
      ]
    : [];

  const movementColumns: TableColumn<MovementRow>[] = detail
    ? [
        { id: 'godown', header: 'Godown', cell: (row) => row.storeName },
        { id: 'direction', header: 'Direction', cell: (row) => row.direction },
        { id: 'quantity', header: 'Quantity', cell: (row) => row.quantity },
        {
          id: 'movementId',
          header: 'Ledger movement ID',
          cell: (row) => (
            <span className="block max-w-[260px] break-all font-mono text-[11px] text-secondary">
              {row.movementId}
            </span>
          ),
        },
      ]
    : [];

  const rows: MovementRow[] = detail
    ? buildTransferLegSnapshots(detail).map((leg) => ({
        id: leg.id,
        storeName: leg.storeName,
        direction: leg.direction === 'out' ? 'Outward (source)' : 'Inward (destination)',
        quantity: `${leg.direction === 'out' ? '-' : '+'}${formatInventoryQuantity(detail.quantity)} ${detail.unit}`,
        movementId: leg.movementId || 'Not available',
      }))
    : [];

  return (
    <Modal
      isOpen={Boolean(detail)}
      onClose={onClose}
      title={
        detail
          ? `Transfer Movement Details · ${detail.referenceNumber}`
          : 'Transfer Movement Details'
      }
      description="Posted ledger movement identifiers for the source and destination godowns."
      size="lg"
      showCloseButton
      footer={
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {detail && (
        <div className="space-y-4">
          <StockTransferFactList facts={facts} />
          <Table<MovementRow>
            data={rows}
            columns={movementColumns}
            getRowKey={(row) => row.id}
            ariaLabel="Transfer ledger movement legs"
          />
        </div>
      )}
    </Modal>
  );
};
