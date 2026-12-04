// src/components/AiGalleryModal.tsx
import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { getAllAvailableArtworks, LANDMARK_TITLES } from "@/lib/aiWatercolorGenerator";
import { generateWatercolorFn } from "@/lib/aiWatercolor.functions";
import {
  getSavedArtworks,
  saveSavedArtworks,
  applyCustomWallpaper,
  saveArtImageToDevice,
  type SavedItem,
} from "@/lib/wallpaperStorage";
import { showRewardedAdViaMedian } from "@/lib/monetization";
import { PaymentModal } from "@/components/PaymentModal";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { useProStatus, readProPackage } from "@/lib/proStatus";
import type { Place } from "@/lib/weather";

import { GalleryTabs } from "./GalleryTabs";
import { GalleryCityTab } from "./GalleryCityTab";
import { GallerySlotsTab } from "./GallerySlotsTab";
import { GalleryStudioTab } from "./GalleryStudioTab";
import { GalleryToast } from "./GalleryToast";

export interface AiGalleryModalProps {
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

export interface UserSlotLimits {
  totalAllowed: number;
  unlockedVia: "free" | "ad_reward" | "supporter";
  isUnlimited: boolean;
}

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

const getUserSlotLimits = (): UserSlotLimits => {
  if (typeof window === "undefined") {
    return { totalAllowed: 1, unlockedVia: "free", isUnlimited: false };
  }

  const pkg = readProPackage();
  if (pkg.isUnlocked && pkg.effectiveSlots) {
    if (pkg.effectiveSlots >= 999) {
      return { totalAllowed: 999, unlockedVia: "supporter", isUnlimited: true };
    }
    return { totalAllowed: pkg.effectiveSlots, unlockedVia: "supporter", isUnlimited: false };
  }

  try {
    const bonusTime = Number(localStorage.getItem("weather:gallery-ad-bonus-time") || 0);
    const now = Date.now();
    if (now - bonusTime < 24 * 60 * 60 * 1000) {
      return { totalAllowed: 2, unlockedVia: "ad_reward", isUnlimited: false };
    }
  } catch {}

  return { totalAllowed: 1, unlockedVia: "free", isUnlimited: false };
};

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
  const [slotLimits, setSlotLimits] = useState<UserSlotLimits>(() => getUserSlotLimits());
  const [savedArtworks, setSavedArtworks] = useState<SavedItem[]>([]);

  const [targetSlotIndex, setTargetSlotIndex] = useState<number>(0);
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [styleWash, setStyleWash] = useState<string>("fluid luminous");
  const [atmosphere, setAtmosphere] = useState<string>("golden hour");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isWatchingAd, setIsWatchingAd] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isPaymentOpen, setIsPaymentOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setSlotLimits(getUserSlotLimits());

    getSavedArtworks().then((items) => {
      setSavedArtworks(items || []);
    });

    const handleUnlock = () => {
      setSlotLimits(getUserSlotLimits());
      getSavedArtworks().then((items) => setSavedArtworks(items || []));
    };
    window.addEventListener("weather:pro-unlocked", handleUnlock);
    return () => window.removeEventListener("weather:pro-unlocked", handleUnlock);
  }, [isOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const applySelectedWallpaper = async (url: string) => {
    try {
      await applyCustomWallpaper(activeCity, activeCity, url);
      if (onApplyBackground) {
        onApplyBackground(url);
      }
      showToast(t("wallpaper_applied", "Wallpaper updated successfully! ✨"));
    } catch {
      showToast(t("wallpaper_apply_failed", "Failed to apply wallpaper."));
    }
  };

  const handleDownload = async (url: string, title: string) => {
    try {
      await saveArtImageToDevice(url, `${title.toLowerCase().replace(/\s+/g, "_")}_wallpaper.jpg`);
      showToast(t("wallpaper_downloaded", "Image saved to device! 📥"));
    } catch {
      showToast(t("download_failed", "Could not download image."));
    }
  };

  const handleSaveToSlot = async (url: string, title: string, slotIdx: number) => {
    const newItem: SavedItem = {
      id: `slot-${slotIdx}-${Date.now()}`,
      url,
      title,
      timestamp: Date.now(),
      slotIndex: slotIdx,
    };
    const updated = [...savedArtworks.filter((item) => item.slotIndex !== slotIdx), newItem];
    await saveSavedArtworks(updated);
    setSavedArtworks(updated);
    showToast(t("slot_saved", "Saved to Wallpaper Slot {{slot}}! 🖼️", { slot: slotIdx + 1 }));
  };

  const handleWatchAdForBonus = () => {
    setIsWatchingAd(true);
    showRewardedAdViaMedian(
      () => {
        setIsWatchingAd(false);
        try {
          localStorage.setItem("weather:gallery-ad-bonus-time", Date.now().toString());
          setSlotLimits(getUserSlotLimits());
          showToast(t("ad_bonus_unlocked", "Bonus +1 Slot unlocked for 24 Hours! 🎉"));
        } catch {}
      },
      () => {
        setIsWatchingAd(false);
        showToast(t("ad_failed", "Unable to load ad. Please try again later."));
      },
    );
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        const uploadTitle = t("custom_upload", "Custom Upload {{num}}", {
          num: targetSlotIndex + 1,
        });
        await handleSaveToSlot(dataUrl, uploadTitle, targetSlotIndex);
        await applySelectedWallpaper(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleGenerateAiScene = async () => {
    if (!customPrompt.trim()) {
      showToast(t("enter_prompt", "Please describe a scene to paint!"));
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateWatercolorFn({
        data: {
          userPrompt: `${customPrompt}, ${atmosphere} lighting, ${styleWash} wash watercolor painting, masterpiece`,
          city: activeCity,
          weatherDesc: activeDesc,
        },
      });

      const generatedUrl = result?.imageUrl;

      if (generatedUrl) {
        await handleSaveToSlot(generatedUrl, customPrompt.slice(0, 30), targetSlotIndex);
        await applySelectedWallpaper(generatedUrl);
        showToast(t("ai_paint_success", "AI watercolor painted and applied! 🎨"));
      } else {
        showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
      }
    } catch {
      showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
    } finally {
      setIsGenerating(false);
    }
  };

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
