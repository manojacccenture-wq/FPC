import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks';
import { setSidebarCollapsed } from '../../../shared/slices/uiSlice';
import {
  useCompleteUserTourMutation,
  useGetUserTourStatusQuery,
  useReplayUserTourMutation,
  useSkipUserTourMutation,
} from '../api/userToursApi';
import { filterStepsForUser, getTourDefinitionForRole } from '../constants/tourCatalog';
import { getTourById } from '../constants/tourRegistry';
import {
  closeTour,
  enterChildTour,
  returnToParentTour,
  setTourStepIndex,
  startTour,
} from '../slices/tourSlice';
import { resetFlow03Demo, setDemoView } from '../demo/demoSlice';
import type { DemoFlow03View } from '../demo/demo.types';
import { Flow03DemoWorkspace } from '../demo/flow03/Flow03DemoWorkspace';
import { baseApi } from '../../../app/api/baseApi';
import { ALL_TAG_TYPES, TAG_TYPES } from '../../../app/api/tagTypes';
import { clearDemoMode, setDemoModeActive } from '../demo/demoMode';
import { resetDemoApiBackendIfLoaded } from '../demo/demoApiLoader';
import { TourOverlay, type TargetRect } from './TourOverlay';

const BUSINESS_CACHE_TAGS = ALL_TAG_TYPES.filter(
  (tag) => tag !== TAG_TYPES.Auth && tag !== TAG_TYPES.UserTour
);

const TARGET_WAIT_TIMEOUT_MS = 3500;
const TARGET_POLL_INTERVAL_MS = 100;

const FLOW03_STEP_VIEW_MAP: Readonly<Record<string, DemoFlow03View>> = {
  'f03-manage-catalogue': 'manage',
  'f03-link-supplier': 'manage',
  'f03-browse-catalogue': 'catalogue',
  'f03-add-cart': 'catalogue',
  'f03-select-supplier-store': 'checkout',
  'f03-review-qty-price': 'checkout',
  'f03-gst-calculation': 'checkout',
  'f03-preview-po': 'checkout',
  'f03-po-list': 'orders',
  'f03-open-grn-modal': 'orders',
  'f03-quality-split': 'orders',
  'f03-batch-capture': 'orders',
  'f03-grn-preview': 'document',
  'f03-summary': 'summary',
};

function readVisibleRect(selector: string): TargetRect | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    right: rect.right,
    bottom: rect.bottom,
  };
}

function tryActivateElement(selector: string, attribute: 'aria-selected' | 'aria-expanded') {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return false;
  if (el.getAttribute(attribute) !== 'true') {
    el.click();
  }
  return true;
}

export const HomeTourController: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { isAuthenticated, isInitialized, activeRole, activeFpcId, currentUser, mustChangePassword } =
    useAppSelector((state) => state.auth);
  const isSidebarCollapsed = useAppSelector((state) => state.ui.isSidebarCollapsed);
  const {
    isOpen,
    tourId: activeTourId,
    activeDemoId,
    currentStepIndex,
    mode,
    parentStack,
    autoStartedKeys,
    replayRequestId,
  } = useAppSelector((state) => state.homeTour);

  const [targetState, setTargetState] = useState<{
    stepId: string;
    rect: TargetRect | null;
    status: 'waiting' | 'found' | 'missing';
  } | null>(null);
  const lastHandledReplayRef = useRef<number>(0);

  const homeTourDefinition = useMemo(() => getTourDefinitionForRole(activeRole), [activeRole]);
  const tourDefinition = useMemo(
    () =>
      isOpen && activeTourId
        ? getTourById(activeTourId) ?? homeTourDefinition
        : homeTourDefinition,
    [isOpen, activeTourId, homeTourDefinition]
  );
  const isFlow03Demo = Boolean(isOpen && activeDemoId === 'flow03-supplier-procurement');
  // Every feature/inner tour runs on the real application routes, backed only by the
  // in-memory sample demo backend. Flow03 keeps its dedicated workspace.
  const isRouteDemo = Boolean(
    isOpen &&
      activeTourId &&
      !isFlow03Demo &&
      (tourDefinition?.kind === 'feature' || tourDefinition?.kind === 'inner')
  );
  const isInteractiveDemo = isFlow03Demo || (isRouteDemo && Boolean(tourDefinition?.demoId));
  const hasParentTour = parentStack.length > 0;

  const effectiveFpcId = useMemo(() => {
    if (activeRole === 'TsfAdmin') {
      return activeFpcId || null;
    }
    return activeFpcId || currentUser?.activeFpcId || null;
  }, [activeRole, activeFpcId, currentUser?.activeFpcId]);

  const visibleSteps = useMemo(() => {
    if (!tourDefinition) return [];
    return filterStepsForUser(tourDefinition, activeRole, currentUser?.permissions);
  }, [tourDefinition, activeRole, currentUser?.permissions]);

  const canQueryTourStatus = Boolean(
    isAuthenticated &&
      isInitialized &&
      currentUser?.userId &&
      homeTourDefinition &&
      !mustChangePassword &&
      visibleSteps.length > 0
  );

  const { data: tourStatus } = useGetUserTourStatusQuery(
    {
      tourId: homeTourDefinition?.id ?? 'fpc-admin-home',
      version: homeTourDefinition?.version ?? 1,
      fpcId: effectiveFpcId,
    },
    { skip: !canQueryTourStatus }
  );

  const [completeUserTour, { isLoading: isCompleting }] = useCompleteUserTourMutation();
  const [skipUserTour, { isLoading: isSkipping }] = useSkipUserTourMutation();
  const [replayUserTour] = useReplayUserTourMutation();

  const isSaving = isCompleting || isSkipping;

  const autoStartKey = useMemo(() => {
    if (!currentUser?.userId || !homeTourDefinition) return null;
    return `${currentUser.userId}:${homeTourDefinition.id}:v${homeTourDefinition.version}:${effectiveFpcId ?? 'platform'}`;
  }, [currentUser?.userId, homeTourDefinition, effectiveFpcId]);

  // First-login auto-start once auth, permissions, and backend status have resolved.
  useEffect(() => {
    if (!canQueryTourStatus || !homeTourDefinition || !autoStartKey || isOpen) return;
    if (!tourStatus?.shouldAutoStart) return;
    if (autoStartedKeys.includes(autoStartKey)) return;

    dispatch(
      startTour({
        tourId: homeTourDefinition.id,
        tourVersion: homeTourDefinition.version,
        mode: 'auto',
        autoStartKey,
        startIndex: 0,
      })
    );
  }, [
    canQueryTourStatus,
    homeTourDefinition,
    autoStartKey,
    isOpen,
    tourStatus?.shouldAutoStart,
    autoStartedKeys,
    dispatch,
  ]);

  // Manual replay triggered from Header -> Help -> Home Tour.
  useEffect(() => {
    if (replayRequestId === 0 || replayRequestId === lastHandledReplayRef.current) return;
    if (!homeTourDefinition || visibleSteps.length === 0) return;

    lastHandledReplayRef.current = replayRequestId;

    void replayUserTour({
      tourId: homeTourDefinition.id,
      body: {
        tourVersion: homeTourDefinition.version,
        fpcId: effectiveFpcId,
      },
    }).catch(() => {
      // Never block user-initiated Help replay if backend telemetry call fails.
    });

    const firstRoute = homeTourDefinition.steps[0]?.route ?? homeTourDefinition.defaultRoute;
    if (firstRoute && location.pathname !== firstRoute) {
      navigate(firstRoute);
    }

    dispatch(
      startTour({
        tourId: homeTourDefinition.id,
        tourVersion: homeTourDefinition.version,
        mode: 'replay',
        startIndex: 0,
      })
    );
  }, [
    replayRequestId,
    homeTourDefinition,
    visibleSteps,
    effectiveFpcId,
    location.pathname,
    navigate,
    replayUserTour,
    dispatch,
  ]);

  // Turn DEMO MODE on before child page queries can start, and cleanly reset when exiting demo mode.
  // Invalidate ONLY business cache tags — NEVER call `baseApi.util.resetApiState()`, which wipes
  // `getCurrentUser` (/api/v1/auth/me) and causes AppInitGate to unmount this controller in a loop.
  const activeTourIdRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    activeTourIdRef.current = activeTourId;
  }, [activeTourId]);

  useLayoutEffect(() => {
    if (!isRouteDemo) return;
    resetDemoApiBackendIfLoaded();
    if (activeTourIdRef.current) {
      setDemoModeActive(activeTourIdRef.current);
    }
    dispatch(baseApi.util.invalidateTags(BUSINESS_CACHE_TAGS));
    return () => {
      clearDemoMode();
      resetDemoApiBackendIfLoaded();
      dispatch(baseApi.util.invalidateTags(BUSINESS_CACHE_TAGS));
    };
  }, [isRouteDemo, dispatch]);

  useLayoutEffect(() => {
    if (isRouteDemo && activeTourId) {
      setDemoModeActive(activeTourId);
    }
  }, [isRouteDemo, activeTourId]);

  const safeStepIndex = Math.min(currentStepIndex, Math.max(0, visibleSteps.length - 1));
  const currentStep = isOpen ? visibleSteps[safeStepIndex] ?? null : null;

  // Full arrow-based target orchestration:
  // Route → Sidebar → Accordion → Tab → Wait → Scroll → Spotlight + Arrow (live ResizeObserver sync)
  useEffect(() => {
    if (!isOpen || !currentStep) return;

    if (isFlow03Demo) {
      const targetView = FLOW03_STEP_VIEW_MAP[currentStep.id];
      if (targetView) {
        dispatch(setDemoView(targetView));
      }
    } else {
      if (currentStep.requiresExpandedSidebar && isSidebarCollapsed) {
        dispatch(setSidebarCollapsed(false));
      }
      if (currentStep.route) {
        const [routePath, routeQuery] = currentStep.route.split('?');
        const search = location.search.replace(/^\?/, '');
        const needsNavigation =
          location.pathname !== routePath || (routeQuery !== undefined && search !== routeQuery);
        if (needsNavigation) {
          navigate(currentStep.route);
        }
      }
    }

    if (!currentStep.targetSelector || currentStep.placement === 'center') {
      return;
    }

    const selector = currentStep.targetSelector;
    const tabSelector = currentStep.tabSelector;
    const accordionSelector = currentStep.accordionSelector;
    const stepId = currentStep.id;
    let cancelled = false;
    let pollTimer: number | undefined;
    let activatedTab = false;
    let activatedAccordion = false;
    let observer: ResizeObserver | null = null;
    const startedAt = Date.now();

    const tryLocate = () => {
      if (cancelled) return;

      if (accordionSelector && !activatedAccordion) {
        activatedAccordion = tryActivateElement(accordionSelector, 'aria-expanded');
      }
      if (tabSelector && !activatedTab) {
        activatedTab = tryActivateElement(tabSelector, 'aria-selected');
      }

      const el = document.querySelector<HTMLElement>(selector);
      if (el) {
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
        }
        const rect = readVisibleRect(selector);
        if (rect) {
          setTargetState({ stepId, rect, status: 'found' });
          if (typeof ResizeObserver !== 'undefined' && !observer) {
            observer = new ResizeObserver(() => {
              if (cancelled) return;
              const nextRect = readVisibleRect(selector);
              if (nextRect) {
                setTargetState({ stepId, rect: nextRect, status: 'found' });
              }
            });
            observer.observe(el);
          }
          return;
        }
      }

      if (Date.now() - startedAt >= TARGET_WAIT_TIMEOUT_MS) {
        setTargetState({ stepId, rect: null, status: 'missing' });
        return;
      }

      setTargetState({ stepId, rect: null, status: 'waiting' });
      pollTimer = window.setTimeout(tryLocate, TARGET_POLL_INTERVAL_MS);
    };

    pollTimer = window.setTimeout(tryLocate, 0);

    const handleReposition = () => {
      if (cancelled) return;
      const rect = readVisibleRect(selector);
      if (rect) {
        setTargetState({ stepId, rect, status: 'found' });
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      cancelled = true;
      if (pollTimer !== undefined) {
        window.clearTimeout(pollTimer);
      }
      if (observer) {
        observer.disconnect();
      }
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [
    isOpen,
    isFlow03Demo,
    currentStep,
    isSidebarCollapsed,
    location.pathname,
    location.search,
    navigate,
    dispatch,
  ]);

  const activeStepId = currentStep?.id ?? null;
  const activeNeedsTarget = Boolean(
    isOpen && currentStep?.targetSelector && currentStep.placement !== 'center'
  );
  const matchingTargetState =
    activeNeedsTarget && targetState?.stepId === activeStepId ? targetState : null;
  const targetRect = matchingTargetState?.rect ?? null;
  const isWaitingForTarget = matchingTargetState?.status === 'waiting';
  const isTargetMissing = matchingTargetState?.status === 'missing';

  const exitActiveDemoAndClose = useCallback(() => {
    if (isFlow03Demo) {
      dispatch(resetFlow03Demo());
    }
    dispatch(closeTour());
  }, [isFlow03Demo, dispatch]);

  const handleReturnToParent = useCallback(() => {
    if (isFlow03Demo) {
      dispatch(resetFlow03Demo());
    }
    dispatch(returnToParentTour());
  }, [isFlow03Demo, dispatch]);

  const childTour = useMemo(
    () => (currentStep?.childTourId ? getTourById(currentStep.childTourId) : null),
    [currentStep]
  );

  const handleExploreChild = useCallback(() => {
    if (!childTour) return;
    dispatch(
      enterChildTour({
        tourId: childTour.id,
        tourVersion: childTour.version,
        demoId: childTour.demoId ?? null,
      })
    );
  }, [childTour, dispatch]);

  const handleComplete = useCallback(async () => {
    if (hasParentTour) {
      handleReturnToParent();
      return;
    }
    if (!tourDefinition || isInteractiveDemo) {
      exitActiveDemoAndClose();
      return;
    }
    try {
      await completeUserTour({
        tourId: tourDefinition.id,
        body: {
          tourVersion: tourDefinition.version,
          lastStepId: currentStep?.id ?? null,
          fpcId: effectiveFpcId,
        },
      }).unwrap();
    } catch {
      // Gracefully close tour even if persistence fails temporarily.
    } finally {
      exitActiveDemoAndClose();
    }
  }, [
    hasParentTour,
    handleReturnToParent,
    tourDefinition,
    isInteractiveDemo,
    completeUserTour,
    currentStep,
    effectiveFpcId,
    exitActiveDemoAndClose,
  ]);

  const handleSkip = useCallback(async () => {
    if (!tourDefinition || isInteractiveDemo) {
      exitActiveDemoAndClose();
      return;
    }
    try {
      await skipUserTour({
        tourId: tourDefinition.id,
        body: {
          tourVersion: tourDefinition.version,
          lastStepId: currentStep?.id ?? null,
          fpcId: effectiveFpcId,
        },
      }).unwrap();
    } catch {
      // Gracefully close tour even if persistence fails temporarily.
    } finally {
      exitActiveDemoAndClose();
    }
  }, [
    tourDefinition,
    isInteractiveDemo,
    skipUserTour,
    currentStep,
    effectiveFpcId,
    exitActiveDemoAndClose,
  ]);

  const handleClose = useCallback(() => {
    if (mode === 'replay' || isInteractiveDemo) {
      exitActiveDemoAndClose();
      return;
    }
    void handleSkip();
  }, [mode, isInteractiveDemo, exitActiveDemoAndClose, handleSkip]);

  const handlePrevious = useCallback(() => {
    if (safeStepIndex > 0) {
      dispatch(setTourStepIndex(safeStepIndex - 1));
    }
  }, [safeStepIndex, dispatch]);

  const handleNext = useCallback(() => {
    if (safeStepIndex < visibleSteps.length - 1) {
      dispatch(setTourStepIndex(safeStepIndex + 1));
    } else {
      void handleComplete();
    }
  }, [safeStepIndex, visibleSteps.length, dispatch, handleComplete]);

  // Keyboard navigation while tour dialog is active (ignoring editable form controls).
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (event.key === 'Escape') {
        if (isInteractiveDemo) return; // Let inner modals handle Escape first
        event.preventDefault();
        handleClose();
      } else if (!isEditable && event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (!isEditable && event.key === 'ArrowLeft' && safeStepIndex > 0) {
        event.preventDefault();
        handlePrevious();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isInteractiveDemo, safeStepIndex, handleClose, handleNext, handlePrevious]);

  return (
    <>
      {isFlow03Demo && <Flow03DemoWorkspace onExit={exitActiveDemoAndClose} />}
      <TourOverlay
        isOpen={isOpen}
        step={currentStep}
        stepIndex={safeStepIndex}
        totalSteps={visibleSteps.length}
        targetRect={targetRect}
        isWaitingForTarget={isWaitingForTarget}
        isTargetMissing={isTargetMissing}
        isSaving={isSaving}
        isInteractiveDemo={isInteractiveDemo}
        hasParentTour={hasParentTour}
        canExploreChild={Boolean(childTour)}
        childTourLabel={currentStep?.childTourLabel}
        onExploreChild={handleExploreChild}
        onReturnToParent={handleReturnToParent}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onSkip={() => void handleSkip()}
        onClose={handleClose}
      />
    </>
  );
};
