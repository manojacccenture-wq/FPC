import { Button } from './Button';

export interface StoreSummaryCardProps {
  code: string;
  name: string;
  location?: string | null;
  address?: string | null;
  managerName?: string | null;
  contactPhone?: string | null;
  onChange?: () => void;
  changeLabel?: string;
}

export function StoreSummaryCard({
  code,
  name,
  location,
  address,
  managerName,
  contactPhone,
  onChange,
  changeLabel = 'Change',
}: StoreSummaryCardProps) {
  return (
    <div className="sp-entity-card">
      <div className="sp-entity-card__header">
        <div className="sp-entity-card__title-wrap">
          <h3 className="sp-entity-card__title">{name || '—'}</h3>
          {code && <span className="sp-entity-card__code">{code}</span>}
        </div>
        {onChange && (
          <Button type="button" variant="outline" size="sm" onClick={onChange}>
            {changeLabel}
          </Button>
        )}
      </div>
      <div className="sp-entity-card__fields sp-entity-card__fields--two-col">
        <div>
          <p className="sp-entity-card__label">STORE LOCATION</p>
          <p className="sp-entity-card__value">{location || address || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">RECEIVING ADDRESS</p>
          <p className="sp-entity-card__value">{address || location || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">STORE MANAGER</p>
          <p className="sp-entity-card__value">{managerName || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">CONTACT PHONE</p>
          <p className="sp-entity-card__value">{contactPhone || '—'}</p>
        </div>
      </div>
    </div>
  );
}
