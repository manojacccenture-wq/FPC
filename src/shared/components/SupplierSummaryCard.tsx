import { Button } from './Button';

export interface SupplierSummaryCardProps {
  code: string;
  name: string;
  category?: string | null;
  contactPerson?: string | null;
  phone?: string | null;
  gstin?: string | null;
  address?: string | null;
  paymentTermsDays?: number | null;
  onChange?: () => void;
  changeLabel?: string;
}

export function SupplierSummaryCard({
  code,
  name,
  category,
  contactPerson,
  phone,
  gstin,
  address,
  paymentTermsDays,
  onChange,
  changeLabel = 'Change',
}: SupplierSummaryCardProps) {
  const terms =
    paymentTermsDays !== undefined && paymentTermsDays !== null
      ? `${paymentTermsDays} Days Net`
      : '—';

  return (
    <div className="sp-entity-card">
      <div className="sp-entity-card__header">
        <div className="sp-entity-card__title-wrap">
          <h3 className="sp-entity-card__title">{name || '—'}</h3>
          {code && <span className="sp-entity-card__code">{code}</span>}
          {category && <span className="sp-entity-card__tag">{category.toUpperCase()}</span>}
        </div>
        {onChange && (
          <Button type="button" variant="outline" size="sm" onClick={onChange}>
            {changeLabel}
          </Button>
        )}
      </div>
      <div className="sp-entity-card__fields">
        <div>
          <p className="sp-entity-card__label">CONTACT PERSON</p>
          <p className="sp-entity-card__value">{contactPerson || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">MOBILE / PHONE</p>
          <p className="sp-entity-card__value">{phone || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">GSTIN</p>
          <p className="sp-entity-card__value">{gstin || '—'}</p>
        </div>
        <div className="sp-entity-card__field--wide">
          <p className="sp-entity-card__label">REGISTERED ADDRESS</p>
          <p className="sp-entity-card__value">{address || '—'}</p>
        </div>
        <div>
          <p className="sp-entity-card__label">PAYMENT TERMS</p>
          <p className="sp-entity-card__value">{terms}</p>
        </div>
      </div>
    </div>
  );
}
