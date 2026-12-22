// src/hooks/useAiGalleryModal.ts
//
// The modal host's state: which city/condition the gallery is showing, which tab is
// open, and where focus lands when the dialog opens.
//
// ITEM 5 (2026-12-21): the five gallery hooks (slots / actions / ad bonus / AI /
// photo upload) are no longer composed here. They live in the ONE gallery body,
// src/components/GallerySurface.tsx, which both this modal and routes/gallery.tsx
// render. Composing them here meant the modal and the page each built the gallery's
// behaviour separately, and the page's version was the incomplete one (no AI Studio,
// no ad-unlocked slots, hardcoded weather code, its own slot maths).
//
// WHAT REMAINS HERE
//   · activeCity / activeCountry / activeCode / activeDesc — resolved from the many
//     spellings callers use (currentPlace | cityName | currentCity | city), because
//     WeatherView hands a Place, older call sites handed loose strings.
//   · activeLat / activeLon — deliberately `number | undefined`, never defaulted to
//     0,0. 0,0 is the Gulf of Guinea and a Commons geosearch there returns
//     photographs of somewhere else. These are what enable the Landmarks tab's
//     "Real Photos" view, and an audit round found them declared-but-not-forwarded.
//   · activeTab + closeButtonRef — dialog state.
//   · onDeactivate → onClose — kept as the FocusTrap contract.

import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useProStatus } from "@/lib/proStatus";
import type { Place } from "@/lib/weather";
import type { GalleryTab } from "@/lib/gallerySession";

export interface UseAiGalleryModalOptions {
  isOpen: boolean;
  onClose: () => void;
  currentPlace?:
    Place | { name?: string; country?: string; lat?: number; lon?: number } | undefined;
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
   * Host opener for the Slots-tab upsell; forwarded to GallerySurface verbatim.
   * Typed `() => void` because that is what every host actually passes
   * (WeatherView: `() => setIsPaymentOpen(true)`). The old signature said
   * `(url: string) => void` for a callback that never received a url.
   */
  onOpenPaymentModal?: (() => void) | undefined;
}

export interface UseAiGalleryModalReturn {
  activeCity: string;
  activeCountry: string;
  activeCode: number;
  activeDesc: string;
  /** Only defined when the caller handed us a located Place; Commons geosearch needs it. */
  activeLat: number | undefined;
  activeLon: number | undefined;

  activeTab: GalleryTab;
  setActiveTab: React.Dispatch<React.SetStateAction<GalleryTab>>;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
}

export function useAiGalleryModal({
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
}: UseAiGalleryModalOptions): UseAiGalleryModalReturn {
  const { t } = useTranslation();
  // Re-render this host when a supporter tier lands, so a gallery opened from the
  // forecast reflects the new entitlements when it re-mounts its tabs.
  useProStatus();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const activeCity = currentPlace?.name || cityName || currentCity || city || "Bangkok";
  const activeCountry = currentPlace?.country || country || countryName || "Thailand";
  const activeCode = currentWeather?.weatherCode ?? currentWeatherCode ?? weatherCode ?? 0;
  const activeDesc = currentWeather?.description || weatherDesc || t("clear_sky", "Clear sky");
  // Coordinates come only from a located Place — the name-only fallbacks ("Bangkok")
  // have none. Left undefined rather than defaulted to 0,0, because 0,0 is the Gulf
  // of Guinea and a geosearch there returns photographs of somewhere else.
  const activeLat = Number.isFinite(currentPlace?.lat) ? currentPlace?.lat : undefined;
  const activeLon = Number.isFinite(currentPlace?.lon) ? currentPlace?.lon : undefined;

  const [activeTab, setActiveTab] = useState<GalleryTab>("city");

  // Focus the close button on open. Kept (not moved to FocusTrap's initialFocus
  // only) because the harness asserts the ✕ is the element a keyboard user starts on.
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  return {
    activeCity,
    activeCountry,
    activeCode,
    activeDesc,
    activeLat,
    activeLon,
    activeTab,
    setActiveTab,
    closeButtonRef,
  };
}
