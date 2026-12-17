import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { cn } from '../utils/cn';

export interface InfoStripProps {
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function InfoStrip({ children, icon, className }: InfoStripProps) {
  return (
    <div className={cn('sp-info-strip', className)} role="note">
      <span className="sp-info-strip__icon" aria-hidden="true">
        {icon ?? <ShieldCheck className="h-4 w-4" />}
      </span>
      <p className="sp-info-strip__text">{children}</p>
    </div>
  );
}
