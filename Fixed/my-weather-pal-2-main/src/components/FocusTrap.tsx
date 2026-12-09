// src/components/FocusTrap.tsx
// Reusable focus trap for accessible modals and dialogs
import React, { useEffect, useRef } from "react";

interface FocusTrapProps {
  children: React.ReactNode;
  active?: boolean;
  onDeactivate?: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

export function FocusTrap({
  children,
  active = true,
  onDeactivate,
  initialFocusRef,
  returnFocusRef,
}: FocusTrapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!active) return;

    // Store the element that had focus before the trap activated
    previousActiveElement.current = document.activeElement as HTMLElement;

    // Read the caller-supplied return-focus target ONCE, at activation. Reading
    // `returnFocusRef.current` inside the cleanup is what react-hooks/exhaustive-deps
    // flags: a ref pointing at a React-rendered node may have moved (or been
    // nulled) by the time cleanup runs, and the trap would then restore focus to
    // the wrong element or to nothing. Capturing here means the trap returns
    // focus to wherever it was when the trap opened, which is the intent.
    const capturedReturnTarget = returnFocusRef?.current ?? null;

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
        onDeactivate();
        return;
      }

      if (e.key !== "Tab") return;

      const container = containerRef.current;
      if (!container) return;

      const focusableElements = container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]',
      );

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

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      // Restore focus to the element captured at activation (see above), falling
      // back to whatever had focus before the trap opened.
      if (capturedReturnTarget) {
        capturedReturnTarget.focus({ preventScroll: true });
      } else if (previousActiveElement.current) {
        previousActiveElement.current.focus({ preventScroll: true });
      }
    };
  }, [active, initialFocusRef, onDeactivate, returnFocusRef]);

  return (
    <div ref={containerRef} tabIndex={-1}>
      {children}
    </div>
  );
}

export default FocusTrap;
