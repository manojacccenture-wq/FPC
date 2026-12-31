import React, { useState } from 'react';
import { Layers, Package, Percent, Plus } from 'lucide-react';
import { Button } from '../../../../../shared/components';
import { useGetBusinessCatalogQuery } from '../../../../../features/onboarding/api/businessCatalogApi';
import { ActivitiesTab } from '../components/ActivitiesTab';
import { CommoditiesTab } from '../components/CommoditiesTab';
import { TaxConfigsTab } from '../components/TaxConfigsTab';

type ActiveCatalogTab = 'commodities' | 'activities' | 'taxConfigs';

export const CatalogManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveCatalogTab>('commodities');
  const [createModalTab, setCreateModalTab] = useState<ActiveCatalogTab | null>(null);

  const { data: catalog } = useGetBusinessCatalogQuery();

  return (
    <div className="section-flow text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="page-eyebrow mb-1">MASTER CATALOG GOVERNANCE</div>
          <h1 className="page-title">Business Activities &amp; Commodities</h1>
          <p className="page-subtitle mt-1">
            Centrally manage approved business activities, commodity display names, aliases, and relationships.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          data-tour="cat-add-btn"
          onClick={() => setCreateModalTab(activeTab)}
          className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-5 h-9 text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          {activeTab === 'commodities'
            ? 'Add Commodity'
            : activeTab === 'activities'
              ? 'Add Business Activity'
              : 'Add GST Rate'}
        </Button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'commodities' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'commodities'}
          data-tour="cat-tab-commodities"
          onClick={() => setActiveTab('commodities')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Package className="w-3.5 h-3.5" />
          Commodities ({catalog?.commodities.length ?? 0})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'activities' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'activities'}
          data-tour="cat-tab-activities"
          onClick={() => setActiveTab('activities')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Layers className="w-3.5 h-3.5" />
          Business Activities ({catalog?.activities.length ?? 0})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'taxConfigs' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'taxConfigs'}
          data-tour="cat-tab-tax"
          onClick={() => setActiveTab('taxConfigs')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Percent className="w-3.5 h-3.5" />
          GST / Tax Rates
        </Button>
      </div>

      {activeTab === 'taxConfigs' ? (
        <TaxConfigsTab
          commodities={catalog?.commodities ?? []}
          isCreateModalOpen={createModalTab === 'taxConfigs'}
          onCloseCreateModal={() => setCreateModalTab(null)}
        />
      ) : activeTab === 'commodities' ? (
        <CommoditiesTab
          catalog={catalog}
          isCreateModalOpen={createModalTab === 'commodities'}
          onCloseCreateModal={() => setCreateModalTab(null)}
        />
      ) : (
        <ActivitiesTab
          catalog={catalog}
          isCreateModalOpen={createModalTab === 'activities'}
          onCloseCreateModal={() => setCreateModalTab(null)}
        />
      )}
    </div>
  );
};

export default CatalogManagementPage;
