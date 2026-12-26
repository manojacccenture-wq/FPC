import React from 'react';
import type { InventoryFarmerProductUnitGroupDto } from '../../types/inventory.types';
import { formatUnitDisplay } from '../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface FarmerProductUnitCardsProps {
  groups: ReadonlyArray<InventoryFarmerProductUnitGroupDto>;
  isLoading: boolean;
}

const DEFAULT_GROUPS: ReadonlyArray<InventoryFarmerProductUnitGroupDto> = [
  {
    groupKey: 'KG',
    title: 'Seeds · kg',
    subtitle: 'Only compatible stock',
    unit: 'kg',
    totalQuantity: 0,
    items: [],
  },
  {
    groupKey: 'BAGS',
    title: 'Inputs · bags',
    subtitle: 'Only bagged inputs',
    unit: 'bag',
    totalQuantity: 0,
    items: [],
  },
  {
    groupKey: 'OTHER_UNITS',
    title: 'Other units',
    subtitle: 'Litres · units · nos · kits · packs',
    unit: null,
    totalQuantity: null,
    items: [],
  },
];

export const FarmerProductUnitCards: React.FC<FarmerProductUnitCardsProps> = ({
  groups,
  isLoading,
}) => {
  const displayGroups = groups.length > 0 ? groups : DEFAULT_GROUPS;

  return (
    <section
      className="inventory-insight-grid"
      aria-label="Farmer products stock by unit group"
    >
      {displayGroups.map((group) => (
        <div key={group.groupKey} className="inventory-panel">
          <h2 className="inventory-panel__title">{group.title}</h2>
          <p className="inventory-panel__subtitle">{group.subtitle}</p>
          <div className="inventory-fp-unit-items">
            {isLoading ? (
              <p className="inventory-fp-unit-empty">Loading stock…</p>
            ) : group.items.length === 0 ? (
              <p className="inventory-fp-unit-empty">No available stock in this unit group.</p>
            ) : (
              group.items.slice(0, 4).map((item) => (
                <p key={item.inputProductId} className="inventory-fp-unit-line">
                  <span className="inventory-fp-unit-line__name">{item.name}</span>
                  <span className="inventory-fp-unit-line__qty">
                    {formatInventoryQuantity(item.quantity)}{' '}
                    {formatUnitDisplay(item.unit, item.quantity)}
                  </span>
                </p>
              ))
            )}
            {!isLoading && group.items.length > 4 && (
              <p className="inventory-fp-unit-more">
                +{group.items.length - 4} more{' '}
                {group.items.length - 4 === 1 ? 'product' : 'products'}
              </p>
            )}
          </div>
        </div>
      ))}
    </section>
  );
};
