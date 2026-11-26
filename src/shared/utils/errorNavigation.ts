export interface ScrollHighlightOptions {
  focus?: boolean;
  highlightDurationMs?: number;
}

const HIGHLIGHT_CLASSES = [
  'ring-2',
  'ring-danger',
  'ring-offset-2',
  'rounded-xl',
  'transition-all',
  'duration-300',
];

function resolveVisibleTarget(element: HTMLElement): HTMLElement {
  // Hidden file inputs (`display: none` / `sr-only`) cannot be scrolled into view
  // directly; promote to their nearest visible wrapper (dropzone or label).
  if (element instanceof HTMLInputElement && element.type === 'file') {
    if (element.offsetParent === null || element.classList.contains('hidden')) {
      return element.parentElement ?? element;
    }
  }
  return element;
}

/**
 * Smoothly scrolls an invalid form field or upload dropzone into view, focuses the
 * interactive element when appropriate, and applies a temporary visual highlight ring.
 */
export function scrollToAndHighlightField(
  selector: string,
  options?: ScrollHighlightOptions
): boolean {
  if (!selector) return false;

  const rawElement = document.querySelector<HTMLElement>(selector);
  if (!rawElement) return false;

  const target = resolveVisibleTarget(rawElement);
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });

  if (options?.focus !== false) {
    const focusable =
      rawElement.tagName === 'INPUT' && (rawElement as HTMLInputElement).type !== 'file'
        ? rawElement
        : rawElement.tagName === 'SELECT' ||
            rawElement.tagName === 'TEXTAREA' ||
            rawElement.tagName === 'BUTTON'
          ? rawElement
          : target.querySelector<HTMLElement>(
              'input:not([type="file"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
            );

    if (focusable) {
      focusable.focus({ preventScroll: true });
    }
  }

  target.classList.add(...HIGHLIGHT_CLASSES);
  window.setTimeout(() => {
    target.classList.remove(...HIGHLIGHT_CLASSES);
  }, options?.highlightDurationMs ?? 4000);

  return true;
}
