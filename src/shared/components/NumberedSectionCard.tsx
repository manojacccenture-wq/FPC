import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../utils/cn';

export interface NumberedSectionCardProps {
  step: number;
  title: string;
  mandatory?: boolean;
  statusLabel?: string | null;
  rightText?: ReactNode;
  description?: string;
  children: ReactNode;
  className?: string;
}

export function NumberedSectionCard({
  step,
  title,
  mandatory = false,
  statusLabel,
  rightText,
  description,
  children,
  className,
}: NumberedSectionCardProps) {
  return (
    <section className={cn('sp-section-card', className)}>
      <div className="sp-section-card__header">
        <div className="sp-section-card__heading">
          <span className="sp-section-card__number" aria-hidden="true">
            {step}
          </span>
          <h2 className="sp-section-card__title">
            {step}. {title}
            {mandatory && <span className="sp-section-card__mandatory"> (Mandatory)</span>}
          </h2>
        </div>
        {statusLabel ? (
          <span className="sp-section-card__status">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {statusLabel}
          </span>
        ) : rightText ? (
          <span className="sp-section-card__right">{rightText}</span>
        ) : null}
      </div>
      {description && <p className="sp-section-card__description">{description}</p>}
      <div className="sp-section-card__body">{children}</div>
    </section>
  );
}
