import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/FocusTrap.tsx
// Reusable focus trap for accessible modals and dialogs
import { useEffect, useRef, useCallback } from "react";
export function FocusTrap({ children, active = true, onDeactivate, initialFocusRef, returnFocusRef, activationMessage, closeOnOutsideClick = false, }) {
    const containerRef = useRef(null);
    const previousActiveElement = useRef(null);
    const liveRegionRef = useRef(null);
    const announce = useCallback((message) => {
        if (liveRegionRef.current) {
            liveRegionRef.current.textContent = message;
        }
    }, []);
    const getFocusableElements = useCallback(() => {
        const container = containerRef.current;
        if (!container)
            return [];
        return Array.from(container.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]')).filter((el) => {
            const style = window.getComputedStyle(el);
            return style.display !== "none" && style.visibility !== "hidden" && el.offsetParent !== null;
        });
    }, []);
    useEffect(() => {
        if (!active)
            return;
        // Store the element that had focus before the trap activated
        previousActiveElement.current = document.activeElement;
        // Captured at activation: the refs may point at nodes that no longer exist
        // by the time this effect's cleanup runs, so the cleanup must not read them.
        const restoreTarget = returnFocusRef?.current ?? previousActiveElement.current;
        // Announce activation for screen readers
        if (activationMessage) {
            announce(activationMessage);
        }
        // Focus the initial element or the first focusable element.
        //
        // GUARDED ON PURPOSE. This effect depends on the props it was given, and the
        // app passes those props as inline closures — `onClose={() => setGalleryOpen(false)}`
        // in src/components/WeatherView.tsx, `onApplyBackground` in src/hooks/useAiGalleryModal.ts.
        // A new arrow function has a new identity every render, so any re-render of the
        // host re-runs this effect. Unconditional, it yanks focus back to the close
        // button 0ms later.
        //
        // Measured 2026-12-12 (Fixed/verification/group-c/focus-steal.exp.mjs): with the
        // AI Gallery modal open and the cursor in the "Scene Description" textarea, one
        // host re-render moved document.activeElement from TEXTAREA#scene-prompt to
        // BUTTON (the ✕). That is the reported "can't type in the prompt box" — every
        // keystroke that caused a parent re-render (the toast, the slot state) threw the
        // cursor out of the box. The dropdown had the same problem: focus lands on the
        // <select>, the OS option list opens, and a re-render steals it shut.
        //
        // So: only place focus when nothing inside the dialog already has it. First open
        // still focuses the close button (focus starts outside the dialog), Esc-to-close
        // and the outside-click handler are untouched, and focus is still restored to
        // the trigger on unmount.
        const alreadyInsideDialog = containerRef.current &&
            document.activeElement !== document.body &&
            containerRef.current.contains(document.activeElement);
        if (!alreadyInsideDialog) {
            const focusTarget = initialFocusRef?.current || containerRef.current;
            if (focusTarget) {
                // Small delay to ensure DOM is ready
                setTimeout(() => {
                    focusTarget.focus({ preventScroll: true });
                }, 0);
            }
        }
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && onDeactivate) {
                e.preventDefault();
                onDeactivate();
                return;
            }
            if (e.key !== "Tab")
                return;
            const focusableElements = getFocusableElements();
            if (focusableElements.length === 0)
                return;
            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];
            if (!firstElement || !lastElement)
                return;
            if (e.shiftKey) {
                // Shift + Tab: going backwards
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus({ preventScroll: true });
                }
            }
            else {
                // Tab: going forwards
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus({ preventScroll: true });
                }
            }
        };
        const handleClickOutside = (e) => {
            if (closeOnOutsideClick &&
                containerRef.current &&
                !containerRef.current.contains(e.target)) {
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
    return (_jsxs(_Fragment, { children: [_jsx("div", { ref: containerRef, tabIndex: -1, role: "dialog", "aria-modal": "true", children: children }), _jsx("div", { ref: liveRegionRef, role: "status", "aria-live": "polite", "aria-atomic": "true", className: "sr-only", style: {
                    position: "absolute",
                    width: "1px",
                    height: "1px",
                    padding: 0,
                    margin: "-1px",
                    overflow: "hidden",
                    clip: "rect(0, 0, 0, 0)",
                    whiteSpace: "nowrap",
                    border: 0,
                } })] }));
}
export default FocusTrap;
