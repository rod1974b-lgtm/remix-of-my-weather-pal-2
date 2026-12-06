// src/components/LazyModal.example.tsx
// Example usage of lazy-loaded modals
import React, { useState } from "react";
import { LazyModalWrapper, LazyAiGalleryModal, LazyPaymentModal } from "./LazyModal";
import type { Place } from "@/lib/weather";

export function LazyModalExample() {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  // Example place data
  const currentPlace: Place = {
    name: "Bangkok",
    country: "Thailand",
    lat: 13.7563,
    lon: 100.5018,
  };

  return (
    <div>
      {/* Trigger buttons */}
      <button onClick={() => setGalleryOpen(true)} className="btn-primary">
        Open Gallery Modal (Lazy Loaded)
      </button>
      <button onClick={() => setPaymentOpen(true)} className="btn-primary">
        Open Payment Modal (Lazy Loaded)
      </button>

      {/* Lazy-loaded Gallery Modal */}
      <LazyModalWrapper
        LazyComponent={LazyAiGalleryModal}
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        props={{
          currentPlace,
          onOpenPaymentModal: () => {
            setGalleryOpen(false);
            setPaymentOpen(true);
          },
        }}
        loadingFallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs">
            <div className="flex flex-col items-center gap-3 text-white">
              <div className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin" />
              <p className="text-sm text-white/70">Loading Art Studio...</p>
            </div>
          </div>
        }
      />

      {/* Lazy-loaded Payment Modal */}
      <LazyModalWrapper
        LazyComponent={LazyPaymentModal}
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        props={{
          tierId: "medium_root_beer_tier",
        }}
        loadingFallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs">
            <div className="flex flex-col items-center gap-3 text-white">
              <div className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin" />
              <p className="text-sm text-white/70">Loading Payment Options...</p>
            </div>
          </div>
        }
      />
    </div>
  );
}

export default LazyModalExample;