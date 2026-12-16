import type { FC, ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface PrintPortalProps {
  children: ReactNode;
}

/**
 * Renders print-only content into `#print-root`, a sibling of the app root.
 *
 * Keeping it outside the app shell means the document is laid out in normal
 * flow, so the browser paginates it natively and the app's scroll containers
 * can never clip it. The container is declared in `index.html`; when it is
 * unavailable (unit tests, portals-less renders) nothing is rendered.
 */
export const PrintPortal: FC<PrintPortalProps> = ({ children }) => {
  if (typeof document === 'undefined') return null;
  const target = document.getElementById('print-root');
  if (!target) return null;
  return createPortal(children, target);
};

export default PrintPortal;
