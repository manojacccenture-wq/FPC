import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import type { MultiSelectOption } from './multiSelect.types';

export interface UseMultiSelectDropdownOptions {
  disabled: boolean;
  maxSelected?: number;
  options: MultiSelectOption[];
  selectedValues: string[];
  isControlled: boolean;
  setInternalValue: (values: string[]) => void;
  onChange?: (selectedValues: string[]) => void;
  onBlur?: () => void;
}

export function useMultiSelectDropdown({
  disabled,
  maxSelected,
  options,
  selectedValues,
  isControlled,
  setInternalValue,
  onChange,
  onBlur,
}: UseMultiSelectDropdownOptions) {
  // Dropdown open/close, coordinates & search filter state
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 0, left: 0, width: 0, maxHeight: 260 });
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const listboxNodeRef = useRef<HTMLDivElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxCleanupRef = useRef<(() => void) | null>(null);

  // Filtered options based on search query (matches label, value, and optional searchKeywords)
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options;
    const cleanSearch = searchTerm.trim().toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(cleanSearch) ||
        opt.value.toLowerCase().includes(cleanSearch) ||
        Boolean(opt.searchKeywords?.some((kw) => kw.toLowerCase().includes(cleanSearch)))
    );
  }, [options, searchTerm]);

  // Viewport-relative floating coordinates calculation
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const maxAllowedH = 260;

    // Flip upwards if space below is tight (< 200px) and space above is greater
    const shouldFlipUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const availableH = shouldFlipUp ? spaceAbove - 16 : spaceBelow - 16;
    const calculatedMaxHeight = Math.min(Math.max(availableH, 140), maxAllowedH);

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

  const toggleDropdown = useCallback(() => {
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        updatePosition();
        setSearchTerm('');
        setHighlightedIndex(0);
      }
      return next;
    });
  }, [disabled, updatePosition]);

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
      const scrollTarget =
        (node.querySelector('[data-multiselect-options="true"]') as HTMLElement | null) ?? node;
      const { scrollTop, scrollHeight, clientHeight } = scrollTarget;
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

    // Mobile touch isolation (tracks touch delta to prevent background modal dragging)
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
      const scrollTarget =
        (node.querySelector('[data-multiselect-options="true"]') as HTMLElement | null) ?? node;
      const { scrollTop, scrollHeight, clientHeight } = scrollTarget;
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

  // Outside click & ancestor scroll handlers
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const clickedTrigger = containerRef.current?.contains(target);
      const clickedListbox = listboxNodeRef.current?.contains(target);

      if (!clickedTrigger && !clickedListbox) {
        setIsOpen(false);
        if (onBlur && hiddenInputRef.current) {
          const blurEvent = new FocusEvent('blur', { bubbles: false });
          hiddenInputRef.current.dispatchEvent(blurEvent);
        }
      }
    };

    const handleScrollOrResize = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setIsOpen(false);
        return;
      }
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, onBlur, updatePosition]);

  // Emit value change to parent and dispatch native event
  const emitChange = useCallback(
    (nextValues: string[]) => {
      if (!isControlled) {
        setInternalValue(nextValues);
      }

      if (onChange) {
        onChange(nextValues);
      }

      const input = hiddenInputRef.current;
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value'
        )?.set;
        if (setter) {
          setter.call(input, JSON.stringify(nextValues));
        } else {
          input.value = JSON.stringify(nextValues);
        }
        const changeEvent = new Event('change', { bubbles: true });
        input.dispatchEvent(changeEvent);
      }
    },
    [isControlled, onChange, setInternalValue]
  );

  // Toggle single option
  const handleToggleOption = (val: string) => {
    if (disabled) return;

    const alreadySelected = selectedValues.includes(val);
    let next: string[];

    if (alreadySelected) {
      next = selectedValues.filter((v) => v !== val);
    } else {
      if (maxSelected && selectedValues.length >= maxSelected) return;
      next = [...selectedValues, val];
    }

    emitChange(next);
  };

  // Remove specific selected option chip
  const handleRemoveChip = (e: React.MouseEvent, val: string) => {
    e.stopPropagation();
    if (disabled) return;
    const next = selectedValues.filter((v) => v !== val);
    emitChange(next);
  };

  // Clear all selections
  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    emitChange([]);
  };

  // Select all filtered options
  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    const allValues = Array.from(
      new Set([...selectedValues, ...filteredOptions.map((o) => o.value)])
    );
    emitChange(allValues);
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
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        let next = prev + 1;
        while (next < filteredOptions.length && filteredOptions[next].disabled) {
          next++;
        }
        const target = next < filteredOptions.length ? next : prev;
        optionRefs.current[target]?.scrollIntoView({ block: 'nearest' });
        return target;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        let next = prev - 1;
        while (next >= 0 && filteredOptions[next].disabled) {
          next--;
        }
        const target = next >= 0 ? next : prev;
        optionRefs.current[target]?.scrollIntoView({ block: 'nearest' });
        return target;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      // Toggle highlighted option
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        e.preventDefault();
        const opt = filteredOptions[highlightedIndex];
        if (!opt.disabled) {
          handleToggleOption(opt.value);
        }
      }
    } else if (e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  return {
    isOpen,
    setIsOpen,
    searchTerm,
    setSearchTerm,
    dropdownCoords,
    highlightedIndex,
    setHighlightedIndex,
    containerRef,
    triggerRef,
    hiddenInputRef,
    searchInputRef,
    optionRefs,
    filteredOptions,
    toggleDropdown,
    listboxRefCallback,
    handleToggleOption,
    handleRemoveChip,
    handleClearAll,
    handleSelectAll,
    handleKeyDown,
  };
}

export type MultiSelectDropdownState = ReturnType<typeof useMultiSelectDropdown>;
