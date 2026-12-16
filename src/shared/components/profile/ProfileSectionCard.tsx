import type { ReactNode } from 'react';
import { Card } from '../Card';

export interface ProfileSectionCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Presentation-only profile section card. It does not fetch data or know about
 * any feature; callers provide the title, icon, actions and content.
 */
export function ProfileSectionCard({
  title,
  description,
  icon,
  actions,
  children,
  footer,
  className = '',
  bodyClassName = '',
}: ProfileSectionCardProps) {
  return (
    <Card padding="none" className={`profile-section ${className}`.trim()}>
      <div className="profile-section__header">
        <div className="profile-section__heading">
          {icon && <div className="profile-section__icon">{icon}</div>}
          <div>
            <h2 className="profile-section__title">{title}</h2>
            {description && <p className="profile-section__description">{description}</p>}
          </div>
        </div>
        {actions && <div className="profile-section__actions">{actions}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
      {footer && <div className="profile-section__footer">{footer}</div>}
    </Card>
  );
}
