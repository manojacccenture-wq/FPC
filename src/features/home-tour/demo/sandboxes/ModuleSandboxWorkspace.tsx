import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  FilterPills,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { TourDemoId } from '../../types/tour.types';
import {
  MODULE_SANDBOX_CONFIGS,
  type SandboxField,
  type SandboxTableRow,
} from './allModulesDemoData';

export interface ModuleSandboxWorkspaceProps {
  demoId: Exclude<TourDemoId, 'flow03-supplier-procurement'>;
  onExit: () => void;
}

/**
 * Reusable, strictly in-memory interactive DEMO MODE sandbox for all modules
 * outside Flow 03 (which keeps its dedicated `Flow03DemoWorkspace`).
 *
 * ZERO real API hooks, ZERO localStorage/sessionStorage writes, ZERO DB persistence.
 */
export const ModuleSandboxWorkspace: React.FC<ModuleSandboxWorkspaceProps> = ({
  demoId,
  onExit,
}) => {
  const config = MODULE_SANDBOX_CONFIGS[demoId];
  const [activeTabKey, setActiveTabKey] = useState(config.tabs[0]?.key ?? '');
  const [search, setSearch] = useState('');
  const [filterValue, setFilterValue] = useState('All');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [simulationNotice, setSimulationNotice] = useState<string | null>(null);

  const activeTab = useMemo(
    () => config.tabs.find((t) => t.key === activeTabKey) ?? config.tabs[0],
    [config.tabs, activeTabKey]
  );

  const handleReset = () => {
    setActiveTabKey(config.tabs[0]?.key ?? '');
    setSearch('');
    setFilterValue('All');
    setFieldValues({});
    setModalOpen(false);
    setSimulationNotice(null);
  };

  const filteredRows = useMemo(() => {
    if (!activeTab?.table) return [];
    const q = search.trim().toLowerCase();
    return activeTab.table.rows.filter((row) => {
      const matchesFilter =
        !filterValue ||
        filterValue === 'All' ||
        filterValue === 'All scopes' ||
        row.cells.some((c) => c.toLowerCase() === filterValue.toLowerCase()) ||
        (row.status?.toLowerCase() === filterValue.toLowerCase());
      if (!matchesFilter) return false;
      if (!q) return true;
      return row.cells.some((c) => c.toLowerCase().includes(q));
    });
  }, [activeTab, search, filterValue]);

  const tableColumns: TableColumn<SandboxTableRow>[] = useMemo(() => {
    if (!activeTab?.table) return [];
    return activeTab.table.columns.map((header, colIndex) => ({
      id: `col-${colIndex}`,
      header,
      cell: (row) => {
        const value = row.cells[colIndex] ?? '—';
        if (colIndex === activeTab.table!.columns.length - 1 && row.status) {
          return <Badge variant={row.statusVariant ?? 'neutral'}>{value}</Badge>;
        }
        return <span className={colIndex === 0 ? 'font-semibold text-brand' : 'text-xs text-primary'}>{value}</span>;
      },
    }));
  }, [activeTab]);

  const renderField = (field: SandboxField) => {
    const val = fieldValues[field.id] ?? field.value;
    if (field.kind === 'select' && field.options) {
      return (
        <FormField key={field.id} label={field.label} required={field.required} helperText={field.hint}>
          <Select
            size="sm"
            value={val}
            onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
            options={field.options.map((o) => ({ value: o, label: o }))}
          />
        </FormField>
      );
    }
    return (
      <FormField
        key={field.id}
        label={field.label}
        required={field.required}
        helperText={field.validationHint || field.hint}
      >
        <Input
          type={field.kind === 'date' ? 'date' : 'text'}
          size="sm"
          value={val}
          readOnly={field.kind === 'readonly'}
          disabled={field.kind === 'readonly'}
          onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
        />
      </FormField>
    );
  };

  return (
    <div className="fpc-demo-backdrop" role="region" aria-label={`${config.title} Sandbox`}>
      <div className="fpc-demo-shell">
        <div className="fpc-demo-banner" data-testid="demo-mode-banner">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Badge variant="warning">DEMO MODE · SAMPLE DATA</Badge>
            <span className="text-xs font-medium">
              All values are fictional sample fixtures held strictly in memory. No database or real
              business API is ever modified.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="xs"
              leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={handleReset}
            >
              Restart Demo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leadingIcon={<X className="h-3.5 w-3.5" />}
              onClick={onExit}
            >
              Exit Demo
            </Button>
          </div>
        </div>

        <div className="fpc-demo-content">
          <PageHeader
            eyebrow={config.eyebrow}
            title={config.title}
            description={config.subtitle}
            actions={
              config.badgeText ? <Badge variant="info">{config.badgeText}</Badge> : undefined
            }
          />

          <div
            className="sp-catalogue-tabs overflow-x-auto"
            role="tablist"
            aria-label={`${config.title} sections`}
            data-tour="sb-tabs"
          >
            {config.tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab?.key === tab.key}
                data-tour={`sb-tab-${tab.key}`}
                className={`sp-catalogue-tab whitespace-nowrap${
                  activeTab?.key === tab.key ? ' is-active' : ''
                }`}
                onClick={() => {
                  setActiveTabKey(tab.key);
                  setSearch('');
                  setFilterValue('All');
                  setSimulationNotice(null);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {simulationNotice && (
            <Alert tone="success" variant="bordered">
              <strong>SAMPLE · NOT POSTED:</strong> {simulationNotice}
            </Alert>
          )}

          {activeTab && (
            <Card className="p-5 space-y-4" data-tour="sb-active-section">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    {activeTab.eyebrow}
                  </p>
                  <h2 className="text-base font-bold text-primary mt-0.5">{activeTab.title}</h2>
                  <p className="text-xs text-secondary mt-1">{activeTab.description}</p>
                </div>
                {activeTab.primaryAction && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    data-tour={activeTab.primaryAction.tourId}
                    onClick={() => setModalOpen(true)}
                  >
                    {activeTab.primaryAction.label}
                  </Button>
                )}
              </div>

              {activeTab.callout && (
                <Alert tone="info" variant="bordered">
                  {activeTab.callout}
                </Alert>
              )}

              {activeTab.metrics && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" data-tour="sb-metrics">
                  {activeTab.metrics.map((m) => (
                    <div key={m.label} className="rounded-lg border border-default bg-neutral-50 p-3">
                      <span className="block text-[10px] font-bold tracking-wider text-secondary">
                        {m.label}
                      </span>
                      <span className="block text-base font-bold text-primary mt-1">{m.value}</span>
                      {m.hint && <span className="block text-[11px] text-secondary mt-0.5">{m.hint}</span>}
                    </div>
                  ))}
                </div>
              )}

              {activeTab.fields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-tour="sb-fields">
                  {activeTab.fields.map(renderField)}
                </div>
              )}

              {activeTab.table && (
                <div className="space-y-3" data-tour="sb-table">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-[220px]">
                      <Input
                        type="search"
                        size="sm"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={activeTab.table.searchPlaceholder}
                        leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                      />
                    </div>
                    {activeTab.table.filterOptions && (
                      <FilterPills
                        options={activeTab.table.filterOptions.map((o) => ({ value: o, label: o }))}
                        value={filterValue}
                        onChange={(v) => setFilterValue(String(v))}
                        ariaLabel={activeTab.table.filterLabel || 'Filter sample rows'}
                      />
                    )}
                  </div>
                  <Table<SandboxTableRow>
                    columns={tableColumns}
                    data={filteredRows}
                    getRowKey={(r) => r.id}
                    emptyState="No sample records match this filter."
                  />
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      {activeTab?.primaryAction && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={activeTab.primaryAction.modalTitle}
          description={activeTab.primaryAction.modalDescription}
          size="md"
          showCloseButton
          footer={
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setSimulationNotice(activeTab.primaryAction!.simulatedResult);
                  setModalOpen(false);
                }}
              >
                Run Simulation
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <Alert tone="warning" variant="bordered">
              <strong>DEMO MODE · NOT POSTED:</strong> Submitting this form only updates an
              in-memory confirmation banner.
            </Alert>
            {activeTab.primaryAction.modalFields.map(renderField)}
          </div>
        </Modal>
      )}
    </div>
  );
};
