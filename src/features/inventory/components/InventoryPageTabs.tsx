import React from 'react';

export type InventoryTabKey =
  | 'overview'
  | 'commodity'
  | 'farmer-products'
  | 'godowns'
  | 'transfers'
  | 'movements'
  | 'adjustments';

interface InventoryPageTabsProps {
  activeKey?: InventoryTabKey;
  onNavigate: (key: InventoryTabKey) => void;
}

const TABS: ReadonlyArray<{ key: InventoryTabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'commodity', label: 'Commodity' },
  { key: 'farmer-products', label: 'Farmer products' },
  { key: 'godowns', label: 'Godowns' },
  { key: 'transfers', label: 'Transfers' },
  { key: 'movements', label: 'Movements' },
  { key: 'adjustments', label: 'Adjustments' },
];

/**
 * Global seven-pill Inventory navigation bar displayed consistently across
 * Overview, Commodity, and Farmer Products pages (DEC-01).
 */
export const InventoryPageTabs: React.FC<InventoryPageTabsProps> = ({
  activeKey,
  onNavigate,
}) => (
  <div className="inventory-tabs" role="tablist" aria-label="Inventory sections">
    {TABS.map((tab) => {
      const isActive = activeKey === tab.key;
      return (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={isActive}
          className={`inventory-tab${isActive ? ' is-active' : ''}`}
          onClick={() => onNavigate(tab.key)}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);
