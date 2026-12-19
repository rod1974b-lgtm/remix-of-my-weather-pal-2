import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { PaymentModal } from "./PaymentModal.mjs";
import { GalleryTabs } from "./GalleryTabs.mjs";
import { GalleryCityTab } from "./GalleryCityTab.mjs";
import { GallerySlotsTab } from "./GallerySlotsTab.mjs";
import { GalleryStudioTab } from "./GalleryStudioTab.mjs";
import { GalleryToast } from "./GalleryToast.mjs";
import { getLocalizedCity, getLocalizedCountry } from "../lib/placeLocalization.mjs";
import { useAiGalleryModal } from "../hooks/useAiGalleryModal.mjs";
export function AiGalleryModal({ isOpen, onClose, currentPlace, city, cityName, currentCity, country, countryName, weatherCode, currentWeatherCode, weatherDesc, currentWeather, onApplyBackground, onOpenPaymentModal, }) {
    const { activeCity, activeCountry, activeCode, activeDesc, activeLat, activeLon, activeTab, setActiveTab, toastMessage, isPaymentOpen, setIsPaymentOpen, targetSlotIndex, setTargetSlotIndex, closeButtonRef, gallerySlots, galleryActions, galleryAdBonus, galleryAI, galleryPhotoUpload, } = useAiGalleryModal({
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
    if (!isOpen)
        return null;
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200", role: "dialog", "aria-modal": "true", "aria-labelledby": "gallery-modal-title", children: _jsx(FocusTrap, { active: true, onDeactivate: onClose, initialFocusRef: closeButtonRef, activationMessage: t("gallery_modal_opened", "Art gallery opened. Browse city landmarks, wallpaper slots, or create custom AI art."), closeOnOutsideClick: true, children: _jsxs("div", { className: "relative w-full max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-white", children: [_jsxs("div", { className: "p-4 sm:p-5 border-b border-white/10 flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-2.5", children: [_jsx("span", { className: "text-2xl", "aria-hidden": "true", children: "\uD83C\uDFA8" }), _jsxs("div", { children: [_jsx("h2", { id: "gallery-modal-title", className: "font-extrabold text-base sm:text-lg", children: t("gallery_title", "Atmospheric Art Studio") }), _jsxs("p", { className: "text-xs text-white/60", children: [getLocalizedCity(activeCity, i18n.language), ",", " ", getLocalizedCountry(activeCountry, i18n.language)] })] })] }), _jsxs("button", { type: "button", ref: closeButtonRef, onClick: onClose, className: "w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-zinc-900", "aria-label": t("close", "Close"), children: [_jsx("span", { "aria-hidden": "true", children: "\u2715" }), _jsx("span", { className: "sr-only", children: t("close", "Close") })] })] }), _jsx(GalleryTabs, { activeTab: activeTab, onTabChange: setActiveTab, slotLimits: gallerySlots.slotLimits }), _jsxs("div", { className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4", children: [_jsx("div", { role: "tabpanel", id: "gallery-panel-city", "aria-labelledby": "gallery-tab-city", hidden: activeTab !== "city", children: activeTab === "city" && (_jsx(GalleryCityTab, { activeCity: activeCity, activeCountry: activeCountry, activeCode: activeCode, onApplyWallpaper: galleryActions.applySelectedWallpaper, onDownload: galleryActions.handleDownload, i18nLanguage: i18n.language, activeLat: activeLat, activeLon: activeLon })) }), _jsx("div", { role: "tabpanel", id: "gallery-panel-slots", "aria-labelledby": "gallery-tab-slots", hidden: activeTab !== "slots", children: activeTab === "slots" && (_jsx(GallerySlotsTab, { slotLimits: gallerySlots.slotLimits, savedArtworks: gallerySlots.savedArtworks, targetSlotIndex: targetSlotIndex, setTargetSlotIndex: setTargetSlotIndex, onApplyWallpaper: galleryActions.applySelectedWallpaper, onSaveToSlot: galleryActions.handleSaveToSlot, onWatchAdForSlot: galleryAdBonus.handleWatchAdForSlot, onUploadPhoto: galleryPhotoUpload.handleUploadPhoto, fileInputRef: galleryPhotoUpload.fileInputRef, isWatchingAd: galleryAdBonus.isWatchingAd, watchingSlot: galleryAdBonus.watchingSlot, onOpenPaymentModal: onOpenPaymentModal })) }), _jsx("div", { role: "tabpanel", id: "gallery-panel-studio", "aria-labelledby": "gallery-tab-studio", hidden: activeTab !== "studio", children: activeTab === "studio" && (_jsx(GalleryStudioTab, { customPrompt: galleryAI.customPrompt, setCustomPrompt: galleryAI.setCustomPrompt, styleWash: galleryAI.styleWash, setStyleWash: galleryAI.setStyleWash, atmosphere: galleryAI.atmosphere, setAtmosphere: galleryAI.setAtmosphere, isGenerating: galleryAI.isGenerating, onGenerate: galleryAI.handleGenerateAiScene })) })] }), _jsx(GalleryToast, { message: toastMessage }), isPaymentOpen && (_jsx(PaymentModal, { tierId: "medium_root_beer_tier", onClose: () => setIsPaymentOpen(false) }))] }) }) }));
}
export default AiGalleryModal;
