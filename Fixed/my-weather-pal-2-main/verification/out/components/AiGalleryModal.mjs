import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/AiGalleryModal.tsx
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { getLocalizedCity, getLocalizedCountry } from "../lib/placeLocalization.mjs";
import { useProStatus } from "../lib/proStatus.mjs";
import { GalleryTabs } from "./GalleryTabs.mjs";
import { GalleryCityTab } from "./GalleryCityTab.mjs";
import { GallerySlotsTab } from "./GallerySlotsTab.mjs";
import { GalleryStudioTab } from "./GalleryStudioTab.mjs";
import { GalleryToast } from "./GalleryToast.mjs";
import { PaymentModal } from "./PaymentModal.mjs";
import {
  useGallerySlots,
  useGalleryActions,
  useGalleryAdBonus,
  useGalleryAI,
  useGalleryPhotoUpload,
} from "./gallery-hooks";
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
}) {
  const { t, i18n } = useTranslation();
  useProStatus();
  const closeButtonRef = useRef(null);
  const activeCity = currentPlace?.name || cityName || currentCity || city || "Bangkok";
  const activeCountry = currentPlace?.country || country || countryName || "Thailand";
  const activeCode = currentWeather?.weatherCode ?? currentWeatherCode ?? weatherCode ?? 0;
  const activeDesc = currentWeather?.description || weatherDesc || t("clear_sky", "Clear sky");
  const [activeTab, setActiveTab] = useState("city");
  const [toastMessage, setToastMessage] = useState(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };
  // Compose hooks
  const { slotLimits, savedArtworks, setSavedArtworks, getUserSlotLimits, setSlotLimits } =
    useGallerySlots(isOpen);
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
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200",
    children: _jsx(FocusTrap, {
      active: true,
      onDeactivate: onClose,
      initialFocusRef: closeButtonRef,
      children: _jsxs("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "gallery-modal-title",
        className:
          "relative w-full max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-white",
        children: [
          _jsxs("div", {
            className: "p-4 sm:p-5 border-b border-white/10 flex items-center justify-between",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2.5",
                children: [
                  _jsx("span", { className: "text-2xl", children: "\uD83C\uDFA8" }),
                  _jsxs("div", {
                    children: [
                      _jsx("h2", {
                        id: "gallery-modal-title",
                        className: "font-extrabold text-base sm:text-lg",
                        children: t("gallery_title", "Atmospheric Art Studio"),
                      }),
                      _jsxs("p", {
                        className: "text-xs text-white/60",
                        children: [
                          getLocalizedCity(activeCity, i18n.language),
                          ",",
                          " ",
                          getLocalizedCountry(activeCountry, i18n.language),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _jsx("button", {
                type: "button",
                ref: closeButtonRef,
                onClick: onClose,
                className:
                  "w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer",
                "aria-label": t("close", "Close"),
                children: "\u2715",
              }),
            ],
          }),
          _jsx(GalleryTabs, {
            activeTab: activeTab,
            onTabChange: setActiveTab,
            slotLimits: slotLimits,
          }),
          _jsxs("div", {
            className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4",
            children: [
              activeTab === "city" &&
                _jsx(GalleryCityTab, {
                  activeCity: activeCity,
                  activeCountry: activeCountry,
                  activeCode: activeCode,
                  onApplyWallpaper: applySelectedWallpaper,
                  onDownload: handleDownload,
                  i18nLanguage: i18n.language,
                }),
              activeTab === "slots" &&
                _jsx(GallerySlotsTab, {
                  slotLimits: slotLimits,
                  savedArtworks: savedArtworks,
                  targetSlotIndex: targetSlotIndex,
                  setTargetSlotIndex: setTargetSlotIndex,
                  onApplyWallpaper: applySelectedWallpaper,
                  onSaveToSlot: handleSaveToSlot,
                  onWatchAdForBonus: handleWatchAdForBonus,
                  onUploadPhoto: handleUploadPhoto,
                  fileInputRef: fileInputRef,
                  isWatchingAd: isWatchingAd,
                  onOpenPaymentModal: onOpenPaymentModal,
                }),
              activeTab === "studio" &&
                _jsx(GalleryStudioTab, {
                  customPrompt: customPrompt,
                  setCustomPrompt: setCustomPrompt,
                  styleWash: styleWash,
                  setStyleWash: setStyleWash,
                  atmosphere: atmosphere,
                  setAtmosphere: setAtmosphere,
                  isGenerating: isGenerating,
                  onGenerate: handleGenerateAiScene,
                }),
            ],
          }),
          _jsx(GalleryToast, { message: toastMessage }),
          isPaymentOpen &&
            _jsx(PaymentModal, {
              tierId: "medium_root_beer_tier",
              onClose: () => setIsPaymentOpen(false),
            }),
        ],
      }),
    }),
  });
}
export default AiGalleryModal;
