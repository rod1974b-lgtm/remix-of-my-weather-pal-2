import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { GallerySurface } from "./GallerySurface.mjs";
import { getLocalizedCity, getLocalizedCountry } from "../lib/placeLocalization.mjs";
import { useAiGalleryModal } from "../hooks/useAiGalleryModal.mjs";
export function AiGalleryModal({ isOpen, onClose, currentPlace, city, cityName, currentCity, country, countryName, weatherCode, currentWeatherCode, weatherDesc, currentWeather, onOpenPaymentModal, }) {
    const { activeCity, activeCountry, activeCode, activeDesc, activeLat, activeLon, activeTab, setActiveTab, closeButtonRef, } = useAiGalleryModal({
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
    if (!isOpen)
        return null;
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200", role: "dialog", "aria-modal": "true", "aria-labelledby": "gallery-modal-title", children: _jsx(FocusTrap, { active: true, onDeactivate: onClose, initialFocusRef: closeButtonRef, activationMessage: t("gallery_modal_opened", "Art gallery opened. Browse city landmarks, wallpaper slots, or create custom AI art."), closeOnOutsideClick: true, children: _jsxs("div", { className: "relative w-full max-w-2xl bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-white", children: [_jsxs("div", { className: "p-4 sm:p-5 border-b border-white/10 flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-2.5 min-w-0", children: [_jsx("span", { className: "text-2xl", "aria-hidden": "true", children: "\uD83C\uDFA8" }), _jsxs("div", { className: "min-w-0", children: [_jsx("h2", { id: "gallery-modal-title", className: "font-extrabold text-base sm:text-lg", children: t("gallery_title", "Watercolor Art Gallery — My Weather Pal") }), _jsxs("p", { className: "text-xs text-white/60", children: [getLocalizedCity(activeCity, i18n.language), ",", " ", getLocalizedCountry(activeCountry, i18n.language)] })] })] }), _jsxs("button", { type: "button", ref: closeButtonRef, onClick: onClose, className: "w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-zinc-900", "aria-label": t("close", "Close"), children: [_jsx("span", { "aria-hidden": "true", children: "\u2715" }), _jsx("span", { className: "sr-only", children: t("close", "Close") })] })] }), _jsx(GallerySurface, { activeCity: activeCity, activeCountry: activeCountry, activeLat: activeLat, activeLon: activeLon, weather: { code: activeCode, description: activeDesc }, activeTab: activeTab, onTabChange: setActiveTab, variant: "modal", ...(onOpenPaymentModal ? { onOpenPaymentModal } : {}) })] }) }) }));
}
export default AiGalleryModal;
