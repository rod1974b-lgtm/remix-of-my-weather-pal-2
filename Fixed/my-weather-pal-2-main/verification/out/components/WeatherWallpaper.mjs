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
//
// ITEM 4 (2026-12-21) — "the wallpaper is not full-screen".
//
// The measured cause was not the backdrop. An applied wallpaper has always been
// painted full-viewport: `src/styles.css .app-wallpaper` is `position: fixed;
// inset: 0`, and src/routes/index.tsx renders it behind the page. What made it
// look like a bounded card is that THIS component covered it. On a 360px phone
// the reading column (`main.max-w-md`, 448px) spans the full width and the eight
// cards under this one fill the height, so the only wallpaper a user could
// actually see was this image — and SIZE_CONFIG capped it at `h-48 sm:h-56`,
// 192px of a ~740px screen. "Set Wallpaper" therefore appeared to paint a card.
//
// Three changes, one per measured part of that:
//   1. Full-bleed. The strip drops the card padding and the column's side
//      padding (the wrapper's negative margins) so the artwork runs to the
//      screen edge on a phone instead of sitting inside a bordered, rounded box.
//   2. The picker now chooses how much of the SCREEN the preview covers instead
//      of how tall a box is: compact (a band), tall (just over half the screen,
//      the default), full (the viewport minus the header). Heights are viewport
//      units, so "tall" means the same thing on a 640px-tall phone and a 900px one.
//      They live in styles.css as .wp-preview-* with a vh declaration followed by
//      a dvh one — the same progressive-enhancement pattern .app-wallpaper uses —
//      so a browser without dvh keeps the vh height instead of losing it.
//   3. The choice is persisted (lib/wallpaperState.ts). It used to be
//      `useState("medium")` inside this component, so the card reset to medium on
//      every mount: a size you picked was not a size you kept.
//
// Also new: Remove. Applying a wallpaper used to be irreversible except through
// AppMenu → Clear Cache, which throws away the forecast cache and map tiles too.
// And when an explicit Sky Theme is covering the applied art (the rule since
// 2026-12-17), the card now says so instead of quietly advertising a wallpaper
// that is not being painted.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "../lib/saveWallpaper.mjs";
import { cardVariants, getCardClasses, cn } from "../lib/cardUtils.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
import { removeCustomWallpaper } from "../lib/wallpaperStorage.mjs";
import { DEFAULT_WALLPAPER_PREVIEW_SIZE, WALLPAPER_PREVIEW_SIZES, normalizeWallpaperPreviewSize, readWallpaperPreviewSize, setWallpaperPreviewSize, } from "../lib/wallpaperState.mjs";
import { logWarn } from "../lib/errorHandling.mjs";
/**
 * Preview height per size. The class is defined in src/styles.css (see the header
 * note); the i18n key is the <option> label.
 */
const PREVIEW_CONFIG = {
    compact: { className: "wp-preview-compact", labelKey: "wallpaper_preview_compact" },
    tall: { className: "wp-preview-tall", labelKey: "wallpaper_preview_tall" },
    full: { className: "wp-preview-full", labelKey: "wallpaper_preview_full" },
};
export function WeatherWallpaper({ place, conditionLabel, customBgUrl, onOpenGallery, cardStyle = "glass-dark", wallpaperOnScreen = true, }) {
    const { t } = useTranslation();
    // Read once on mount. Nothing else in the app writes this key — the picker below
    // is the only producer — so there is no event to subscribe to.
    const [previewSize, setPreviewSize] = useState(() => readWallpaperPreviewSize("WeatherWallpaper"));
    const [removing, setRemoving] = useState(false);
    const classes = getCardClasses(cardStyle);
    // `customBgUrl` is the applied wallpaper; the bundled city image is a preview of
    // the city's default art when nothing has been applied.
    const applied = Boolean(customBgUrl);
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
    const handleSizeChange = (raw) => {
        // setWallpaperPreviewSize returns null for anything outside the allow-list. The
        // <select> can only produce its own option values, but the old code cast
        // e.target.value straight to the union and stored it; an extension or autofill
        // can fire a change event with any string.
        const stored = setWallpaperPreviewSize(normalizeWallpaperPreviewSize(raw), "WeatherWallpaper");
        if (stored === null)
            return;
        setPreviewSize(stored);
    };
    const handleRemoveWallpaper = async (e) => {
        e.stopPropagation();
        if (removing)
            return;
        setRemoving(true);
        try {
            await removeCustomWallpaper(place.name);
            // No local state to clear: routes/index.tsx already listens for
            // "weather:custom-bg-change", and removeCustomWallpaper dispatches it with
            // url: null. The page drops customBgUrl and this card re-renders on the
            // default city art, so the strip and the full-screen backdrop go back
            // together.
        }
        catch (err) {
            logWarn("WeatherWallpaper:remove", "could not remove the applied wallpaper", { error: err });
        }
        finally {
            setRemoving(false);
        }
    };
    const preview = PREVIEW_CONFIG[previewSize] ?? PREVIEW_CONFIG[DEFAULT_WALLPAPER_PREVIEW_SIZE];
    return (
    // Full-bleed wrapper (item 1). main is `max-w-md mx-auto px-4 py-4 pr-5 pb-24`
    // (src/routes/index.tsx), so -mx-4 / -mr-5 cancel exactly that padding: on a
    // 360px phone the strip measures 324 + 16 + 20 = 360px, i.e. edge to edge.
    // The page container has overflow-x-hidden, so reaching past the centred column
    // on desktop cannot introduce a horizontal scrollbar.
    // Kept out of cn() on purpose: these margins must survive tailwind-merge.
    _jsx("div", { className: "-mx-4 -mr-5", children: _jsxs("div", { onClick: onOpenGallery, 
            // cardVariants.wallpaper is still the theme shell (radius, blur, border, tint,
            // shadow for whichever Card Appearance is chosen). The trailing overrides are
            // item 1: below `sm` the shell loses its rounding and its 12px padding,
            // because a rounded, padded, bordered box is precisely what made the wallpaper
            // read as "a card" instead of as the screen. tailwind-merge resolves those
            // against the variant's rounded-3xl / p-3 in the same utility group.
            className: cn("group cursor-pointer transition-all hover:border-amber-400/60", cardVariants.wallpaper(cardStyle), "rounded-none sm:rounded-3xl p-0 sm:p-3"), children: [_jsxs("div", { role: "toolbar", "aria-label": t("wallpaper_controls_aria", "Wallpaper controls"), onClick: (e) => e.stopPropagation(), className: "mb-2 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-3", children: [_jsxs("div", { className: cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white", classes.overlay), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83C\uDFA8" }), _jsx("span", { children: applied
                                        ? t("active_wallpaper", "Atmospheric Wallpaper")
                                        : t("wallpaper_preview_label", "Wallpaper preview") })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsxs("label", { className: cn("flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-white", classes.overlay), children: [_jsx("span", { className: "text-white/70", children: t("size_label", "Size") }), _jsx("select", { "aria-label": t("wallpaper_size_aria", "Wallpaper size"), value: previewSize, onChange: (e) => handleSizeChange(e.target.value), className: cn("touch-tiny bg-transparent border-none outline-none text-[11px] font-semibold cursor-pointer", 
                                            // The option list a browser draws for a <select> is its own
                                            // white menu, so the option text has to be dark or the choices
                                            // are white-on-white. The closed control keeps its white text.
                                            "text-white [&>option]:text-zinc-900"), children: WALLPAPER_PREVIEW_SIZES.map((size) => (_jsx("option", { value: size, children: t(PREVIEW_CONFIG[size].labelKey, size) }, size))) })] }), _jsxs("button", { type: "button", onClick: handleSaveWallpaper, className: cn("px-2.5 py-1 rounded-full text-[11px] font-medium text-white transition active:scale-95 cursor-pointer hover:bg-black/80", classes.overlayStrong), title: t("save_wallpaper", "Save Wallpaper"), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCBE" }), _jsx("span", { className: "hidden sm:inline ml-1", children: t("save", "Save") })] }), applied ? (_jsxs("button", { type: "button", onClick: handleRemoveWallpaper, disabled: removing, className: cn("px-2.5 py-1 rounded-full text-[11px] font-medium text-white transition active:scale-95 cursor-pointer hover:bg-black/80 disabled:opacity-60", classes.overlayStrong), title: t("btn_remove_wallpaper", "Remove"), children: [_jsx("span", { "aria-hidden": "true", children: "\u2715" }), _jsx("span", { className: "hidden sm:inline ml-1", children: t("btn_remove_wallpaper", "Remove") })] })) : null] })] }), _jsxs("div", { className: cn("relative w-full overflow-hidden", preview.className), children: [_jsxs("picture", { children: [pictureSources.map((source, index) => (_jsx("source", { srcSet: source.srcSet, type: source.type }, index))), _jsx("img", { src: activeArtworkUrl, alt: place.name, className: "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105", onError: (e) => {
                                        e.target.src = resolveAssetUrl("/backgrounds/vibrant/bangkok_sunny.jpg");
                                    } })] }), _jsx("div", { "aria-hidden": "true", className: "absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" }), applied && wallpaperOnScreen ? (_jsx("span", { className: cn("absolute top-2.5 right-2.5 px-2 py-1 rounded-full text-[10px] font-semibold text-white", classes.overlay), children: t("wallpaper_full_screen", "Full screen") })) : null, applied && !wallpaperOnScreen ? (_jsx("p", { className: cn("absolute left-2.5 right-2.5 bottom-2.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium leading-snug text-white", classes.overlay), children: t("wallpaper_hidden_by_sky", "Your Sky Background choice is covering the wallpaper. Set it to Auto to see the wallpaper full screen.") })) : null] }), _jsxs("div", { className: "mt-2 flex items-center justify-between gap-2 px-4 sm:px-3.5", children: [_jsxs("span", { className: cn("text-xs font-medium truncate", classes.text), children: [place.name, " \u2022 ", conditionLabel] }), _jsxs("span", { className: cn("flex items-center gap-1 text-[11px] font-semibold shrink-0 transition-transform group-hover:translate-x-0.5", classes.accent), children: [_jsx("span", { children: t("art_gallery", "Art Gallery") }), _jsx("span", { "aria-hidden": "true", children: "\u2192" })] })] })] }) }));
}
export default WeatherWallpaper;
