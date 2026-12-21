import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TourOverlay, type TargetRect } from './components/TourOverlay';

const VIEWPORTS: Array<{ label: string; width: number; height: number }> = [
  { label: 'mobile-small 320x568', width: 320, height: 568 },
  { label: 'mobile-small 374x667', width: 374, height: 667 },
  { label: 'mobile 375x667', width: 375, height: 667 },
  { label: 'mobile-large 767x1024', width: 767, height: 1024 },
  { label: 'tablet 768x1024', width: 768, height: 1024 },
  { label: 'tablet 1023x768', width: 1023, height: 768 },
  { label: 'tablet-landscape 1024x768', width: 1024, height: 768 },
  { label: 'small-desktop 1279x800', width: 1279, height: 800 },
  { label: 'desktop 1280x800', width: 1280, height: 800 },
  { label: 'desktop 1535x900', width: 1535, height: 900 },
  { label: 'large-desktop 1536x900', width: 1536, height: 900 },
  { label: 'large-desktop 1920x1080', width: 1920, height: 1080 },
  { label: 'short-landscape 700x360', width: 700, height: 360 },
];

const POPOVER_HEIGHT = 220;
const VIEWPORT_PADDING = 12;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height });
}

function px(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

describe('Tour overlay responsive containment across all breakpoint ranges', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      const isPopover = this.classList.contains('fpc-tour-popover');
      const rect = {
        left: 0,
        top: 0,
        width: isPopover ? 360 : 180,
        height: isPopover ? POPOVER_HEIGHT : 44,
        right: isPopover ? 360 : 180,
        bottom: isPopover ? POPOVER_HEIGHT : 44,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      };
      return rect as DOMRect;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps tooltip, directional arrow and controls inside every viewport range', () => {
    for (const viewport of VIEWPORTS) {
      setViewport(viewport.width, viewport.height);
      const width = Math.min(360, viewport.width - VIEWPORT_PADDING * 2);
      const height = Math.min(POPOVER_HEIGHT, viewport.height - VIEWPORT_PADDING * 2);

      const targets: TargetRect[] = [
        {
          left: viewport.width / 2 - 60,
          top: viewport.height / 2 - 20,
          width: 120,
          height: 40,
          right: viewport.width / 2 + 60,
          bottom: viewport.height / 2 + 20,
        },
        {
          left: 14,
          top: 14,
          width: 120,
          height: 40,
          right: 134,
          bottom: 54,
        },
        {
          left: viewport.width - 134,
          top: viewport.height - 54,
          width: 120,
          height: 40,
          right: viewport.width - 14,
          bottom: viewport.height - 14,
        },
      ];

      for (const targetRect of targets) {
        for (const placement of ['top', 'right', 'bottom', 'left'] as const) {
          const { unmount } = render(
            <TourOverlay
              isOpen
              step={{
                id: `responsive-${placement}`,
                module: 'Responsive Check',
                title: 'Responsive Tour Tooltip',
                description:
                  'Long description text verifies the tooltip stays fully inside the viewport and its arrow points at the highlighted control.',
                targetSelector: '[data-tour="demo"]',
                placement,
                isSafeMutationBoundary: true,
              }}
              stepIndex={1}
              totalSteps={5}
              targetRect={targetRect}
              isWaitingForTarget={false}
              isTargetMissing={false}
              isSaving={false}
              onPrevious={vi.fn()}
              onNext={vi.fn()}
              onSkip={vi.fn()}
              onClose={vi.fn()}
            />
          );

          const overlay = screen.getByTestId('home-tour-overlay');
          const popover = overlay.querySelector<HTMLElement>('.fpc-tour-popover');
          expect(popover).not.toBeNull();
          const left = px(popover!.style.left);
          const top = px(popover!.style.top);

          // Tooltip stays inside the viewport with the 12px viewport padding.
          expect(left, `${viewport.label} ${placement} left`).toBeGreaterThanOrEqual(
            VIEWPORT_PADDING - 0.5
          );
          expect(top, `${viewport.label} ${placement} top`).toBeGreaterThanOrEqual(
            VIEWPORT_PADDING - 0.5
          );
          expect(left + width, `${viewport.label} ${placement} right`).toBeLessThanOrEqual(
            viewport.width - VIEWPORT_PADDING + 0.5
          );
          expect(top + height, `${viewport.label} ${placement} bottom`).toBeLessThanOrEqual(
            viewport.height - VIEWPORT_PADDING + 0.5
          );

          // Arrow always renders for anchored steps and stays inside the tooltip edge.
          const arrow = screen.getByTestId('home-tour-arrow');
          const side = overlay.getAttribute('data-arrow-side');
          if (side === 'top' || side === 'bottom') {
            const arrowLeft = px(arrow.style.left);
            expect(arrowLeft).toBeGreaterThanOrEqual(14 - 0.5);
            expect(arrowLeft).toBeLessThanOrEqual(width - 28 + 0.5);
          } else {
            const arrowTop = px(arrow.style.top);
            expect(arrowTop).toBeGreaterThanOrEqual(14 - 0.5);
            expect(arrowTop).toBeLessThanOrEqual(Math.max(14, height - 28) + 0.5);
          }

          // Essential actions remain rendered on every breakpoint.
          expect(screen.getByRole('button', { name: 'Previous' })).toBeInTheDocument();
          expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
          expect(screen.getByRole('button', { name: 'Skip Tour' })).toBeInTheDocument();
          expect(screen.getByRole('button', { name: 'Close tour' })).toBeInTheDocument();

          unmount();
        }
      }
    }
  });
});
