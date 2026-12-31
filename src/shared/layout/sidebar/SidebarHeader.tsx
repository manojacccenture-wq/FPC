import React, { useState } from 'react';
import { ChevronRight, User, X } from 'lucide-react';
import { Button, OrganizationSwitcher } from '../../components';
import { useAppDispatch } from '../../../app/store/hooks';
import { toggleSidebar } from '../../slices/uiSlice';

interface LogoAvatarProps {
  url: string | null;
  alt: string;
}

const LogoAvatar: React.FC<LogoAvatarProps> = ({ url, alt }) => {
  const [hasError, setHasError] = useState(false);

  if (!url || hasError) {
    return (
      <div
        className="sidebar-brand-logo flex items-center justify-center bg-white/10 rounded-full border border-white/20 text-white shrink-0 select-none"
        aria-label={alt}
      >
        <User className="w-5 h-5 text-white/90 stroke-[1.75]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      className="sidebar-brand-logo object-cover"
      onError={() => setHasError(true)}
    />
  );
};

export interface SidebarHeaderProps {
  brandTitle: string;
  brandSubtitle: string;
  activeFpcLogoUrl: string | null;
  isCollapsed: boolean;
  onCloseMobile?: () => void;
}

export const SidebarHeader: React.FC<SidebarHeaderProps> = ({
  brandTitle,
  brandSubtitle,
  activeFpcLogoUrl,
  isCollapsed,
  onCloseMobile,
}) => {
  const dispatch = useAppDispatch();

  return (
    <div className="sidebar-header">
      <div className="sidebar-brand">
        <LogoAvatar
          key={activeFpcLogoUrl ?? 'no-logo'}
          url={activeFpcLogoUrl}
          alt={brandSubtitle || brandTitle}
        />
        <div className="sidebar-brand-text">
          <h1 className="sidebar-brand-title">{brandTitle}</h1>
          <OrganizationSwitcher isCollapsed={isCollapsed} />
        </div>
      </div>

      <Button
        variant="ghost"
        size="xs"
        iconOnly
        className="sidebar-toggle hidden md:inline-flex"
        onClick={() => dispatch(toggleSidebar())}
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!isCollapsed}
        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <ChevronRight className="w-4 h-4 stroke-[1.75]" />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="xs"
        iconOnly
        onClick={onCloseMobile}
        className="md:hidden p-1 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-surface w-8 h-8 shrink-0"
        aria-label="Close menu"
      >
        <X className="w-5 h-5" />
      </Button>
    </div>
  );
};
