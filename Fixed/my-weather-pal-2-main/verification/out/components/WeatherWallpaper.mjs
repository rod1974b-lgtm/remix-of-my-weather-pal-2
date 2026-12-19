import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherWallpaper.tsx
//
// B2 (2026-12-12): the size control no longer sits on top of the artwork.
//
// What it used to look like in the DOM: the "Size [M v]" pill was
// `absolute bottom-2.5 left-2.5`, and the bottom bar holding
// "{city} • {condition}" … "AI Gallery →" was `absolute bottom-2.5
// left-2.5 right-2.5` — the same corner, both anchored to the same two edges,
// with no flex or grid between them and nothing reserving width for the pill.
// The pill painted over the start of the city name, and at "small" (h-24 = 96px
// tall) there was barely room for either. Save was top-right and the
// "Atmospheric Wallpaper" badge top-left, so all four controls crowded the
// image while the card's own tap target (open the gallery) sat underneath them.
//
// Now: one toolbar row ABOVE the image holds the badge, Size and Save; the city
// and condition sit in a caption row BELOW the image; only the gallery
// affordance stays on the artwork, bottom-right, where nothing else is
// anchored. Changing size changes the height of the image row and can no
// longer cover any text, at any size.
//
// B4: the card shell, toolbar pills and caption all come from the theme, so
// this card follows the AppMenu "Card Style" picker instead of the hardcoded
// getCardClasses("glass-dark") it used regardless of the setting.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "../lib/saveWallpaper.mjs";
import { getCardClasses, cardVariants, cn } from "../lib/cardUtils.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
const SIZE_CONFIG = {
    small: { height: "h-24 sm:h-28", labelKey: "size_small", fallback: "S" },
    medium: { height: "h-36 sm:h-40", labelKey: "size_medium", fallback: "M" },
    large: { height: "h-48 sm:h-56", labelKey: "size_large", fallback: "L" },
};
const SIZES = ["small", "medium", "large"];
export function WeatherWallpaper({ place, weather, conditionLabel, customBgUrl, onOpenGallery, cardStyle = "glass-dark", }) {
    const { t } = useTranslation();
    const [wallpaperSize, setWallpaperSize] = useState("medium");
    const classes = getCardClasses(cardStyle);
    const baseArtworkUrl = customBgUrl ||
        (place?.name?.toLowerCase().includes("ratchaburi")
            ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
            : "/backgrounds/vibrant/bangkok_sunny.jpg");
    const activeArtworkUrl = resolveAssetUrl(baseArtworkUrl);
    const pictureSources = getPictureSources(baseArtworkUrl);
    const handleSaveWallpaper = async (e) => {
        e.stopPropagation();
        try {
            await saveWallpaperToDownloads(baseArtworkUrl, `${place.name}-wallpaper.jpg`);
            alert(t("wallpaper_saved_success", "Wallpaper saved to your downloads!"));
        }
        catch {
            window.open(baseArtworkUrl, "_blank");
        }
    };
    return (_jsxs("div", { onClick: onOpenGallery, className: cn("group cursor-pointer transition-all hover:border-amber-400/60", cardVariants.wallpaper(cardStyle)), children: [_jsxs("div", { role: "toolbar", "aria-label": t("wallpaper_controls_aria", "Wallpaper controls"), onClick: (e) => e.stopPropagation(), className: "mb-2 flex flex-wrap items-center justify-between gap-2", children: [_jsxs("div", { className: cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white", classes.overlay), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83C\uDFA8" }), _jsx("span", { children: t("active_wallpaper", "Atmospheric Wallpaper") })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsxs("label", { className: cn("flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-white", classes.overlay), children: [_jsx("span", { className: "text-white/70", children: t("size_label", "Size") }), _jsx("select", { value: wallpaperSize, onChange: (e) => setWallpaperSize(e.target.value), className: cn("touch-tiny bg-transparent border-none outline-none text-[11px] font-semibold cursor-pointer", 
                                        // The option list a browser draws for a <select> is its own
                                        // white menu, so the option text has to be dark or the choices
                                        // are white-on-white. The closed control keeps its white text.
                                        "text-white [&>option]:text-zinc-900"), children: SIZES.map((size) => (_jsx("option", { value: size, children: t(SIZE_CONFIG[size].labelKey, SIZE_CONFIG[size].fallback) }, size))) })] }), _jsxs("button", { type: "button", onClick: handleSaveWallpaper, className: cn("px-2.5 py-1 rounded-full text-[11px] font-medium text-white transition active:scale-95 cursor-pointer hover:bg-black/80", classes.overlayStrong), title: t("save_wallpaper", "Save Wallpaper"), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCBE" }), _jsx("span", { className: "hidden sm:inline ml-1", children: t("save", "Save") })] })] })] }), _jsxs("div", { className: cn("relative w-full overflow-hidden rounded-2xl", SIZE_CONFIG[wallpaperSize].height), children: [_jsxs("picture", { children: [pictureSources.map((source, index) => (_jsx("source", { srcSet: source.srcSet, type: source.type }, index))), _jsx("img", { src: activeArtworkUrl, alt: place.name, className: "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105", onError: (e) => {
                                    e.target.src = resolveAssetUrl("/backgrounds/vibrant/bangkok_sunny.jpg");
                                } })] }), _jsx("div", { "aria-hidden": "true", className: "absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" })] }), _jsxs("div", { className: "mt-2 flex items-center justify-between gap-2 px-0.5", children: [_jsxs("span", { className: cn("text-xs font-medium truncate", classes.text), children: [place.name, " \u2022 ", conditionLabel] }), _jsxs("span", { className: cn("flex items-center gap-1 text-[11px] font-semibold shrink-0 transition-transform group-hover:translate-x-0.5", classes.accent), children: [_jsx("span", { children: t("explore_art", "AI Gallery") }), _jsx("span", { "aria-hidden": "true", children: "\u2192" })] })] })] }));
}
export default WeatherWallpaper;
