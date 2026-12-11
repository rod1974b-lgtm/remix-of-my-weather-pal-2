import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherWallpaper.tsx
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "../lib/saveWallpaper.mjs";
import { getCardClasses, cn } from "../lib/cardUtils.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
export function WeatherWallpaper({ place, weather, conditionLabel, customBgUrl, onOpenGallery }) {
  const { t } = useTranslation();
  const [wallpaperSize, setWallpaperSize] = useState("medium");
  const baseArtworkUrl =
    customBgUrl ||
    (place?.name?.toLowerCase().includes("ratchaburi")
      ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
      : "/backgrounds/vibrant/bangkok_sunny.jpg");
  const activeArtworkUrl = resolveAssetUrl(baseArtworkUrl);
  const pictureSources = getPictureSources(baseArtworkUrl);
  const sizeConfig = {
    small: { height: "h-24 sm:h-28", label: "S" },
    medium: { height: "h-36 sm:h-40", label: "M" },
    large: { height: "h-48 sm:h-56", label: "L" },
  };
  const handleSaveWallpaper = async (e) => {
    e.stopPropagation();
    try {
      await saveWallpaperToDownloads(baseArtworkUrl, `${place.name}-wallpaper.jpg`);
      alert(t("wallpaper_saved_success", "Wallpaper saved to your downloads!"));
    } catch {
      window.open(baseArtworkUrl, "_blank");
    }
  };
  return _jsx("div", {
    onClick: onOpenGallery,
    className: cn(
      "group relative overflow-hidden rounded-3xl p-3 border transition-all cursor-pointer shadow-lg hover:border-amber-400/60",
      getCardClasses("glass-dark").card,
    ),
    children: _jsxs("div", {
      className: `relative ${sizeConfig[wallpaperSize].height} w-full overflow-hidden rounded-2xl`,
      children: [
        _jsxs("picture", {
          children: [
            pictureSources.map((source, index) =>
              _jsx("source", { srcSet: source.srcSet, type: source.type }, index),
            ),
            _jsx("img", {
              src: activeArtworkUrl,
              alt: place.name,
              className:
                "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105",
              onError: (e) => {
                e.target.src = resolveAssetUrl("/backgrounds/vibrant/bangkok_sunny.jpg");
              },
            }),
          ],
        }),
        _jsx("div", {
          className: "absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent",
        }),
        _jsxs("div", {
          className:
            "absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 border border-white/20 backdrop-blur-md text-[11px] font-medium text-white shadow-xs",
          children: [
            _jsx("span", { children: "\uD83C\uDFA8" }),
            _jsx("span", { children: t("active_wallpaper", "Atmospheric Wallpaper") }),
          ],
        }),
        _jsxs("button", {
          type: "button",
          onClick: handleSaveWallpaper,
          className:
            "absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 backdrop-blur-md text-[11px] font-medium text-white transition active:scale-95 cursor-pointer shadow-sm flex items-center gap-1",
          title: t("save_wallpaper", "Save Wallpaper"),
          children: [
            _jsx("span", { children: "\uD83D\uDCBE" }),
            _jsx("span", { className: "hidden sm:inline", children: t("save", "Save") }),
          ],
        }),
        _jsxs("div", {
          className:
            "absolute bottom-2.5 left-2.5 flex items-center gap-1 bg-black/50 border border-white/20 backdrop-blur-md rounded-full px-2 py-1",
          children: [
            _jsx("span", {
              className: "text-[10px] text-white/70 font-medium",
              children: t("size_label", "Size"),
            }),
            _jsxs("select", {
              value: wallpaperSize,
              onChange: (e) => setWallpaperSize(e.target.value),
              className:
                "bg-transparent border-none outline-none text-[10px] text-white font-medium cursor-pointer",
              "aria-label": t("wallpaper_size_aria", "Wallpaper size"),
              children: [
                _jsx("option", { value: "small", children: t("size_small", "S") }),
                _jsx("option", { value: "medium", children: t("size_medium", "M") }),
                _jsx("option", { value: "large", children: t("size_large", "L") }),
              ],
            }),
          ],
        }),
        _jsxs("div", {
          className:
            "absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-xs text-white",
          children: [
            _jsxs("span", {
              className: "font-medium truncate drop-shadow-md",
              children: [place.name, " \u2022 ", conditionLabel],
            }),
            _jsxs("span", {
              className:
                "text-[11px] text-amber-300 font-semibold flex items-center gap-1 drop-shadow-md group-hover:translate-x-0.5 transition-transform",
              children: [
                _jsx("span", { children: t("explore_art", "AI Gallery") }),
                _jsx("span", { children: "\u2192" }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
export default WeatherWallpaper;
