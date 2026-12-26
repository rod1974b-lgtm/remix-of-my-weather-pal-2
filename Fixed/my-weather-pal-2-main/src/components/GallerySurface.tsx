// src/components/GallerySurface.tsx
//
// ITEM 5 (2026-12-21) — the ONE gallery body.
//
// Before this file, "AI Gallery" meant two code paths:
//   · src/components/AiGalleryModal.tsx — dark modal, tabs city / slots / studio
//   · src/routes/gallery.tsx            — light page, tabs curated / my_slots,
//     with its OWN copy of the curated grid, its own slot-limit maths, its own
//     apply/download handlers, and no AI Studio at all.
// Both were reachable, neither had everything, and the wallpaper card's
// "AI Gallery →" opened the modal while the menu's "Art Gallery" opened the page.
//
// This is the single implementation of the gallery's three tabs and their
// behaviour. The two hosts that wrap it are thin:
//   · routes/gallery.tsx  → the canonical page (this is what "Art Gallery" means
//     everywhere now: QuickActions, the wallpaper strip, AppMenu, the footer link)
//   · AiGalleryModal.tsx  → a thin overlay of the same body, for in-page use
//     (kept because the wallpaper card and the quick-action button are mid-scroll
//     affordances; see the note in AiGalleryModal.tsx on why it is not deleted)
//
// WHAT MOVED HERE FROM THE OLD ROUTE PAGE
// The route page's `curatedList` memo called
// `getAllAvailableArtworks(city, 0, "clear", country)` — a hardcoded weather code
// of 0 and description "clear". So a user standing in a Bangkok downpour opened
// the gallery and got clear-sky art, while the modal (which was mounted by
// WeatherView and so knew the live condition) correctly asked for the rain set.
// That fork is why the two surfaces showed different pictures of the same city.
// Now both hosts pass the real code through GallerySurface → GalleryCityTab.
//
// The route page's separate `SlotLimitInfo` maths is also gone: the gallery has
// ONE slot model (gallery-hooks/useGallerySlots.ts → UserSlotLimits), which is
// what GalleryTabs and GallerySlotsTab already consume and what slotLayout.test.ts
// and monetization.test.ts assert. Two files computing "how many slots do I have"
// from different inputs is how the old page printed "My Slots (0/999)".

import React, { useCallback, useState, lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";

import { GalleryTabs } from "./GalleryTabs";
import { GalleryCityTab } from "./GalleryCityTab";
import { GallerySlotsTab } from "./GallerySlotsTab";
import { GalleryStudioTab } from "./GalleryStudioTab";
import { GalleryToast } from "./GalleryToast";
import ModalLoadingFallback from "./ModalLoadingFallback";
// 2026-12-26: lazy-load the payment modal out of the initial bundle.
const PaymentModalLazy = lazy(() => import("./PaymentModal"));

import {
  useGallerySlots,
  useGalleryActions,
  useGalleryAdBonus,
  useGalleryAI,
  useGalleryPhotoUpload,
} from "./gallery-hooks";
import type { GalleryTab } from "@/lib/gallerySession";

export interface GalleryWeatherInput {
  /** WMO weather code; selects which watercolor set the Landmarks tab shows. */
  code: number;
  description: string;
}

export interface GallerySurfaceProps {
  activeCity: string;
  activeCountry: string;
  /** Present only when the city has coordinates; enables the Commons geosearch
   *  used by the Landmarks tab's "Real Photos" view. `number | undefined` rather
   *  than optional because the project sets exactOptionalPropertyTypes. */
  activeLat?: number | undefined;
  activeLon?: number | undefined;
  weather: GalleryWeatherInput;
  activeTab: GalleryTab;
  onTabChange: (tab: GalleryTab) => void;
  /**
   * "page"  → a fixed toast at the bottom of the viewport (a document body needs
   *           it; an absolutely-positioned toast inside a scrolling page would land
   *           in the middle of the content and scroll away).
   * "modal" → GalleryToast, absolutely positioned inside the modal card.
   */
  variant: "page" | "modal";
  /**
   * Tier the Slots tab's upsell buttons open. Kept at Medium because that is what
   * GallerySlotsTab has always opened, via both hosts. The /gallery page header's
   * "Upgrade Slots" button opens Party Pack, as it always did — see routes/gallery.tsx.
   * Which package a slot upsell should offer is a product decision, not something a
   * UI consolidation should decide by accident.
   */
  slotsUpsellTierId?: string;
  /**
   * Host override for the Slots-tab upsell. WeatherView passes its own
   * setIsPaymentOpen(true) so the existing page-level PaymentModal keeps handling
   * it; the /gallery page passes nothing and GallerySurface renders its own.
   */
  onOpenPaymentModal?: () => void;
}

export function GallerySurface({
  activeCity,
  activeCountry,
  activeLat,
  activeLon,
  weather,
  activeTab,
  onTabChange,
  variant,
  slotsUpsellTierId = "medium_root_beer_tier",
  onOpenPaymentModal,
}: GallerySurfaceProps) {
  // Only i18n.language is needed here (GalleryCityTab translates the city itself);
  // the tab components call t() themselves.
  const { i18n } = useTranslation();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [targetSlotIndex, setTargetSlotIndex] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // `true`, not `activeTab === "slots"`. Both hosts mount this component only while
  // the gallery is actually open (WeatherView renders <AiGalleryModal> behind
  // galleryOpen, AiGalleryModal returns null before this when closed, and the route
  // page mounts it while the page is up) — which is exactly the condition the hook's
  // `isOpen` gate was written for. Gating on the tab instead would defer the saved-
  // artwork read until the Slots tab was already on screen, so the first frame of
  // that tab would show "Slot #1 Empty" for somebody who has saved art. The modal
  // has always loaded it when opened.
  const gallerySlots = useGallerySlots(true);
  const galleryActions = useGalleryActions({
    activeCity,
    activeCountry,
    savedArtworks: gallerySlots.savedArtworks,
    setSavedArtworks: gallerySlots.setSavedArtworks,
    showToast,
  });
  const galleryAdBonus = useGalleryAdBonus({
    showToast,
    getUserSlotLimits: gallerySlots.getUserSlotLimits,
    setSlotLimits: gallerySlots.setSlotLimits,
  });
  const galleryAI = useGalleryAI({
    activeCity,
    activeDesc: weather.description,
    targetSlotIndex,
    showToast,
    handleSaveToSlot: galleryActions.handleSaveToSlot,
    applySelectedWallpaper: galleryActions.applySelectedWallpaper,
  });
  const galleryPhotoUpload = useGalleryPhotoUpload({
    targetSlotIndex,
    handleSaveToSlot: galleryActions.handleSaveToSlot,
    applySelectedWallpaper: galleryActions.applySelectedWallpaper,
  });

  return (
    <>
      {/* Tab strip — the ONE set of tabs. ids are gallery-tab-{city,slots,studio}
          and are asserted by Fixed/verification/group-c/group-c-main.check.mjs.

          On the page the strip sticks to the TOP of the viewport and the page header
          scrolls away above it. Sticky-at-zero is deliberate: pinning it under a
          sticky header means offsetting by that header's height, which depends on
          whether the city line wraps — a magic number that drifts, and a strip that
          overlaps the title the moment it does.
          Inside the modal the card is height-capped and its own body scrolls, so the
          strip must NOT be sticky there (a sticky child of a scrolling card floats
          mid-card). */}
      {variant === "page" ? (
        <div className="sticky top-0 z-20 bg-zinc-950/90 backdrop-blur-md">
          <div className="mx-auto max-w-5xl">
            <GalleryTabs
              activeTab={activeTab}
              onTabChange={onTabChange}
              slotLimits={gallerySlots.slotLimits}
            />
          </div>
        </div>
      ) : (
        <GalleryTabs
          activeTab={activeTab}
          onTabChange={onTabChange}
          slotLimits={gallerySlots.slotLimits}
        />
      )}

      <div
        className={
          variant === "page"
            ? "flex-1 mx-auto w-full max-w-5xl p-4 sm:p-6 space-y-4"
            : "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
        }
      >
        {/* TAB 1: Landmarks (watercolor + real Commons photos, one tab, sub-tabs) */}
        <div
          role="tabpanel"
          id="gallery-panel-city"
          aria-labelledby="gallery-tab-city"
          hidden={activeTab !== "city"}
        >
          {activeTab === "city" && (
            <GalleryCityTab
              activeCity={activeCity}
              activeCountry={activeCountry}
              activeCode={weather.code}
              onApplyWallpaper={galleryActions.applySelectedWallpaper}
              onDownload={galleryActions.handleDownload}
              i18nLanguage={i18n.language}
              activeLat={activeLat}
              activeLon={activeLon}
            />
          )}
        </div>

        {/* TAB 2: Wallpaper Slots */}
        <div
          role="tabpanel"
          id="gallery-panel-slots"
          aria-labelledby="gallery-tab-slots"
          hidden={activeTab !== "slots"}
        >
          {activeTab === "slots" && (
            <GallerySlotsTab
              slotLimits={gallerySlots.slotLimits}
              savedArtworks={gallerySlots.savedArtworks}
              targetSlotIndex={targetSlotIndex}
              setTargetSlotIndex={setTargetSlotIndex}
              onApplyWallpaper={galleryActions.applySelectedWallpaper}
              onSaveToSlot={galleryActions.handleSaveToSlot}
              onWatchAdForSlot={galleryAdBonus.handleWatchAdForSlot}
              onUploadPhoto={galleryPhotoUpload.handleUploadPhoto}
              fileInputRef={galleryPhotoUpload.fileInputRef}
              isWatchingAd={galleryAdBonus.isWatchingAd}
              watchingSlot={galleryAdBonus.watchingSlot}
              // The modal host (WeatherView) owns a page-level PaymentModal and hands
              // its opener down; every other host lets GallerySurface render its own.
              onOpenPaymentModal={onOpenPaymentModal ?? (() => setIsPaymentOpen(true))}
            />
          )}
        </div>

        {/* TAB 3: AI Painter Studio — previously reachable ONLY from the modal.
            Reachable from the page now, which is the whole point of item 5. */}
        <div
          role="tabpanel"
          id="gallery-panel-studio"
          aria-labelledby="gallery-tab-studio"
          hidden={activeTab !== "studio"}
        >
          {activeTab === "studio" && (
            <GalleryStudioTab
              customPrompt={galleryAI.customPrompt}
              setCustomPrompt={galleryAI.setCustomPrompt}
              styleWash={galleryAI.styleWash}
              setStyleWash={galleryAI.setStyleWash}
              atmosphere={galleryAI.atmosphere}
              setAtmosphere={galleryAI.setAtmosphere}
              isGenerating={galleryAI.isGenerating}
              onGenerate={galleryAI.handleGenerateAiScene}
            />
          )}
        </div>
      </div>

      {/* Toast: one state, host-appropriate placement. */}
      {variant === "modal" ? (
        <GalleryToast message={toastMessage} />
      ) : (
        toastMessage && (
          <div
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-zinc-950 border border-white/25 text-white font-semibold text-xs shadow-xl animate-in fade-in slide-in-from-bottom-2"
            role="status"
            aria-live="polite"
          >
            {toastMessage}
          </div>
        )
      )}

      {/* Rendered only when the host did not supply its own opener. The tier is the
          one GallerySlotsTab has always opened from both hosts; slotsUpsellTierId has
          a default rather than a required value so no host can leave the two frames
          offering different packages by omission. */}
      {isPaymentOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <PaymentModalLazy tierId={slotsUpsellTierId} onClose={() => setIsPaymentOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

export default GallerySurface;
