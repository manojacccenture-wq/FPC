import { Modal, ProfileDetailsGrid } from '../../../../shared/components';
import { formatSupplierCategoryLabel } from '../../constants/partnerOptions';
import type {
  SupplierOverviewDto,
  SupplierProfileDto,
} from '../../types/businessPartner.types';
import { formatDateToDMY } from '../../../../shared/utils/date';
import { formatIndianCurrency } from '../../../../shared/utils/money';

export interface SupplierQuickViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  supplier: SupplierProfileDto;
  overview?: SupplierOverviewDto;
}

export function SupplierQuickViewModal({
  isOpen,
  onClose,
  supplier,
  overview,
}: SupplierQuickViewModalProps) {
  const { partner } = supplier;
  const items = [
    { label: 'Supplier code', value: supplier.supplierCode },
    { label: 'Category', value: formatSupplierCategoryLabel(supplier.supplierCategory) },
    { label: 'Status', value: supplier.status },
    { label: 'GSTIN', value: partner.gstin || '—' },
    { label: 'Contact person', value: partner.contactPerson || '—' },
    { label: 'Payment terms', value: `${supplier.paymentTermsDays} days` },
    { label: 'Open payable', value: formatIndianCurrency(overview?.openPayable ?? 0, { stripZeroDecimals: true }) },
    { label: 'Total purchases', value: formatIndianCurrency(overview?.totalPurchases ?? 0, { stripZeroDecimals: true }) },
    {
      label: 'Last purchase',
      value: overview?.lastPurchaseDate ? formatDateToDMY(overview.lastPurchaseDate) : '—',
    },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={partner.businessName} size="md">
      <ProfileDetailsGrid items={items} columns={2} />
    </Modal>
  );
}
