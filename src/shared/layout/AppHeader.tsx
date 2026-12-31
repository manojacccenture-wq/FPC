import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, Menu, HelpCircle, Compass, Headphones, PlayCircle } from 'lucide-react';
import { Button, Modal, NetworkStatusBadge } from '../components';
import { APP_CONFIG, AUTH_ROLES } from '../config/appConfig';
import { useAppDispatch, useAppSelector } from '../../app/store/hooks';
import {
  requestTourReplay,
  getTourDefinitionForRole,
  getAvailableFeatureTours,
  startTour,
} from '../../features/home-tour';
import { resetFlow03Demo } from '../../features/home-tour/demo/demoSlice';
import { NAVIGATION_CONFIG } from './navigation.config';
import { resolveBreadcrumbFromConfig } from './navigationMatcher';

export interface AppHeaderProps {
  onToggleMobileMenu?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  onToggleMobileMenu,
}) => {
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isHelpMenuOpen, setIsHelpMenuOpen] = useState(false);
  const helpMenuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const dispatch = useAppDispatch();
  const activeRole = useAppSelector((state) => state.auth.activeRole);
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const hasHomeTour = Boolean(getTourDefinitionForRole(activeRole));
  const availableFeatureTours = useMemo(
    () => getAvailableFeatureTours(activeRole, currentUser?.permissions),
    [activeRole, currentUser?.permissions]
  );

  useEffect(() => {
    if (!isHelpMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (helpMenuRef.current && !helpMenuRef.current.contains(event.target as Node)) {
        setIsHelpMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHelpMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isHelpMenuOpen]);

  // Dynamic role-aware breadcrumb mapping matching application location
  const { eyebrow, breadcrumb } = useMemo(() => {
    const pathname = location.pathname;

    // FPC Workspace Routes — resolved from centralized navigation config (single source of truth)
    const fpcBreadcrumb = resolveBreadcrumbFromConfig(pathname, NAVIGATION_CONFIG.FpcAdmin.groups);
    if (fpcBreadcrumb) {
      return {
        eyebrow: fpcBreadcrumb.eyebrow,
        breadcrumb: fpcBreadcrumb.trail,
      };
    }

    // TSF Admin Routes
    if (pathname.startsWith('/admin/onboard')) {
      return {
        eyebrow: 'FPC MANAGEMENT',
        breadcrumb: 'FPC Management > Onboard New FPC',
      };
    }
    if (pathname.startsWith('/admin/all-fpcs')) {
      return {
        eyebrow: 'FPC MANAGEMENT',
        breadcrumb: 'FPC Management > All FPCs',
      };
    }
    if (pathname.startsWith('/admin/pending-approvals')) {
      return {
        eyebrow: 'FPC MANAGEMENT',
        breadcrumb: 'FPC Management > Pending Approvals',
      };
    }
    if (pathname.startsWith('/admin/monitoring')) {
      return {
        eyebrow: 'PROGRAMME MONITORING',
        breadcrumb: 'Monitoring > Operational Targets',
      };
    }
    if (pathname.startsWith('/admin/network-data')) {
      return {
        eyebrow: 'NETWORK OVERVIEW',
        breadcrumb: 'Network Data > State Directory',
      };
    }
    if (pathname.startsWith('/admin/analytics')) {
      return {
        eyebrow: 'ANALYTICS & REPORTING',
        breadcrumb: 'Analytics and MIS > Season Progress',
      };
    }
    if (pathname.startsWith('/admin/gallery')) {
      return {
        eyebrow: 'DIGITAL ARCHIVE',
        breadcrumb: 'Gallery > Field Documentation',
      };
    }
    if (pathname.startsWith('/admin/administration')) {
      return {
        eyebrow: 'SYSTEM SETTINGS',
        breadcrumb: 'Administration > Permissions & Roles',
      };
    }
    if (pathname.startsWith('/admin/dashboard')) {
      return {
        eyebrow: 'CENTRAL ADMINISTRATION',
        breadcrumb: 'Dashboard > System Overview',
      };
    }

    // Contextual Fallbacks
    if (activeRole === AUTH_ROLES.FPC_ADMIN) {
      return {
        eyebrow: 'ENTERPRISE WORKSPACE',
        breadcrumb: 'FPC Portal',
      };
    }
    if (activeRole === AUTH_ROLES.TSF_ADMIN) {
      return {
        eyebrow: 'CENTRAL ADMINISTRATION',
        breadcrumb: 'Dashboard > System Overview',
      };
    }

    return {
      eyebrow: 'WORKSPACE',
      breadcrumb: 'Home',
    };
  }, [location.pathname, activeRole]);

  return (
    <header className="h-16 bg-white border-b border-default page-header-spacing flex items-center justify-between sticky top-0 z-30 shrink-0">
      {/* Left: Mobile Toggle + Breadcrumb Info */}
      <div className="flex items-center gap-3.5 text-left">
        {onToggleMobileMenu && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            iconOnly
            onClick={onToggleMobileMenu}
            className="md:hidden p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-neutral-50 w-8 h-8"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </Button>
        )}

        <div className="flex flex-col justify-center">
          <div className="floating-label font-bold text-brand leading-none mb-1">
            {eyebrow}
          </div>
          <div className="font-medium text-primary leading-tight">
            {breadcrumb}
          </div>
        </div>
      </div>

      {/* Right: Actions (Connectivity Status + Help + English Pill + Notification Bell) */}
      <div className="flex items-center gap-2.5 sm:gap-3.5" data-tour="header-actions">
        {/* Global Connectivity Indicator (Offline persistent / Online 4s transient) */}
        <NetworkStatusBadge />

        {/* Global Help Dropdown (Home Tour + Help & Support Desk) */}
        <div className="relative" ref={helpMenuRef} data-tour="header-help">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leadingIcon={<HelpCircle className="w-3.5 h-3.5 text-secondary" />}
            onClick={() => setIsHelpMenuOpen((prev) => !prev)}
            className="h-8 px-3 sm:px-3.5 text-xs font-medium rounded-control border-default hover:bg-neutral-50 shadow-2xs"
            aria-label="Help and Support"
            aria-haspopup="menu"
            aria-expanded={isHelpMenuOpen}
          >
            Help
          </Button>

          {isHelpMenuOpen && (
            <div className="fpc-tour-help-menu" role="menu" aria-label="Help menu">
              {hasHomeTour && (
                <button
                  type="button"
                  role="menuitem"
                  className="fpc-tour-help-item"
                  onClick={() => {
                    setIsHelpMenuOpen(false);
                    dispatch(requestTourReplay());
                  }}
                >
                  <Compass className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <span className="fpc-tour-help-item-title">Home Tour</span>
                    <span className="fpc-tour-help-item-desc">
                      Replay the guided app walkthrough
                    </span>
                  </span>
                </button>
              )}
              {availableFeatureTours.length > 0 && (
                <>
                  <div className="fpc-tour-help-divider" role="separator" />
                  <div className="fpc-tour-help-section-label">Feature Tours (Guided Walkthroughs)</div>
                  {availableFeatureTours.map((tour) => (
                    <button
                      key={tour.id}
                      type="button"
                      role="menuitem"
                      className="fpc-tour-help-item"
                      onClick={() => {
                        setIsHelpMenuOpen(false);
                        if (tour.demoId === 'flow03-supplier-procurement') {
                          dispatch(resetFlow03Demo());
                        }
                        dispatch(
                          startTour({
                            tourId: tour.id,
                            tourVersion: tour.version,
                            mode: 'replay',
                            demoId: tour.demoId ?? null,
                            startIndex: 0,
                          })
                        );
                      }}
                    >
                      <PlayCircle className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <span className="fpc-tour-help-item-title">
                          {tour.moduleLabel || tour.title}
                        </span>
                        <span className="fpc-tour-help-item-desc">
                          {tour.summary || 'Interactive walkthrough with sample data'}
                        </span>
                      </span>
                    </button>
                  ))}
                  <div className="fpc-tour-help-divider" role="separator" />
                </>
              )}
              <button
                type="button"
                role="menuitem"
                className="fpc-tour-help-item"
                onClick={() => {
                  setIsHelpMenuOpen(false);
                  setIsHelpModalOpen(true);
                }}
              >
                <Headphones className="w-4 h-4 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <span className="fpc-tour-help-item-title">Help & Support Desk</span>
                  <span className="fpc-tour-help-item-desc">
                    Helpline and operational support
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* English Pill Button */}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8 px-4 sm:px-5 bg-brand-soft hover:bg-forest-100 text-brand rounded-control transition-colors shadow-2xs border-transparent font-medium"
        >
          English
        </Button>

        {/* Notification Bell with red badge */}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          iconOnly
          aria-label="Notifications"
          className="relative p-2 rounded-full text-secondary hover:text-primary hover:bg-neutral-50 transition-colors w-8 h-8"
        >
          <Bell className="w-4 h-4 stroke-[2]" />
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger ring-2 ring-white"
            aria-hidden="true"
          />
        </Button>
      </div>

      {/* Centralized Help & Support Dialog */}
      <Modal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        title="Help & Support Desk"
        description="Operational assistance and technical support for FPC administrators."
        size="md"
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsHelpModalOpen(false)}
            className="text-xs"
          >
            Close
          </Button>
        }
      >
        <div className="space-y-4 text-xs text-left">
          <div className="p-3 bg-brand-soft/40 border border-brand/20 rounded-control">
            <h4 className="font-semibold text-brand text-sm mb-1">{APP_CONFIG.organization} Support</h4>
            <p className="text-secondary leading-relaxed">
              For queries regarding FPC onboarding, statutory documentation review, or technical issues, reach our dedicated operations desk.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 border border-default rounded-control bg-neutral-50">
              <span className="text-secondary block font-medium mb-1">Toll-Free Helpline</span>
              <a
                href={`tel:${APP_CONFIG.tollFreeHelpline}`}
                className="text-brand font-semibold hover:underline text-sm block"
              >
                {APP_CONFIG.tollFreeHelpline}
              </a>
              <span className="text-secondary text-[11px] block mt-0.5">Mon–Sat (9:00 AM – 6:00 PM)</span>
            </div>

            <div className="p-3 border border-default rounded-control bg-neutral-50">
              <span className="text-secondary block font-medium mb-1">Support Email</span>
              <a
                href={`mailto:${APP_CONFIG.supportEmail}`}
                className="text-brand font-semibold hover:underline text-sm block"
              >
                {APP_CONFIG.supportEmail}
              </a>
              <span className="text-secondary text-[11px] block mt-0.5">Response within 24 business hours</span>
            </div>
          </div>

          <div className="text-secondary text-[11px] leading-relaxed pt-1">
            Documentation guidelines, license validity rules, and user guides are aligned with the Ministry of Corporate Affairs (MCA) and Tata Steel Foundation compliance frameworks.
          </div>
        </div>
      </Modal>
    </header>
  );
};

export default AppHeader;
