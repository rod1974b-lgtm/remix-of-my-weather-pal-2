// verification/group-c/fixtures/focus-trap-legacy.tsx
//
// NEGATIVE CONTROL — the pre-fix FocusTrap, frozen.
//
// This is src/components/FocusTrap.tsx as it stood on 2026-12-11, before the C4
// guard: the activation effect re-focused `initialFocusRef` on every run,
// unconditionally. It is kept here so group-c-main.check.mjs can prove its own
// assertions actually detect the defect. An assertion that passes against both the
// fixed and the broken implementation is decoration.
//
// Do not import this from src/. It is harness-only, and it is deliberately a copy
// rather than a git ref so the control survives refactors of the real component.

import React, { useEffect, useRef, useCallback } from "react";

interface FocusTrapProps {
  children: React.ReactNode;
  active?: boolean;
  onDeactivate?: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  closeOnOutsideClick?: boolean;
}

export function FocusTrapLegacy({
  children,
  active = true,
  onDeactivate,
  initialFocusRef,
  closeOnOutsideClick = false,
}: FocusTrapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && onDeactivate) {
        e.preventDefault();
        onDeactivate();
      }
    },
    [onDeactivate],
  );

  useEffect(() => {
    if (!active) return;

    // THE DEFECT: no guard. This effect depends on onDeactivate, and the app passes
    // `onClose={() => setGalleryOpen(false)}` — a fresh arrow each render — so any
    // host re-render re-runs it and yanks focus back to the close button.
    const focusTarget = initialFocusRef?.current || containerRef.current;
    if (focusTarget) {
      setTimeout(() => {
        focusTarget.focus({ preventScroll: true });
      }, 0);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [active, initialFocusRef, onDeactivate, handleKeyDown]);

  return (
    <div ref={containerRef} tabIndex={-1} role="dialog" aria-modal="true">
      {children}
    </div>
  );
}
