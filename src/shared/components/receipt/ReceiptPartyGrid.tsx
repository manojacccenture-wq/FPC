import type { ReceiptPartyModel } from './receipt.types';

interface ReceiptPartyGridProps {
  parties: ReadonlyArray<ReceiptPartyModel>;
}

export function ReceiptPartyGrid({ parties }: ReceiptPartyGridProps) {
  return (
    <div className="receipt-avoid-break grid grid-cols-1 gap-5 rounded-xl border border-default bg-neutral-50/80 p-4 md:grid-cols-2">
      {parties.map((party) => (
        <div key={party.title} className="space-y-1 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
            {party.title}
          </p>
          {party.name && <p className="pb-1 text-sm font-bold text-primary">{party.name}</p>}
          {party.fields.map((field) => (
            <p key={field.label} className="text-secondary">
              {field.label}:{' '}
              <span className={field.strong ? 'font-semibold text-primary' : 'text-primary'}>
                {field.value}
              </span>
            </p>
          ))}
          {party.footer && <p className="pt-1 text-xs font-bold text-brand">{party.footer}</p>}
        </div>
      ))}
    </div>
  );
}
