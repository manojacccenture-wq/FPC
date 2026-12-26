import React from 'react';
import { Button, Modal } from '../../../shared/components';
import type { InventoryMovementDto } from '../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
  inventoryItemTypeLabel,
} from '../utils/inventoryFormat';

type MovementDetailsVariant = 'default' | 'overview' | 'godown';

interface MovementDetailsModalProps {
  movement: InventoryMovementDto | null;
  onClose: () => void;
  variant?: MovementDetailsVariant;
}

export const MovementDetailsModal: React.FC<MovementDetailsModalProps> = ({
  movement,
  onClose,
  variant = 'default',
}) => {
  if (variant === 'overview') {
    return (
      <Modal
        isOpen={Boolean(movement)}
        onClose={onClose}
        title="Inventory Movement Details"
        description={movement?.referenceNumber}
        size="md"
        showCloseButton
      >
        {movement && (
          <dl className="inventory-detail-list">
            <dt>Reference</dt>
            <dd>{movement.referenceNumber}</dd>
            <dt>Item</dt>
            <dd>
              {movement.itemName} ({inventoryItemTypeLabel(movement.itemType)})
            </dd>
            <dt>Movement</dt>
            <dd>{movement.movementLabel}</dd>
            <dt>Quantity</dt>
            <dd>
              {formatInventoryQuantity(movement.quantity)} {movement.unit}
            </dd>
            <dt>Godown</dt>
            <dd>{movement.godownLabel}</dd>
            <dt>Status</dt>
            <dd>{movement.status}</dd>
            <dt>Posted at</dt>
            <dd>{formatInventoryDateTime(movement.createdAtUtc)}</dd>
            <dt>Note</dt>
            <dd>{movement.note || '—'}</dd>
          </dl>
        )}
      </Modal>
    );
  }

  if (variant === 'godown') {
    return (
      <Modal
        isOpen={Boolean(movement)}
        onClose={onClose}
        title={
          movement
            ? `Movement · ${movement.referenceNumber || movement.movementLabel}`
            : 'Movement Details'
        }
        description={
          movement
            ? `${movement.itemName} · ${formatInventoryDateTime(movement.createdAtUtc)}`
            : undefined
        }
        size="lg"
        showCloseButton
        footer={
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        }
      >
        {movement && (
          <dl className="inventory-godown-info-list">
            <div className="inventory-godown-info-row">
              <dt>Reference</dt>
              <dd>{movement.referenceNumber || '—'}</dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Item</dt>
              <dd>
                {movement.itemName} (
                {movement.itemType === 'Commodity' ? 'Commodity' : 'Farmer product'})
              </dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Type</dt>
              <dd>{movement.movementLabel}</dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Quantity</dt>
              <dd>
                {formatInventoryQuantity(movement.quantity)} {movement.unit}
              </dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Source / Route</dt>
              <dd>{movement.sourceType || '—'}</dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Godown</dt>
              <dd>
                {movement.godownLabel || movement.toStoreName || movement.fromStoreName || '—'}
              </dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Status</dt>
              <dd>{movement.status}</dd>
            </div>
            <div className="inventory-godown-info-row">
              <dt>Recorded at</dt>
              <dd>{formatInventoryDateTime(movement.createdAtUtc)}</dd>
            </div>
            {movement.note && (
              <div className="inventory-godown-info-row">
                <dt>Note</dt>
                <dd>{movement.note}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={Boolean(movement)}
      onClose={onClose}
      title="Inventory Movement Details"
      description={movement?.referenceNumber}
      size="md"
      showCloseButton
      footer={
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {movement && (
        <dl className="inventory-detail-list">
          <dt>Reference</dt>
          <dd>{movement.referenceNumber}</dd>
          <dt>Item</dt>
          <dd>
            {movement.itemName} ({movement.itemType === 'FarmerProduct' ? 'Farmer product' : 'Commodity'})
          </dd>
          <dt>Movement</dt>
          <dd>{movement.movementLabel}</dd>
          <dt>Quantity</dt>
          <dd>
            {formatInventoryQuantity(movement.quantity)} {movement.unit}
          </dd>
          <dt>Godown</dt>
          <dd>{movement.godownLabel}</dd>
          <dt>Source</dt>
          <dd>{movement.sourceType || '—'}</dd>
          <dt>Status</dt>
          <dd>{movement.status}</dd>
          <dt>Posted at</dt>
          <dd>{formatInventoryDateTime(movement.createdAtUtc)}</dd>
          <dt>Remarks</dt>
          <dd>{movement.note || '—'}</dd>
        </dl>
      )}
    </Modal>
  );
};
