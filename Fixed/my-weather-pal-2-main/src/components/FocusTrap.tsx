// src/components/FocusTrap.tsx
// Reusable focus trap for accessible modals and dialogs
import React, { useEffect, useRef, useCallback } from "react";

interface FocusTrapProps {
  children: React.ReactNode;
  active?: boolean;
  onDeactivate?: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  // Accessibility enhancements
  /** Custom message for screen readers when trap activates */
  activationMessage?: string;
  /** Allow clicking outside to close */
  closeOnOutsideClick?: boolean;
}

export function FocusTrap({
  children,
  active = true,
  onDeactivate,
  initialFocusRef,
  returnFocusRef,
  activationMessage,
  closeOnOutsideClick = false,
}: FocusTrapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const liveRegionRef = useRef<HTMLDivElement>(null);

  const announce = useCallback((message: string) => {
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = message;
    }
  }, []);

  const getFocusableElements = useCallback((): HTMLElement[] => {
    const container = containerRef.current;
    if (!container) return [];

    return Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]',
      ),
    ).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && el.offsetParent !== null;
    });
  }, []);

  useEffect(() => {
    if (!active) return;

    // Store the element that had focus before the trap activated
    previousActiveElement.current = document.activeElement as HTMLElement;

    // Captured at activation: the refs may point at nodes that no longer exist
    // by the time this effect's cleanup runs, so the cleanup must not read them.
    const restoreTarget = returnFocusRef?.current ?? previousActiveElement.current;

    // Announce activation for screen readers
    if (activationMessage) {
      announce(activationMessage);
    }

    // Focus the initial element or the first focusable element
    const focusTarget = initialFocusRef?.current || containerRef.current;
    if (focusTarget) {
      // Small delay to ensure DOM is ready
      setTimeout(() => {
        focusTarget.focus({ preventScroll: true });
      }, 0);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onDeactivate) {
        e.preventDefault();
        onDeactivate();
        return;
      }

      if (e.key !== "Tab") return;

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (!firstElement || !lastElement) return;

      if (e.shiftKey) {
        // Shift + Tab: going backwards
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus({ preventScroll: true });
        }
      } else {
        // Tab: going forwards
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus({ preventScroll: true });
        }
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        closeOnOutsideClick &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onDeactivate?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    if (closeOnOutsideClick) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (closeOnOutsideClick) {
        document.removeEventListener("mousedown", handleClickOutside);
      }
      // Restore focus to the element that had it before
      if (restoreTarget) {
        restoreTarget.focus({ preventScroll: true });
      }
    };
  }, [
    active,
    initialFocusRef,
    onDeactivate,
    returnFocusRef,
    activationMessage,
    closeOnOutsideClick,
    getFocusableElements,
    announce,
  ]);

  return (
    <>
      <div ref={containerRef} tabIndex={-1} role="dialog" aria-modal="true">
        {children}
      </div>
      {/* Live region for screen reader announcements */}
      <div
        ref={liveRegionRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      />
    </>
  );
}

export default FocusTrap;
