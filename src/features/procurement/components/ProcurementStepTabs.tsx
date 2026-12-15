import { useNavigate } from 'react-router-dom';
import { TabNav, type TabItem } from '../../../shared/components';

export type ProcurementTabKey = 'entry' | 'review' | 'receipt' | 'approvals';

interface ProcurementStepTabsProps {
  active: ProcurementTabKey;
  onSelectStep?: (step: 'entry' | 'review' | 'receipt') => void;
  hasReceipt?: boolean;
  canReview?: boolean;
}

export function ProcurementStepTabs({
  active,
  onSelectStep,
  hasReceipt = false,
  canReview = false,
}: ProcurementStepTabsProps) {
  const navigate = useNavigate();

  const items: TabItem<ProcurementTabKey>[] = [
    { key: 'entry', label: '1. Enter Produce' },
    {
      key: 'review',
      label: '2. Review',
      disabled: !onSelectStep || (!canReview && active !== 'review'),
    },
    {
      key: 'receipt',
      label: '3. Receipt',
      disabled: !onSelectStep || (!hasReceipt && active !== 'receipt'),
    },
    { key: 'approvals', label: 'Approval queue' },
  ];

  const handleChange = (key: ProcurementTabKey) => {
    if (key === 'approvals') {
      navigate('/fpc/procurement');
      return;
    }
    if (onSelectStep) {
      onSelectStep(key);
    } else if (key === 'entry') {
      navigate('/fpc/procurement/new');
    }
  };

  return (
    <TabNav<ProcurementTabKey>
      ariaLabel="Produce purchase steps"
      items={items}
      activeKey={active}
      onChange={handleChange}
    />
  );
}
