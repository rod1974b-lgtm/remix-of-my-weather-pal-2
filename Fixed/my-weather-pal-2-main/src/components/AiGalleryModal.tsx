// src/components/AiGalleryModal.tsx
//
// ITEM 5 (2026-12-21) — a thin overlay of the ONE gallery, not a second gallery.
//
// WHAT THIS FILE IS NOW
// It draws the frame — dimmed backdrop, card, title, city line, close button, focus
// trap — and hands everything inside to <GallerySurface>, which is the same body
// src/routes/gallery.tsx renders. Before this round the modal owned its own tab
// strip wiring, its own three tab bodies, its own toast state, its own payment
// state, and its own composition of the five gallery hooks, while routes/gallery.tsx
// owned a *different* curated grid, a *different* slot-limit function and no AI
// Studio at all. Same feature, two implementations, and only one of them complete.
//
// WHY THE MODAL STILL EXISTS
// It is the in-place surface. The wallpaper strip's "AI Gallery →" and the
// "Art Gallery" quick-action button sit in the middle of a long scrolling forecast
// page; a navigation there would throw away the user's scroll position and put them
// on a different document (with a different sky background, header and mascot) for
// what is usually a 10-second look. So both entry points stay in-place, and the
// AppMenu / footer links go to the canonical /gallery page. Both render the same
// three tabs, the same theme and the same features, because they render the same
// component. "AI Gallery" therefore means one thing from every entry point even
// though there are two frames.
//
// THE ONE REMAINING DIFFERENCE, ON PURPOSE
// The modal has no back link (Escape / ✕ returns to the forecast) and the page has
// no ✕. That is the difference between a dialog and a page, not a fork.
//
// WHAT WAS FIXED BY COLLAPSING THE DUPLICATE
//   · The modal passed the LIVE weather code to GalleryCityTab; the page passed a
//     hardcoded 0 / "clear". Opening the same city from the two entry points
//     produced different artwork.
//   · The modal passed lat/lon (enabling the Landmarks tab's "Real Photos"); the
//     page passed neither, so half the tab was unreachable from the route.
//   · The modal's header said gallery_title ("Watercolor Art Gallery — My Weather
//     Pal"); the page's said art_gallery_title ("Art Gallery"); the footer link
//     said nav_gallery and its fallback "Watercolor Gallery"; the card chip said
//     explore_art ("AI Gallery"). Four names for one thing. The frames now all say
//     gallery_title, and the card chip says "Art Gallery" (art_gallery), which is
//     the name the AppMenu link and the quick-action button already used.
//   · Two slot models: useGallerySlots (UserSlotLimits) and the page's SlotLimitInfo.
//     Only the hook's model remains.
//
// DEAD CODE REMOVED FROM THE OLD MODAL
// It kept `isPaymentOpen` / `setIsPaymentOpen` in its own hook AND accepted an
// `onOpenPaymentModal` prop, so two payment paths existed for the same two buttons.
// GallerySlotsTab is wired to whichever opener the host provides (WeatherView hands
// down its page-level one); the fallback inside GallerySurface covers hosts that do
// not. The modal no longer carries an unused state pair.

import React from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { GallerySurface } from "./GallerySurface";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { useAiGalleryModal } from "@/hooks/useAiGalleryModal";

// Re-exported so the frozen group-d negative-control fixtures keep compiling
// (they import this module's UserSlotLimits). The definition now lives in
// components/gallery-hooks/galleryTypes.ts — one owner, several re-exports.
export type { UserSlotLimits } from "./gallery-hooks";

export interface AiGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlace?:
    | {
        name?: string;
        country?: string;
        lat?: number;
        lon?: number;
      }
    | undefined;
  city?: string | undefined;
  cityName?: string | undefined;
  currentCity?: string | undefined;
  country?: string | undefined;
  countryName?: string | undefined;
  weatherCode?: number | undefined;
  currentWeatherCode?: number | undefined;
  weatherDesc?: string | undefined;
  currentWeather?:
    | {
        temp?: number | undefined;
        weatherCode?: number;
        description?: string;
        windSpeed?: number;
        humidity?: number | null;
      }
    | undefined;
  /**
   * Host override for the Slots-tab upsell. WeatherView passes
   * `() => setIsPaymentOpen(true)` so its existing page-level PaymentModal handles
   * the click; without it GallerySurface renders its own.
   */
  onOpenPaymentModal?: () => void;
}

export function AiGalleryModal({
  isOpen,
  onClose,
  currentPlace,
  city,
  cityName,
  currentCity,
  country,
  countryName,
  weatherCode,
  currentWeatherCode,
  weatherDesc,
  currentWeather,
  onOpenPaymentModal,
}: AiGalleryModalProps) {
  const {
    activeCity,
    activeCountry,
    activeCode,
    activeDesc,
    activeLat,
    activeLon,
    activeTab,
    setActiveTab,
    closeButtonRef,
  } = useAiGalleryModal({
    isOpen,
    onClose,
    currentPlace,
    city,
    cityName,
    currentCity,
    country,
    countryName,
    weatherCode,
    currentWeatherCode,
    weatherDesc,
    currentWeather,
    ...(onOpenPaymentModal ? { onOpenPaymentModal } : {}),
  });

  const { t, i18n } = useTranslation();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 lg:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-modal-title"
    >
      <FocusTrap
        active={true}
        onDeactivate={onClose}
        initialFocusRef={closeButtonRef}
        activationMessage={t(
          "gallery_modal_opened",
          "Art gallery opened. Browse city landmarks, wallpaper slots, or create custom AI art.",
        )}
        closeOnOutsideClick
      >
        <div className="relative w-full max-w-sm sm:max-w-md md:max-w-lg lg:max-w-xl xl:max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[95vh] lg:max-h-[90vh] overflow-hidden text-white">
          {/* Header — identical copy to the page header, so the frame reads as the
              same feature whichever way you entered it. */}
          <div className="p-3 sm:p-4 lg:p-5 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xl sm:text-2xl shrink-0" aria-hidden="true">
                🎨
              </span>
              <div className="min-w-0">
                <h2
                  id="gallery-modal-title"
                  className="font-extrabold text-sm sm:text-base lg:text-lg truncate"
                >
                  {t("gallery_title", "Watercolor Art Gallery — My Weather Pal")}
                </h2>
                <p className="text-xs text-white/60 truncate">
                  {getLocalizedCity(activeCity, i18n.language)},{" "}
                  {getLocalizedCountry(activeCountry, i18n.language)}
                </p>
              </div>
            </div>
            <button
              type="button"
              ref={closeButtonRef}
              onClick={onClose}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-zinc-900"
              aria-label={t("close", "Close")}
            >
              <span aria-hidden="true">✕</span>
              <span className="sr-only">{t("close", "Close")}</span>
            </button>
          </div>

          {/* Everything the page renders, from the same component. */}
          <GallerySurface
            activeCity={activeCity}
            activeCountry={activeCountry}
            activeLat={activeLat}
            activeLon={activeLon}
            weather={{ code: activeCode, description: activeDesc }}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            variant="modal"
            {...(onOpenPaymentModal ? { onOpenPaymentModal } : {})}
          />
        </div>
      </FocusTrap>
    </div>
  );
}

export default AiGalleryModal;
