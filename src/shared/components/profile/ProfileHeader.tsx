import type { ReactNode } from 'react';

export interface ProfileHeaderMetaItem {
  label: string;
  value: ReactNode;
}

export interface ProfileHeaderProps {
  backAction?: ReactNode;
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  avatarLabel?: string;
  badges?: ReactNode;
  actions?: ReactNode;
  meta?: ReadonlyArray<ProfileHeaderMetaItem>;
  className?: string;
}

/**
 * Presentation-only identity header for profile pages. All labels, badges,
 * actions and values come from the feature module that renders it.
 */
export function ProfileHeader({
  backAction,
  eyebrow,
  title,
  subtitle,
  avatarLabel,
  badges,
  actions,
  meta,
  className = '',
}: ProfileHeaderProps) {
  return (
    <section className={`profile-header ${className}`.trim()}>
      {backAction && <div>{backAction}</div>}
      <div className="profile-header__top">
        <div className="profile-header__identity">
          {avatarLabel && (
            <div className="profile-header__avatar" aria-hidden="true">
              {avatarLabel}
            </div>
          )}
          <div className="profile-header__body">
            {eyebrow && <p className="profile-header__eyebrow">{eyebrow}</p>}
            <h1 className="profile-header__title">{title}</h1>
            {subtitle && <p className="profile-header__subtitle">{subtitle}</p>}
            {badges && <div className="profile-header__badges">{badges}</div>}
          </div>
        </div>
        {actions && <div className="profile-header__actions">{actions}</div>}
      </div>
      {meta && meta.length > 0 && (
        <div className="profile-header__meta">
          {meta.map((item) => (
            <span key={item.label} className="profile-header__meta-item">
              <span className="profile-header__meta-label">{item.label}</span>
              <span className="profile-header__meta-value">{item.value}</span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
