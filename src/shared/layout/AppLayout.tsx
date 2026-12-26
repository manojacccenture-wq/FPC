import React, { useState, Suspense } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { PageLoadingFallback } from '../components/PageLoadingFallback';
import { useLogoutMutation } from '../../features/auth/api/authApi';
import { useAppDispatch, useAppSelector } from '../../app/store/hooks';
import { loggedOut } from '../../features/auth/slices/authSlice';
import { baseApi } from '../../app/api/baseApi';
import { HomeTourController, resetTourState } from '../../features/home-tour';
import { resetFlow03Demo } from '../../features/home-tour/demo/demoSlice';
import { useDemoMode } from '../../features/home-tour/demo/demoMode';
import { resetDemoApiBackendIfLoaded } from '../../features/home-tour/demo/demoApiLoader';

export interface AppLayoutProps {
  children?: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isSidebarCollapsed = useAppSelector((state) => state.ui.isSidebarCollapsed);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const demoMode = useDemoMode();
  const [logout] = useLogoutMutation();

  const handleSignOut = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Even if network call fails or token expired, client session must be purged
    } finally {
      resetDemoApiBackendIfLoaded();
      dispatch(resetFlow03Demo());
      dispatch(resetTourState());
      dispatch(loggedOut());
      dispatch(baseApi.util.resetApiState());
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen min-h-dvh md:h-screen md:h-dvh w-full flex flex-row md:overflow-hidden bg-neutral-50 text-primary">
      {/* 1. Left Sidebar: Reusable Persistent Navigation */}
      <AppSidebar
        isMobileOpen={mobileMenuOpen}
        isCollapsed={isSidebarCollapsed}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSignOut={handleSignOut}
      />

      {/* 2. Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0 md:h-full md:overflow-hidden bg-neutral-50">
        {/* Reusable Application Header */}
        <AppHeader
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
        />

        {demoMode.active && (
          <div
            data-testid="demo-mode-banner"
            data-demo-mode="true"
            role="status"
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-amber-50 border-b border-amber-300 px-3 sm:px-4 py-2 text-[11px] sm:text-xs text-amber-900 shrink-0"
          >
            <span className="font-bold tracking-wide">DEMO MODE · SAMPLE DATA</span>
            <span className="font-medium">
              Fictional sample records · SAMPLE / NOT POSTED · Held in memory only, nothing is saved
            </span>
          </div>
        )}

        {/* 3. Dynamic Center Content Area: Centralized Page Padding & Viewport-Adaptive Max-Width */}
        <main className="flex-1 page-container max-w-[1440px] w-full mx-auto md:min-h-0 md:overflow-y-auto">
          {children || (
            <Suspense fallback={<PageLoadingFallback />}>
              <Outlet />
            </Suspense>
          )}
        </main>
      </div>

      {/* Centralized Interactive Home Tour (Role & Permission Aware) */}
      <HomeTourController />
    </div>
  );
};
export default AppLayout;

