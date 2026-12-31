import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { SelectOption } from './select.types';

export interface UseSelectDropdownOptions {
  disabled?: boolean;
  effectiveOptions: SelectOption[];
  selectedValue: string | number | readonly string[] | undefined;
  isControlled: boolean;
  setInternalValue: (value: string | number) => void;
  onOpenChange?: (isOpen: boolean) => void;
  onBlur?: React.FocusEventHandler<HTMLSelectElement>;
}

export function useSelectDropdown({
  disabled,
  effectiveOptions,
  selectedValue,
  isControlled,
  setInternalValue,
  onOpenChange,
  onBlur,
}: UseSelectDropdownOptions) {
  // Dropdown open/close, coordinates & keyboard navigation state
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 0, left: 0, width: 0, maxHeight: 240 });
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxNodeRef = useRef<HTMLDivElement | null>(null);
  const nativeSelectRef = useRef<HTMLSelectElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxCleanupRef = useRef<(() => void) | null>(null);

  // Measure and calculate exact floating coordinates relative to viewport
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const maxAllowedH = 240;

    // Flip upwards if space below is tight (< 200px) and space above is greater
    const shouldFlipUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const availableH = shouldFlipUp ? spaceAbove - 16 : spaceBelow - 16;
    const calculatedMaxHeight = Math.min(Math.max(availableH, 120), maxAllowedH);

    const top = shouldFlipUp
      ? rect.top - calculatedMaxHeight - 6
      : rect.bottom + 6;

    setDropdownCoords({
      top: Math.round(top),
      left: Math.round(rect.left),
      width: Math.round(rect.width),
      maxHeight: Math.round(calculatedMaxHeight),
    });
  }, []);

  // Mirrors the open state synchronously for callbacks that must not wait for a re-render.
  const isOpenRef = useRef(false);

  const setOpenState = useCallback((next: boolean) => {
    if (isOpenRef.current === next) return;
    isOpenRef.current = next;
    setIsOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange]);

  const toggleDropdown = useCallback(() => {
    if (disabled) return;
    const next = !isOpenRef.current;
    if (next) {
      updatePosition();
      const curIdx = effectiveOptions.findIndex(opt => String(opt.value) === String(selectedValue));
      const initIdx = curIdx >= 0 ? curIdx : 0;
      setHighlightedIndex(initIdx);
      requestAnimationFrame(() => {
        optionRefs.current[initIdx]?.scrollIntoView({ block: 'nearest' });
      });
    }
    setOpenState(next);
  }, [disabled, effectiveOptions, selectedValue, setOpenState, updatePosition]);

  // Callback ref on the listbox container for strictly local wheel & touch isolation (Zero useEffect)
  const listboxRefCallback = useCallback((node: HTMLDivElement | null) => {
    if (listboxCleanupRef.current) {
      listboxCleanupRef.current();
      listboxCleanupRef.current = null;
    }

    listboxNodeRef.current = node;

    if (!node) return;

    // Desktop/Trackpad wheel event isolation: stops propagation to modal/page and locks boundaries
    const handleWheel = (e: WheelEvent) => {
      e.stopPropagation();
      const { scrollTop, scrollHeight, clientHeight } = node;
      const isScrollable = scrollHeight > clientHeight;

      if (!isScrollable) {
        e.preventDefault();
        return;
      }

      const isAtTop = scrollTop <= 0 && e.deltaY < 0;
      const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1 && e.deltaY > 0;

      if (isAtTop || isAtBottom) {
        e.preventDefault();
      }
    };

    // Dedicated mobile touch isolation (tracks touch delta to prevent background modal dragging)
    let startY = 0;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        startY = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const currentY = e.touches[0].clientY;
      const deltaY = startY - currentY;
      const { scrollTop, scrollHeight, clientHeight } = node;
      const isScrollable = scrollHeight > clientHeight;

      if (!isScrollable) {
        e.preventDefault();
        return;
      }

      const isAtTop = scrollTop <= 0 && deltaY < 0;
      const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1 && deltaY > 0;

      if (isAtTop || isAtBottom) {
        e.preventDefault();
      }

      e.stopPropagation();
    };

    node.addEventListener('wheel', handleWheel, { passive: false });
    node.addEventListener('touchstart', handleTouchStart, { passive: true });
    node.addEventListener('touchmove', handleTouchMove, { passive: false });

    listboxCleanupRef.current = () => {
      node.removeEventListener('wheel', handleWheel);
      node.removeEventListener('touchstart', handleTouchStart);
      node.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Click outside to close & scroll/resize reposition handlers
  useEffect(() => {
    if (!isOpen) return;

    // 1. Outside click / pointerdown
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const clickedTrigger = containerRef.current?.contains(target);
      const clickedListbox = listboxNodeRef.current?.contains(target);

      if (!clickedTrigger && !clickedListbox) {
        setOpenState(false);
        if (onBlur && nativeSelectRef.current) {
          const blurEvent = new FocusEvent('blur', { bubbles: false });
          nativeSelectRef.current.dispatchEvent(blurEvent);
        }
      }
    };

    // 2. Ancestor scroll or window resize re-anchoring
    const handleScrollOrResize = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      // If trigger has scrolled out of view, close dropdown
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpenState(false);
        return;
      }
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true); // capture = true catches modal scroll

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, onBlur, setOpenState, updatePosition]);

  // Handle option selection
  const handleSelect = (optValue: string | number) => {
    if (disabled) return;

    if (!isControlled) {
      setInternalValue(optValue);
    }
    setOpenState(false);

    const native = nativeSelectRef.current;
    if (native) {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        'value'
      )?.set;
      if (setter) {
        setter.call(native, String(optValue));
      } else {
        native.value = String(optValue);
      }
      const changeEvent = new Event('change', { bubbles: true });
      native.dispatchEvent(changeEvent);
    }

    triggerRef.current?.focus();
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleDropdown();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpenState(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => {
        let next = prev + 1;
        while (next < effectiveOptions.length && effectiveOptions[next].disabled) {
          next++;
        }
        const target = next < effectiveOptions.length ? next : prev;
        optionRefs.current[target]?.scrollIntoView({ block: 'nearest' });
        return target;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => {
        let next = prev - 1;
        while (next >= 0 && effectiveOptions[next].disabled) {
          next--;
        }
        const target = next >= 0 ? next : prev;
        optionRefs.current[target]?.scrollIntoView({ block: 'nearest' });
        return target;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < effectiveOptions.length) {
        const opt = effectiveOptions[highlightedIndex];
        if (!opt.disabled) {
          handleSelect(opt.value);
        }
      }
    } else if (e.key === 'Tab') {
      setOpenState(false);
    }
  };

  return {
    isOpen,
    dropdownCoords,
    highlightedIndex,
    setHighlightedIndex,
    containerRef,
    triggerRef,
    nativeSelectRef,
    optionRefs,
    updatePosition,
    setOpenState,
    toggleDropdown,
    listboxRefCallback,
    handleSelect,
    handleKeyDown,
  };
}

export type SelectDropdownState = ReturnType<typeof useSelectDropdown>;
