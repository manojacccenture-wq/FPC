import type { ReactNode } from 'react';

export interface ProfileDetailItem {
  key?: string;
  label: string;
  value?: ReactNode;
  muted?: boolean;
}

export interface ProfileDetailsGridProps {
  items: ReadonlyArray<ProfileDetailItem>;
  columns?: 2 | 3 | 4;
  className?: string;
}

/**
 * Presentation-only label/value grid shared by profile details sections.
 */
export function ProfileDetailsGrid({
  items,
  columns = 2,
  className = '',
}: ProfileDetailsGridProps) {
  return (
    <dl className={`profile-details-grid ${className}`.trim()} data-columns={columns}>
      {items.map((item, index) => (
        <div key={item.key ?? `${item.label}-${index}`} className="profile-detail">
          <dt className="profile-detail__label">{item.label}</dt>
          <dd
            className={`profile-detail__value${item.muted ? ' profile-detail__value--muted' : ''}`}
          >
            {item.value === undefined || item.value === null || item.value === '' ? '—' : item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
