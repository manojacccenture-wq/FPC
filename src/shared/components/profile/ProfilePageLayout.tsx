import type { ReactNode } from 'react';

export interface ProfilePageLayoutProps {
  header: ReactNode;
  notice?: ReactNode;
  metrics?: ReactNode;
  tabs?: ReactNode;
  children: ReactNode;
  /** Defaults to the existing Farmer page rhythm so its DOM and spacing do not change. */
  className?: string;
}

/**
 * Presentation-only profile shell. Feature pages supply the header, metrics,
 * tabs and tab content; this component never fetches data or reads routes.
 */
export function ProfilePageLayout({
  header,
  notice,
  metrics,
  tabs,
  children,
  className = 'space-y-6',
}: ProfilePageLayoutProps) {
  return (
    <div className={className}>
      {header}
      {notice}
      {metrics}
      {tabs}
      {children}
    </div>
  );
}
