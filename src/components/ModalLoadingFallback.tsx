// src/components/ModalLoadingFallback.tsx
// Shown while a lazy-loaded modal's chunk is loading (2026-12-26). A neutral
// backdrop + spinner so opening a modal on a slow connection never flashes an
// empty screen. This component is trivially small and stays in the main
// bundle; the modals themselves are now separate chunks loaded on first open.
import React from "react";

export default function ModalLoadingFallback() {
  return (
    <div role="status" className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <span className="sr-only">Loading…</span>
      <div
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white shadow"
      />
    </div>
  );
}
