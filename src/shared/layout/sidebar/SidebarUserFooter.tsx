import React from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '../../components';

export interface SidebarUserFooterProps {
  displayName: string;
  displayRole: string;
  userInitials: string;
  onSignOut?: () => void;
}

export const SidebarUserFooter: React.FC<SidebarUserFooterProps> = ({
  displayName,
  displayRole,
  userInitials,
  onSignOut,
}) => {
  return (
    <div className="sidebar-footer" data-tour="sidebar-footer">
      <div className="sidebar-user">
        <div className="sidebar-avatar" title={displayName}>
          {userInitials}
        </div>
        <div className="sidebar-user-text">
          <p className="sidebar-user-name" title={displayName}>{displayName}</p>
          <span className="sidebar-user-role">{displayRole}</span>
        </div>
        {onSignOut && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            iconOnly
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="shrink-0 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-surface cursor-pointer transition-colors w-8 h-8"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
};
