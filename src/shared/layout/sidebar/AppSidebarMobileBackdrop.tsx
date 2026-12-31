import React from 'react';

export interface AppSidebarMobileBackdropProps {
  onCloseMobile?: () => void;
}

export const AppSidebarMobileBackdrop: React.FC<AppSidebarMobileBackdropProps> = ({
  onCloseMobile,
}) => {
  return (
    <div
      onClick={onCloseMobile}
      className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-xs transition-opacity"
      aria-hidden="true"
    />
  );
};
