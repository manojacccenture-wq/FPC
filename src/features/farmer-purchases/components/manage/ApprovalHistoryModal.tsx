import { Alert, Modal, StatusBadge, Table, type TableColumn } from '../../../../shared/components';
import { useGetProductApprovalHistoryQuery } from '../../api/farmerPurchasesApi';
import type { InputProductApprovalHistoryDto } from '../../types/farmerPurchase.types';
import { displayIsoDate } from '../../utils/farmerPurchase.utils';

export interface ApprovalHistoryModalProps {
  productId: string;
  productName: string;
  onClose: () => void;
}

export function ApprovalHistoryModal({ productId, productName, onClose }: ApprovalHistoryModalProps) {
  const { data, isLoading, isError } = useGetProductApprovalHistoryQuery({
    productId,
    pageNumber: 1,
    pageSize: 50,
  });

  const columns: TableColumn<InputProductApprovalHistoryDto>[] = [
    {
      id: 'changed',
      header: 'CHANGED AT',
      cell: (row) => displayIsoDate(row.createdAtUtc),
    },
    {
      id: 'from',
      header: 'FROM',
      cell: (row) => <StatusBadge status={row.fromStatus} />,
    },
    {
      id: 'to',
      header: 'TO',
      cell: (row) => <StatusBadge status={row.toStatus} />,
    },
    {
      id: 'actor',
      header: 'BY',
      cell: (row) => row.actionByDisplayName || '—',
    },
    {
      id: 'reason',
      header: 'REASON',
      cell: (row) => row.reason || '—',
    },
  ];

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Approval History — ${productName}`}
      size="2xl"
      showCloseButton
    >
      {isLoading && <p className="text-sm text-secondary">Loading approval history...</p>}
      {isError && <Alert tone="danger" variant="bordered">Approval history could not be loaded.</Alert>}
      {data && (
        <Table
          ariaLabel="Product approval history"
          data={data.items}
          columns={columns}
          getRowKey={(row) => row.id}
          emptyState={<p className="text-xs text-secondary">No approval history recorded yet.</p>}
        />
      )}
    </Modal>
  );
}
