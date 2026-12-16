// src/components/AiGalleryModal.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { PaymentModal } from "./PaymentModal";

import { GalleryTabs } from "./GalleryTabs";
import { GalleryCityTab } from "./GalleryCityTab";
import { GallerySlotsTab } from "./GallerySlotsTab";
import { GalleryStudioTab } from "./GalleryStudioTab";
import { GalleryToast } from "./GalleryToast";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";

import { useAiGalleryModal } from "@/hooks/useAiGalleryModal";

// Re-exported for GalleryTabs / GallerySlotsTab / gallery-hooks, which describe the
// same slot model. Import sites use `import type`, so this adds no runtime coupling.
export interface UserSlotLimits {
  totalAllowed: number;
  unlockedVia: "free" | "ad_reward" | "supporter";
  isUnlimited: boolean;
  /** Slot indexes (0-based) currently unlocked by that slot's own 24h ad grant. */
  adUnlockedSlots?: number[];
}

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
  const {
    activeCity,
    activeCountry,
    activeCode,
    activeDesc,
    activeLat,
    activeLon,
    activeTab,
    setActiveTab,
    toastMessage,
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
    ...(onApplyBackground ? { onApplyBackground } : {}),
    onOpenPaymentModal,
  });

  const { t, i18n } = useTranslation();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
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
        <div className="relative w-full max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-white">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl" aria-hidden="true">
                🎨
              </span>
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
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-zinc-900"
              aria-label={t("close", "Close")}
            >
              <span aria-hidden="true">✕</span>
              <span className="sr-only">{t("close", "Close")}</span>
            </button>
          </div>

          {/* Tab Selector */}
          <GalleryTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            slotLimits={gallerySlots.slotLimits}
          />

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* TAB 1: City Landmarks */}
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
                  activeCode={activeCode}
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
                  onOpenPaymentModal={onOpenPaymentModal}
                />
              )}
            </div>

            {/* TAB 3: AI Painter Studio */}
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
