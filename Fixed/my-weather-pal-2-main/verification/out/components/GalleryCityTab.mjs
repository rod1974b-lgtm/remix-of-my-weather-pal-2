import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/GalleryCityTab.tsx
//
// The gallery's Landmarks tab, showing one city two ways:
//   "watercolor" - the curated artwork the gallery has always had (bundled files)
//   "real"       - photographs of the actual landmarks, from Wikimedia Commons
//
// WHY ONE TAB AND NOT TWO
// Both halves answer the same question — "what does this city look like" — so
// splitting them into separate tabs made the user pick a source before knowing
// what either one contained. One tab with a style control keeps a single place to
// look and makes the comparison the point: switch, and the same city re-renders.
//
// WHY WATERCOLOR STAYS THE DEFAULT
// The gallery's art style is watercolor; see lib/landmarkStyleState.ts. Real
// photos are one click away, need the network, and the watercolor grid must render
// exactly as before for anyone who never touches the control.
import React from "react";
import { useTranslation } from "react-i18next";
import { getAllAvailableArtworks, landmarkTitleFor } from "../lib/aiWatercolorGenerator.mjs";
import { getLocalizedCity } from "../lib/placeLocalization.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
import { readLandmarkStyle, saveLandmarkStyle } from "../lib/landmarkStyleState.mjs";
import { useRealLandmarks } from "./gallery-hooks/useRealLandmarks.mjs";
import { realPhotoTitle } from "../lib/realLandmarks.mjs";
const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";
export function GalleryCityTab({ activeCity, activeCountry, activeCode, onApplyWallpaper, onDownload, i18nLanguage, activeLat, activeLon, }) {
    const { t } = useTranslation();
    const localizedName = getLocalizedCity(activeCity, i18nLanguage);
    // Read from storage on mount rather than threading state through the modal: the
    // tab is the only consumer, and a persisted read means the control is already
    // correct on the first render after a reload.
    const [style, setStyle] = React.useState(readLandmarkStyle);
    const { photos, status, retry } = useRealLandmarks({
        isActive: style === "real",
        city: activeCity,
        ...(activeCountry ? { country: activeCountry } : {}),
        ...(typeof activeLat === "number" ? { lat: activeLat } : {}),
        ...(typeof activeLon === "number" ? { lon: activeLon } : {}),
    });
    const chooseStyle = (next) => {
        // saveLandmarkStyle returns false for an unknown value and writes nothing;
        // the tab still switches in memory so the control cannot get stuck.
        saveLandmarkStyle(next);
        setStyle(next);
    };
    const styleOptions = [
        { id: "watercolor", label: t("landmark_style_watercolor", "Watercolor"), icon: "🎨" },
        { id: "real", label: t("landmark_style_real", "Real Photos"), icon: "📷" },
    ];
    return (_jsxs("div", { className: "space-y-4", children: [_jsx("p", { className: "text-xs text-white/70", children: style === "real"
                    ? t("city_gallery_desc_real", "Real photographs of the landmarks around {{city}}, from Wikimedia Commons.", { city: localizedName })
                    : t("city_gallery_desc", "Authentic watercolor paintings and scenic backdrops matching the current atmospheric conditions in {{city}}.", { city: localizedName }) }), _jsx("div", { role: "tablist", "aria-label": t("landmark_style_label", "Landmark art style"), className: "flex gap-2", children: styleOptions.map((option) => (_jsxs("button", { type: "button", role: "tab", "aria-selected": style === option.id, id: `landmark-style-${option.id}`, onClick: () => chooseStyle(option.id), className: `flex-1 py-1.5 px-3 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${style === option.id
                        ? "bg-white/20 text-white"
                        : "bg-white/5 text-white/60 hover:text-white"}`, children: [_jsx("span", { "aria-hidden": "true", children: option.icon }), _jsx("span", { children: option.label })] }, option.id))) }), style === "watercolor" ? (_jsx(WatercolorGrid, { artworks: getAllAvailableArtworks(activeCity, activeCode), localizedName: localizedName, onApplyWallpaper: onApplyWallpaper, onDownload: onDownload })) : (_jsx(RealPhotoGrid, { photos: photos, status: status, onRetry: retry, onApplyWallpaper: onApplyWallpaper, onDownload: onDownload, localizedName: localizedName }))] }));
}
/** The original markup, unchanged, moved into its own component so the two views
 *  cannot drift from one another's card shape. */
function WatercolorGrid({ artworks, localizedName, onApplyWallpaper, onDownload, }) {
    const { t } = useTranslation();
    const fallbackUrl = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
    return (_jsx("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5", role: "list", "aria-label": t("curated_landmarks_label", "Curated Landmark Wallpapers"), children: artworks.map((url, idx) => {
            const title = landmarkTitleFor(url) ?? `${localizedName} #${idx + 1}`;
            const cdnUrl = resolveAssetUrl(url);
            const pictureSources = getPictureSources(url);
            return (_jsxs("div", { role: "listitem", className: "group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col", children: [_jsxs("div", { className: "relative aspect-video w-full overflow-hidden bg-zinc-800", children: [_jsxs("picture", { children: [pictureSources.map((source, si) => (_jsx("source", { srcSet: source.srcSet, type: source.type }, si))), _jsx("img", { src: cdnUrl, alt: title, className: "w-full h-full object-cover group-hover:scale-105 transition-transform duration-500", loading: "lazy", onError: (e) => {
                                            const target = e.currentTarget;
                                            if (!target.src.includes("/backgrounds/vibrant/")) {
                                                target.src = fallbackUrl;
                                            }
                                        } })] }), _jsx("div", { className: "absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80", "aria-hidden": "true" }), _jsx("div", { className: "absolute bottom-2 left-2 right-2", children: _jsx("h4", { className: "text-xs font-bold text-white drop-shadow-md", children: title }) })] }), _jsxs("div", { className: "p-2.5 flex items-center gap-2 bg-black/50 mt-auto", children: [_jsx("button", { type: "button", onClick: () => onApplyWallpaper(url), className: "flex-1 py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer", "aria-label": t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", { title }), children: t("btn_apply_wallpaper", "Apply") }), _jsxs("button", { type: "button", onClick: () => onDownload(url), className: "p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs transition cursor-pointer", "aria-label": t("download_aria", "Download {{title}}", { title }), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCE5" }), _jsx("span", { className: "sr-only", children: t("download", "Download") })] })] })] }, `${url}-${idx}`));
        }) }));
}
function RealPhotoGrid({ photos, status, onRetry, onApplyWallpaper, onDownload, localizedName, }) {
    const { t } = useTranslation();
    if (status === "loading" || status === "idle") {
        return (_jsxs("div", { role: "status", "aria-live": "polite", className: "flex flex-col items-center gap-2 py-4", children: [_jsx("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full", "aria-hidden": "true", children: [0, 1, 2, 3].map((i) => (_jsx("div", { className: "aspect-video rounded-2xl bg-white/5 border border-white/10 animate-pulse" }, i))) }), _jsx("span", { className: "text-xs text-white/60", children: t("real_photos_loading", "Finding real photos of this city…") })] }));
    }
    if (status === "failed") {
        return (_jsxs("div", { role: "alert", className: "rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3 items-center text-center", children: [_jsx("p", { className: "text-xs text-white/70", children: t("real_photos_failed", "Could not reach the photo library. Check your connection and try again.") }), _jsx("button", { type: "button", onClick: onRetry, className: "py-1.5 px-4 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer", children: t("real_photos_retry", "Try again") })] }));
    }
    if (photos.length === 0) {
        return (_jsxs("div", { role: "status", className: "rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3 items-center text-center", children: [_jsx("p", { className: "text-xs text-white/70", children: t("real_photos_empty", "No real photographs were found for {{city}}. Try the watercolor view.", { city: localizedName }) }), _jsx("button", { type: "button", onClick: onRetry, className: "py-1.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white/80 transition cursor-pointer", children: t("real_photos_retry", "Try again") })] }));
    }
    return (_jsxs("div", { className: "space-y-3", children: [_jsx("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5", role: "list", "aria-label": t("real_landmarks_label", "Real landmark photographs"), children: photos.map((photo, idx) => {
                    // The card renders the ~800px thumbnail; Apply and Download use the full
                    // file. A wallpaper built from a thumbnail is a blurred wallpaper.
                    const title = realPhotoTitle(photo.fileTitle) || `${localizedName} #${idx + 1}`;
                    const credit = photo.artist
                        ? t("photo_credit", "Photo by {{author}}", { author: photo.artist })
                        : t("photo_credit_unknown", "Photo from Wikimedia Commons");
                    return (_jsxs("div", { role: "listitem", className: "group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col", children: [_jsxs("div", { className: "relative aspect-video w-full overflow-hidden bg-zinc-800", children: [_jsx("img", { src: photo.thumbUrl, alt: title, className: "w-full h-full object-cover group-hover:scale-105 transition-transform duration-500", loading: "lazy" }), _jsx("div", { className: "absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80", "aria-hidden": "true" }), _jsxs("div", { className: "absolute bottom-2 left-2 right-2", children: [_jsx("h4", { className: "text-xs font-bold text-white drop-shadow-md", children: title }), _jsxs("p", { className: "text-[10px] text-white/70 leading-tight mt-0.5", children: [_jsx("a", { href: photo.pageUrl, target: "_blank", rel: "noopener noreferrer", className: "underline decoration-white/30 hover:decoration-white", children: credit }), photo.license ? (_jsx("span", { className: "ml-1 rounded bg-black/50 px-1 py-0.5", children: photo.license })) : null] })] })] }), _jsxs("div", { className: "p-2.5 flex items-center gap-2 bg-black/50 mt-auto", children: [_jsx("button", { type: "button", onClick: () => onApplyWallpaper(photo), className: "flex-1 py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer", "aria-label": t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", { title }), children: t("btn_apply_wallpaper", "Apply") }), _jsxs("button", { type: "button", onClick: () => onDownload(photo), className: "p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs transition cursor-pointer", "aria-label": t("download_aria", "Download {{title}}", { title }), children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCE5" }), _jsx("span", { className: "sr-only", children: t("download", "Download") })] })] })] }, `${photo.url}-${idx}`));
                }) }), _jsx("p", { className: "text-[10px] text-white/50", children: t("real_photos_attribution", "Photographs are from Wikimedia Commons and remain under their own licenses.") })] }));
}
export default GalleryCityTab;
