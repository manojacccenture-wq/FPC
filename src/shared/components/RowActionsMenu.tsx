import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from './Button';

export interface RowActionItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}

export interface RowActionsMenuProps {
  items: readonly RowActionItem[];
  ariaLabel?: string;
}

interface MenuPosition {
  top: number;
  left: number;
}

// Ensures at most one row actions menu is open across a table at any time.
let activeMenu: { token: object; close: () => void } | null = null;

export const RowActionsMenu: React.FC<RowActionsMenuProps> = ({
  items,
  ariaLabel = 'Row actions',
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuTokenRef = useRef<object>({});
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition>({ top: 0, left: 0 });

  const close = useCallback(() => {
    setIsOpen(false);
    if (activeMenu?.token === menuTokenRef.current) {
      activeMenu = null;
    }
  }, []);

  const openMenu = useCallback(() => {
    if (activeMenu && activeMenu.token !== menuTokenRef.current) {
      activeMenu.close();
    }
    activeMenu = { token: menuTokenRef.current, close };

    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 216;
      const estimatedHeight = items.length * 36 + 12;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow < estimatedHeight && rect.top > estimatedHeight
          ? rect.top - estimatedHeight - 4
          : rect.bottom + 4;
      const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth));
      setPosition({ top, left });
    }
    setIsOpen(true);
  }, [close, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const menuToken = menuTokenRef.current;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        close();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      if (activeMenu?.token === menuToken) {
        activeMenu = null;
      }
    };
  }, [isOpen, close]);

  if (items.length === 0) return null;

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="xs"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(event) => {
          event.stopPropagation();
          if (isOpen) close();
          else openMenu();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation();
          }
        }}
      >
        <MoreVertical className="w-4 h-4" />
      </Button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={ariaLabel}
            style={{ top: position.top, left: position.left }}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' ||
                event.key === ' ' ||
                event.key === 'Escape'
              ) {
                event.stopPropagation();
              }
            }}
            className="fixed z-[100] w-54 min-w-[200px] rounded-xl bg-white border border-neutral-200 shadow-lg py-1.5"
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  close();
                  item.onClick();
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.stopPropagation();
                  }
                }}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
                  item.tone === 'danger'
                    ? 'text-danger hover:bg-red-50'
                    : 'text-primary hover:bg-neutral-50'
                )}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
};

export default RowActionsMenu;
