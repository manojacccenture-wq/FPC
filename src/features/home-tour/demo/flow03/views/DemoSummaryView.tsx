import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Button, Card } from '../../../../../shared/components';
import { useAppDispatch, useAppSelector } from '../../../../../app/store/hooks';
import { resetFlow03Demo } from '../../demoSlice';

export interface DemoSummaryViewProps {
  onExit: () => void;
}

/** Flow 03 tab 6 — Final demo summary. */
export function DemoSummaryView({ onExit }: DemoSummaryViewProps) {
  const dispatch = useAppDispatch();
  const demo = useAppSelector((state) => state.homeTourDemo);

  return (
    <div className="space-y-4" data-tour="demo-summary-view">
      <Card className="p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-brand shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-primary">
              Flow 03 Safe Demo Walkthrough Complete
            </h2>
            <p className="text-sm text-secondary mt-1">
              You practiced the complete Order Stock from Supplier workflow using sample
              data. No real purchase orders, goods receipts, inventory ledger entries, or
              database records were created or modified.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-default bg-neutral-50 p-3">
            <span className="block text-secondary font-medium">Sample Products</span>
            <span className="text-lg font-bold text-primary">{demo.products.length}</span>
          </div>
          <div className="rounded-lg border border-default bg-neutral-50 p-3">
            <span className="block text-secondary font-medium">Sample POs</span>
            <span className="text-lg font-bold text-primary">{demo.orders.length}</span>
          </div>
          <div className="rounded-lg border border-default bg-neutral-50 p-3">
            <span className="block text-secondary font-medium">Simulated GRNs</span>
            <span className="text-lg font-bold text-primary">
              {demo.orders.reduce((s, o) => s + o.receipts.length, 0)}
            </span>
          </div>
        </div>

        {demo.simulatedEvents.length > 0 && (
          <div className="rounded-lg border border-default p-3 space-y-1">
            <p className="text-xs font-semibold text-primary">
              Simulated Actions Performed (In-Memory Only):
            </p>
            <ul className="list-disc list-inside text-xs text-secondary space-y-0.5">
              {demo.simulatedEvents.map((ev, idx) => (
                <li key={idx}>{ev}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => dispatch(resetFlow03Demo())}
          >
            Restart Demo
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={onExit}>
            Finish & Exit Demo
          </Button>
        </div>
      </Card>
    </div>
  );
}
