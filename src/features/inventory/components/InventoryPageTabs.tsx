import React from 'react';

export type InventoryTabKey =
  | 'overview'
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
  { key: 'godowns', label: 'Godowns' },
  { key: 'transfers', label: 'Transfers' },
  { key: 'movements', label: 'Movements' },
  { key: 'adjustments', label: 'Adjustments' },
];

/**
 * Page-level Inventory tabs. Commodity and Farmer Product live in the sidebar,
 * so they are intentionally not repeated here.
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
