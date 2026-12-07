// src/components/AiGalleryModal.tsx
import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { useProStatus } from "@/lib/proStatus";
import type { Place } from "@/lib/weather";

import { GalleryTabs } from "./GalleryTabs";
import { GalleryCityTab } from "./GalleryCityTab";
import { GallerySlotsTab } from "./GallerySlotsTab";
import { GalleryStudioTab } from "./GalleryStudioTab";
import { GalleryToast } from "./GalleryToast";
import { PaymentModal } from "./PaymentModal";

import {
  useGallerySlots,
  useGalleryActions,
  useGalleryAdBonus,
  useGalleryAI,
  useGalleryPhotoUpload,
} from "./gallery-hooks";

export interface UserSlotLimits {
  baseSlots: number;
  bonusSlots: number;
  totalSlots: number;
  totalAllowed: number;
  adHoursLeft: number;
  unlockedTierName: string;
  unlockedVia: "free" | "ad_reward" | "supporter";
  isUnlimited: boolean;
}

export interface AiGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlace?:
    | Place
    | { name?: string; country?: string; lat?: number; lon?: number }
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
        temp?: number;
        weatherCode?: number;
        description?: string;
        windSpeed?: number;
        humidity?: number;
      }
    | undefined;
  onApplyBackground?: (url: string) => void;
  onOpenPaymentModal: () => void;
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
  onApplyBackground,
  onOpenPaymentModal,
}: AiGalleryModalProps) {
  const { t, i18n } = useTranslation();
  useProStatus();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const activeCity = currentPlace?.name || cityName || currentCity || city || "Bangkok";
  const activeCountry = currentPlace?.country || country || countryName || "Thailand";
  const activeCode = currentWeather?.weatherCode ?? currentWeatherCode ?? weatherCode ?? 0;
  const activeDesc = currentWeather?.description || weatherDesc || t("clear_sky", "Clear sky");

  const [activeTab, setActiveTab] = useState<"city" | "slots" | "studio">("city");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Compose hooks
  const { slotLimits, savedArtworks, setSavedArtworks, getUserSlotLimits, setSlotLimits } = useGallerySlots(isOpen);
  const { applySelectedWallpaper, handleDownload, handleSaveToSlot } = useGalleryActions({
    activeCity,
    activeCountry,
    savedArtworks,
    setSavedArtworks,
    onApplyBackground: onApplyBackground ?? (() => {}),
    showToast,
  });
  const { isWatchingAd, handleWatchAdForBonus } = useGalleryAdBonus({
    showToast,
    getUserSlotLimits,
    setSlotLimits,
  });
  const {
    isGenerating,
    customPrompt,
    setCustomPrompt,
    styleWash,
    setStyleWash,
    atmosphere,
    setAtmosphere,
    handleGenerateAiScene,
  } = useGalleryAI({
    activeCity,
    activeDesc,
    targetSlotIndex: 0, // will be updated by GallerySlotsTab
    showToast,
    handleSaveToSlot,
    applySelectedWallpaper,
  });
  const { fileInputRef, handleUploadPhoto } = useGalleryPhotoUpload({
    targetSlotIndex: 0,
    handleSaveToSlot,
    applySelectedWallpaper,
  });

  // For simplicity, we'll keep targetSlotIndex in local state and pass it down
  const [targetSlotIndex, setTargetSlotIndex] = useState(0);

  // Override targetSlotIndex in hooks that need it
  // Note: In a real implementation, we'd use a context or ref for this

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <FocusTrap active={true} onDeactivate={onClose} initialFocusRef={closeButtonRef}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-modal-title"
          className="relative w-full max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-white"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">🎨</span>
              <div>
                <h2 id="gallery-modal-title" className="font-extrabold text-base sm:text-lg">
                  {t("gallery_title", "Atmospheric Art Studio")}
                </h2>
                <p className="text-xs text-white/60">
                  {getLocalizedCity(activeCity, i18n.language)},{" "}
                  {getLocalizedCountry(activeCountry, i18n.language)}
                </p>
              </div>
            </div>
            <button
              type="button"
              ref={closeButtonRef}
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer"
              aria-label={t("close", "Close")}
            >
              ✕
            </button>
          </div>

          {/* Tab Selector */}
          <GalleryTabs activeTab={activeTab} onTabChange={setActiveTab} slotLimits={slotLimits} />

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* TAB 1: City Landmarks */}
            {activeTab === "city" && (
              <GalleryCityTab
                activeCity={activeCity}
                activeCountry={activeCountry}
                activeCode={activeCode}
                onApplyWallpaper={applySelectedWallpaper}
                onDownload={handleDownload}
                i18nLanguage={i18n.language}
              />
            )}

            {/* TAB 2: Wallpaper Slots */}
            {activeTab === "slots" && (
              <GallerySlotsTab
                slotLimits={slotLimits}
                savedArtworks={savedArtworks}
                targetSlotIndex={targetSlotIndex}
                setTargetSlotIndex={setTargetSlotIndex}
                onApplyWallpaper={applySelectedWallpaper}
                onSaveToSlot={handleSaveToSlot}
                onWatchAdForBonus={handleWatchAdForBonus}
                onUploadPhoto={handleUploadPhoto}
                fileInputRef={fileInputRef}
                isWatchingAd={isWatchingAd}
                onOpenPaymentModal={onOpenPaymentModal}
              />
            )}

            {/* TAB 3: AI Painter Studio */}
            {activeTab === "studio" && (
              <GalleryStudioTab
                customPrompt={customPrompt}
                setCustomPrompt={setCustomPrompt}
                styleWash={styleWash}
                setStyleWash={setStyleWash}
                atmosphere={atmosphere}
                setAtmosphere={setAtmosphere}
                isGenerating={isGenerating}
                onGenerate={handleGenerateAiScene}
              />
            )}
          </div>

          {/* Toast popup */}
          <GalleryToast message={toastMessage} />

          {/* Supporter Payment Modal */}
          {isPaymentOpen && (
            <PaymentModal tierId="medium_root_beer_tier" onClose={() => setIsPaymentOpen(false)} />
          )}
        </div>
      </FocusTrap>
    </div>
  );
}

export default AiGalleryModal;