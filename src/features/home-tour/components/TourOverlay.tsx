import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { Button } from '../../../shared/components';
import type { TourPlacement, TourStep } from '../types/tour.types';

export interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface TourOverlayProps {
  isOpen: boolean;
  step: TourStep | null;
  stepIndex: number;
  totalSteps: number;
  targetRect: TargetRect | null;
  isWaitingForTarget: boolean;
  isTargetMissing: boolean;
  isSaving: boolean;
  isInteractiveDemo?: boolean;
  hasParentTour?: boolean;
  canExploreChild?: boolean;
  childTourLabel?: string;
  onExploreChild?: () => void;
  onReturnToParent?: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}

type ArrowSide = Exclude<TourPlacement, 'center'>;

const POPOVER_WIDTH = 360;
const ESTIMATED_POPOVER_HEIGHT = 215;
const GAP = 16;
const VIEWPORT_PADDING = 12;
const SPOTLIGHT_PADDING = 6;

interface ComputedPlacement {
  style: React.CSSProperties;
  side: ArrowSide;
  arrowStyle: React.CSSProperties;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}

function computeAnchoredPlacement(
  rect: TargetRect,
  preferredPlacement: TourPlacement | undefined,
  measuredHeight: number
): ComputedPlacement {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const width = Math.min(POPOVER_WIDTH, vw - VIEWPORT_PADDING * 2);
  // Use the real measured height so the tooltip never overflows the viewport.
  const estHeight = clamp(measuredHeight, 60, vh - VIEWPORT_PADDING * 2);

  const clampLeft = (left: number) =>
    Math.max(VIEWPORT_PADDING, Math.min(left, vw - width - VIEWPORT_PADDING));
  const clampTop = (top: number) =>
    Math.max(VIEWPORT_PADDING, Math.min(top, vh - estHeight - VIEWPORT_PADDING));

  const targetCenterX = rect.left + rect.width / 2;
  const targetCenterY = rect.top + rect.height / 2;

  const arrowLeftFor = (left: number) => clamp(targetCenterX - left - 7, 14, width - 28);
  const arrowTopFor = (top: number) => clamp(targetCenterY - top - 7, 14, Math.max(14, estHeight - 28));

  const tryPlace = (side: ArrowSide): ComputedPlacement & { fits: boolean } => {
    switch (side) {
      case 'bottom': {
        const left = clampLeft(targetCenterX - width / 2);
        const top = rect.bottom + GAP + SPOTLIGHT_PADDING;
        const fits = top + estHeight <= vh - VIEWPORT_PADDING;
        return {
          fits,
          side,
          style: { top: clampTop(top), left },
          arrowStyle: { left: arrowLeftFor(left) },
        };
      }
      case 'top': {
        const left = clampLeft(targetCenterX - width / 2);
        const top = rect.top - estHeight - GAP - SPOTLIGHT_PADDING;
        const fits = top >= VIEWPORT_PADDING;
        return {
          fits,
          side,
          style: { top: clampTop(top), left },
          arrowStyle: { left: arrowLeftFor(left) },
        };
      }
      case 'right': {
        const left = rect.right + GAP + SPOTLIGHT_PADDING;
        const top = clampTop(targetCenterY - estHeight / 2);
        const fits = left + width <= vw - VIEWPORT_PADDING;
        return {
          fits,
          side,
          style: { top, left: clampLeft(left) },
          arrowStyle: { top: arrowTopFor(top) },
        };
      }
      case 'left': {
        const left = rect.left - width - GAP - SPOTLIGHT_PADDING;
        const top = clampTop(targetCenterY - estHeight / 2);
        const fits = left >= VIEWPORT_PADDING;
        return {
          fits,
          side,
          style: { top, left: clampLeft(left) },
          arrowStyle: { top: arrowTopFor(top) },
        };
      }
    }
  };

  const defaultOrder: ArrowSide[] = ['bottom', 'right', 'top', 'left'];
  const order: ArrowSide[] =
    preferredPlacement && preferredPlacement !== 'center'
      ? [preferredPlacement, ...defaultOrder.filter((p) => p !== preferredPlacement)]
      : defaultOrder;

  for (const candidate of order) {
    const attempt = tryPlace(candidate);
    if (attempt.fits) {
      return { style: attempt.style, side: attempt.side, arrowStyle: attempt.arrowStyle };
    }
  }

  // No side fits fully: choose the side with the most available space and clamp it on-screen.
  const spaceFor = (side: ArrowSide): number => {
    switch (side) {
      case 'top':
        return rect.top - VIEWPORT_PADDING;
      case 'bottom':
        return vh - rect.bottom - VIEWPORT_PADDING;
      case 'left':
        return rect.left - VIEWPORT_PADDING;
      case 'right':
        return vw - rect.right - VIEWPORT_PADDING;
    }
  };
  const fallbackSide = (['top', 'bottom', 'left', 'right'] as ArrowSide[]).reduce((best, side) =>
    spaceFor(side) > spaceFor(best) ? side : best
  );
  const fallback = tryPlace(fallbackSide);
  return { style: fallback.style, side: fallback.side, arrowStyle: fallback.arrowStyle };
}

export const TourOverlay: React.FC<TourOverlayProps> = ({
  isOpen,
  step,
  stepIndex,
  totalSteps,
  targetRect,
  isWaitingForTarget,
  isTargetMissing,
  isSaving,
  isInteractiveDemo = false,
  hasParentTour = false,
  canExploreChild = false,
  childTourLabel,
  onExploreChild,
  onReturnToParent,
  onPrevious,
  onNext,
  onSkip,
  onClose,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState(ESTIMATED_POPOVER_HEIGHT);

  // Measure the real popover height so placement and arrows stay inside the viewport
  // on every breakpoint (small mobile through large desktop).
  useLayoutEffect(() => {
    if (!isOpen || !step?.id) return;
    const el = popoverRef.current;
    if (!el) return;
    const update = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) setMeasuredHeight((prev) => (Math.abs(prev - h) > 1 ? h : prev));
    };
    setMeasuredHeight(ESTIMATED_POPOVER_HEIGHT);
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [isOpen, step?.id, step?.description]);

  const hasAnchoredTarget = Boolean(
    step?.targetSelector && step.placement !== 'center' && targetRect
  );

  const anchored = useMemo(
    () =>
      hasAnchoredTarget && targetRect
        ? computeAnchoredPlacement(targetRect, step?.placement, measuredHeight)
        : null,
    [hasAnchoredTarget, targetRect, step?.placement, measuredHeight]
  );

  const isCentered = !hasAnchoredTarget && !isInteractiveDemo;

  const popoverStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (anchored) return anchored.style;
    if (isInteractiveDemo) {
      return { bottom: 16, right: 16, top: 'auto', left: 'auto' };
    }
    return undefined;
  }, [anchored, isInteractiveDemo]);

  if (!isOpen || !step || typeof document === 'undefined') {
    return null;
  }

  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= totalSteps - 1;
  const progressPercent = totalSteps > 0 ? Math.round(((stepIndex + 1) / totalSteps) * 100) : 0;

  return createPortal(
    <div
      className="fpc-tour-layer"
      role="dialog"
      aria-modal={!isInteractiveDemo}
      aria-labelledby="fpc-tour-title"
      aria-describedby="fpc-tour-description"
      data-testid="home-tour-overlay"
      data-anchored={hasAnchoredTarget ? 'true' : 'false'}
      data-arrow-side={anchored?.side ?? 'none'}
    >
      {/* Spotlight around target element OR dim backdrop for targetless welcome/finish */}
      {hasAnchoredTarget && targetRect ? (
        <div
          className={`fpc-tour-spotlight${isInteractiveDemo ? ' fpc-tour-spotlight--demo' : ''}`}
          aria-hidden="true"
          data-testid="home-tour-spotlight"
          style={{
            top: Math.max(0, targetRect.top - SPOTLIGHT_PADDING),
            left: Math.max(0, targetRect.left - SPOTLIGHT_PADDING),
            width: targetRect.width + SPOTLIGHT_PADDING * 2,
            height: targetRect.height + SPOTLIGHT_PADDING * 2,
          }}
        />
      ) : isInteractiveDemo ? null : (
        <div className="fpc-tour-backdrop" aria-hidden="true" />
      )}

      {/* Anchored Instruction Tooltip with Directional Arrow */}
      <div
        ref={popoverRef}
        className={`fpc-tour-popover${isCentered ? ' fpc-tour-popover--centered' : ''}`}
        style={popoverStyle}
        data-step-id={step.id}
      >
        {anchored && (
          <span
            className={`fpc-tour-arrow fpc-tour-arrow--${anchored.side}`}
            style={anchored.arrowStyle}
            data-testid="home-tour-arrow"
            aria-hidden="true"
          />
        )}

        <div className="fpc-tour-header">
          <div className="min-w-0">
            <div className="fpc-tour-eyebrow">
              {step.module}
              {step.groupLabel ? ` · ${step.groupLabel}` : ''}
            </div>
            <h2 id="fpc-tour-title" className="fpc-tour-title">
              {step.title}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            iconOnly
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close tour"
            className="w-7 h-7 shrink-0 text-secondary hover:text-primary"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <p id="fpc-tour-description" className="fpc-tour-description">
          {step.description}
        </p>

        {step.isSafeMutationBoundary && (
          <div className="fpc-tour-note fpc-tour-note--warning">
            Safe walkthrough stop: this tour explains this action without submitting or changing real
            business data.
          </div>
        )}

        {step.tip && <div className="fpc-tour-note">{step.tip}</div>}

        {(canExploreChild && onExploreChild) || (hasParentTour && onReturnToParent) ? (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {canExploreChild && onExploreChild && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={onExploreChild}
                data-testid="tour-explore-child-btn"
                className="text-xs font-semibold text-brand bg-brand-soft hover:bg-forest-100"
              >
                {childTourLabel || 'Explore this section →'}
              </Button>
            )}
            {hasParentTour && onReturnToParent && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onReturnToParent}
                data-testid="tour-return-parent-btn"
                className="text-xs"
              >
                ← Return to parent tour
              </Button>
            )}
          </div>
        ) : null}

        {isWaitingForTarget && (
          <div className="text-[11px] text-secondary" aria-live="polite">
            Locating this control on screen...
          </div>
        )}

        {isTargetMissing && step.targetSelector && (
          <div className="fpc-tour-note" role="status">
            {step.fallbackMessage ||
              'This element is not currently visible on your screen. Click Next to continue to the next available step.'}
          </div>
        )}

        <div
          className="fpc-tour-progress-track"
          role="progressbar"
          aria-valuenow={stepIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
        >
          <div className="fpc-tour-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="fpc-tour-footer">
          <div className="flex items-center gap-2">
            <span className="fpc-tour-step-counter" data-testid="home-tour-counter">
              Step {stepIndex + 1} of {totalSteps}
            </span>
            {!isLast && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onSkip}
                disabled={isSaving}
                className="text-xs text-secondary hover:text-primary px-2"
              >
                Skip Tour
              </Button>
            )}
          </div>

          <div className="fpc-tour-footer-actions">
            {!isFirst && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                leadingIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                onClick={onPrevious}
                disabled={isSaving}
                className="h-8 px-2.5 text-xs"
              >
                Previous
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              leadingIcon={isLast ? <Check className="w-3.5 h-3.5" /> : undefined}
              trailingIcon={!isLast ? <ChevronRight className="w-3.5 h-3.5" /> : undefined}
              onClick={onNext}
              disabled={isSaving}
              className="h-8 px-3 text-xs"
            >
              {isLast ? (hasParentTour ? 'Done · Back to Parent' : 'Finish Tour') : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
