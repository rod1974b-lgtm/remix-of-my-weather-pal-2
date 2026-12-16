// src/hooks/useAiGalleryModal.ts
// Custom hook to extract logic from AiGalleryModal component
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { useProStatus } from "@/lib/proStatus";
import type { Place } from "@/lib/weather";

import {
  useGallerySlots,
  useGalleryActions,
  useGalleryAdBonus,
  useGalleryAI,
  useGalleryPhotoUpload,
} from "../components/gallery-hooks";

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
  onApplyBackground?: ((url: string) => void) | undefined;
  onOpenPaymentModal: () => void;
}

export interface UseAiGalleryModalReturn {
  // Computed values
  activeCity: string;
  activeCountry: string;
  activeCode: number;
  activeDesc: string;
  /** Only defined when the caller handed us a located Place; Commons geosearch needs it. */
  activeLat: number | undefined;
  activeLon: number | undefined;

  // State
  activeTab: "city" | "slots" | "studio";
  setActiveTab: React.Dispatch<React.SetStateAction<"city" | "slots" | "studio">>;
  toastMessage: string | null;
  setToastMessage: React.Dispatch<React.SetStateAction<string | null>>;
  isPaymentOpen: boolean;
  setIsPaymentOpen: React.Dispatch<React.SetStateAction<boolean>>;
  targetSlotIndex: number;
  setTargetSlotIndex: React.Dispatch<React.SetStateAction<number>>;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;

  // Hook returns
  gallerySlots: ReturnType<typeof useGallerySlots>;
  galleryActions: ReturnType<typeof useGalleryActions>;
  galleryAdBonus: ReturnType<typeof useGalleryAdBonus>;
  galleryAI: ReturnType<typeof useGalleryAI>;
  galleryPhotoUpload: ReturnType<typeof useGalleryPhotoUpload>;

  // Toast function
  showToast: (msg: string) => void;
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
  onApplyBackground,
  onOpenPaymentModal,
}: UseAiGalleryModalOptions): UseAiGalleryModalReturn {
  const { t, i18n } = useTranslation();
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

  const [activeTab, setActiveTab] = useState<"city" | "slots" | "studio">("city");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [targetSlotIndex, setTargetSlotIndex] = useState(0);

  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Compose hooks
  const gallerySlots = useGallerySlots(isOpen);
  const galleryActions = useGalleryActions({
    activeCity,
    activeCountry,
    savedArtworks: gallerySlots.savedArtworks,
    setSavedArtworks: gallerySlots.setSavedArtworks,
    ...(onApplyBackground ? { onApplyBackground } : {}),
    showToast,
  });
  const galleryAdBonus = useGalleryAdBonus({
    showToast,
    getUserSlotLimits: gallerySlots.getUserSlotLimits,
    setSlotLimits: gallerySlots.setSlotLimits,
  });
  const galleryAI = useGalleryAI({
    activeCity,
    activeDesc,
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

  return {
    activeCity,
    activeCountry,
    activeCode,
    activeDesc,
    activeLat,
    activeLon,
    activeTab,
    setActiveTab,
    toastMessage,
    setToastMessage,
    isPaymentOpen,
    setIsPaymentOpen,
    targetSlotIndex,
    setTargetSlotIndex,
    closeButtonRef,
    gallerySlots,
    galleryActions,
    galleryAdBonus,
    galleryAI,
    galleryPhotoUpload,
    showToast,
  };
}
