// src/components/LazyModal.tsx
// Wrapper for lazy-loading modal components with Suspense
import React, { Suspense, ComponentType, lazy, LazyExoticComponent } from "react";

interface LazyModalProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  preload?: boolean;
}

export function LazyModal({
  children,
  fallback = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs">
      <div className="flex flex-col items-center gap-3 text-white">
        <div className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin" />
        <p className="text-sm text-white/70">Loading...</p>
      </div>
    </div>
  ),
  preload = false,
}: LazyModalProps) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}

// Higher-order function to create lazy-loaded modal components
export function createLazyModal<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  preload = false
): LazyExoticComponent<T> {
  const LazyComponent = lazy(importFn);

  // Optional: Preload the component when the app starts or on hover
  if (preload && typeof window !== "undefined") {
    // Preload after initial render to avoid blocking
    requestIdleCallback?.(() => {
      importFn();
    }, { timeout: 2000 });
  }

  return LazyComponent;
}

// Pre-configured lazy modal components
export const LazyAiGalleryModal = createLazyModal(
  () => import("./AiGalleryModal").then((m) => ({ default: m.AiGalleryModal })),
  true // Preload since it's a main feature
);

export const LazyPaymentModal = createLazyModal(
  () => import("./PaymentModal").then((m) => ({ default: m.PaymentModal })),
  false // Don't preload payment modal
);

export const LazyForecastDetailModal = createLazyModal(
  () => import("./ForecastDetailModal").then((m) => ({ default: m.ForecastDetailModal })),
  false
);

export const LazyRedeemPromoModal = createLazyModal(
  () => import("./RedeemPromoModal").then((m) => ({ default: m.RedeemPromoModal })),
  false
);

export const LazyThankYouModal = createLazyModal(
  () => import("./ThankYouModal").then((m) => ({ default: m.ThankYouModal })),
  false
);

// Helper hook for managing modal visibility with lazy loading
export function useLazyModal() {
  const [isOpen, setIsOpen] = React.useState(false);

  const open = React.useCallback(() => setIsOpen(true), []);
  const close = React.useCallback(() => setIsOpen(false), []);
  const toggle = React.useCallback(() => setIsOpen((prev) => !prev), []);

  return { isOpen, open, close, toggle };
}

// Wrapper component that handles lazy loading and visibility
interface LazyModalWrapperProps {
  LazyComponent: LazyExoticComponent<any>;
  isOpen: boolean;
  onClose: () => void;
  props?: Record<string, any>;
  loadingFallback?: React.ReactNode;
}

export function LazyModalWrapper({
  LazyComponent,
  isOpen,
  onClose,
  props = {},
  loadingFallback,
}: LazyModalWrapperProps) {
  if (!isOpen) return null;

  // Widened deliberately: the wrapper injects isOpen/onClose on top of
  // whatever props the caller supplies, so the concrete prop type is unknowable here.
  const Component = LazyComponent as ComponentType<Record<string, unknown>>;

  return (
    <LazyModal fallback={loadingFallback}>
      <Component {...props} isOpen={isOpen} onClose={onClose} />
    </LazyModal>
  );
}

export default LazyModal;