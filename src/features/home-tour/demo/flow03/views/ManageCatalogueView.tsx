import { Link2, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../../app/store/hooks';
import { hasAnyPermission } from '../../../../../shared/guards/permissions';
import { formatGstComponentSummary } from '../../../../../shared/utils/tax';
import { INPUT_CATEGORY_LABELS } from '../../../../supplier-procurement/constants/catalogueCategories';
import type { DemoInputProduct } from '../../demo.types';
import { removeDemoSupplierLink, setDemoView } from '../../demoSlice';

export interface ManageCatalogueViewProps {
  products: DemoInputProduct[];
  onAddProduct: () => void;
  onLinkProduct: (product: DemoInputProduct) => void;
}

/** Flow 03 tab 1 — Manage sample input catalogue. */
export function ManageCatalogueView({
  products,
  onAddProduct,
  onLinkProduct,
}: ManageCatalogueViewProps) {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  // Respect real user permissions — demo mode NEVER grants extra permissions!
  const canCreate = hasAnyPermission(currentUser, ['supplier_procurement:create']);

  const manageColumns: TableColumn<DemoInputProduct>[] = [
    {
      id: 'sku',
      header: 'SKU (AUTO)',
      cell: (p) => <span className="font-mono text-xs font-semibold text-brand">{p.sku}</span>,
    },
    {
      id: 'product',
      header: 'PRODUCT / COMMODITY',
      cell: (p) => (
        <div>
          <p className="font-semibold text-primary text-xs">{p.name}</p>
          <p className="text-[11px] text-secondary">
            {p.commodityName} · {INPUT_CATEGORY_LABELS[p.category]} · {p.packDescription}
          </p>
        </div>
      ),
    },
    {
      id: 'gst',
      header: 'GST CONFIG',
      cell: (p) =>
        p.gstConfigured ? (
          <Badge variant="success">
            {formatGstComponentSummary(
              p.cgstRatePercent,
              p.sgstRatePercent,
              p.igstRatePercent,
              true
            )}
          </Badge>
        ) : (
          <Badge variant="warning">GST not configured (0%)</Badge>
        ),
    },
    {
      id: 'tracking',
      header: 'GRN TRACKING',
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.isBatchTracked && <Badge variant="info">Batch</Badge>}
          {p.isExpiryTracked && <Badge variant="info">Expiry</Badge>}
          {p.isManufacturingDateTracked && <Badge variant="info">Mfg Date</Badge>}
          {!p.isBatchTracked && !p.isExpiryTracked && !p.isManufacturingDateTracked && (
            <Badge variant="neutral">None</Badge>
          )}
        </div>
      ),
    },
    {
      id: 'suppliers',
      header: 'LINKED SUPPLIERS',
      cell: (p) => (
        <div className="space-y-1">
          {p.supplierLinks.length === 0 ? (
            <span className="text-xs text-secondary">No supplier linked</span>
          ) : (
            p.supplierLinks.map((link) => (
              <div key={link.id} className="flex items-center gap-1.5 text-[11px]">
                <span className="font-medium text-primary">
                  {link.supplierName} (₹{link.unitPrice}/{p.unit})
                </span>
                {link.isPreferred && <Badge variant="success">Preferred</Badge>}
                {canCreate && (
                  <button
                    type="button"
                    aria-label={`Remove ${link.supplierName} from ${p.name}`}
                    className="text-secondary hover:text-danger cursor-pointer"
                    onClick={() =>
                      dispatch(removeDemoSupplierLink({ productId: p.id, linkId: link.id }))
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'ACTIONS',
      align: 'right',
      cell: (p) =>
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            leadingIcon={<Link2 className="h-3 w-3" />}
            onClick={() => onLinkProduct(p)}
          >
            Link Supplier
          </Button>
        ) : (
          <span className="text-[11px] text-secondary">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-4" data-tour="demo-manage-view">
      <PageHeader
        eyebrow="ORDER STOCK FROM SUPPLIER · DEMO MODE"
        title="Manage Input Catalogue (Sample)"
        description="Configure FPC-specific input products linked to Global Commodities with auto-generated SKUs and GRN tracking flags."
        actions={
          <div className="flex flex-wrap gap-2">
            {canCreate && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                data-tour="demo-add-product"
                leadingIcon={<Plus className="h-4 w-4" />}
                onClick={onAddProduct}
              >
                Add Sample Product
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => dispatch(setDemoView('catalogue'))}
            >
              Go to Product Catalogue
            </Button>
          </div>
        }
      />

      <Card className="p-0 overflow-hidden">
        <Table<DemoInputProduct>
          columns={manageColumns}
          data={products}
          getRowKey={(p) => p.id}
          emptyState="No sample products found."
        />
      </Card>
    </div>
  );
}
