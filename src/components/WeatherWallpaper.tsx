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

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "@/lib/saveWallpaper";
import type { Place } from "@/lib/weather";
import { getCardClasses, cardVariants, cn, type CardStyleKey } from "@/lib/cardUtils";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";

type WallpaperSize = "small" | "medium" | "large";

interface WeatherWallpaperProps {
  place: Place;
  weather: {
    current: {
      code: number;
    };
  };
  conditionLabel: string;
  customBgUrl?: string | null | undefined;
  onOpenGallery: () => void;
  /** Card theme key from useWeatherView. Defaults to the app default. */
  cardStyle?: CardStyleKey;
}

const SIZE_CONFIG: Record<WallpaperSize, { height: string; labelKey: string; fallback: string }> = {
  small: { height: "h-24 sm:h-28", labelKey: "size_small", fallback: "S" },
  medium: { height: "h-36 sm:h-40", labelKey: "size_medium", fallback: "M" },
  large: { height: "h-48 sm:h-56", labelKey: "size_large", fallback: "L" },
};

const SIZES: WallpaperSize[] = ["small", "medium", "large"];

export function WeatherWallpaper({
  place,
  weather,
  conditionLabel,
  customBgUrl,
  onOpenGallery,
  cardStyle = "glass-dark",
}: WeatherWallpaperProps) {
  const { t } = useTranslation();
  const [wallpaperSize, setWallpaperSize] = useState<WallpaperSize>("medium");

  const classes = getCardClasses(cardStyle);

  const baseArtworkUrl =
    customBgUrl ||
    (place?.name?.toLowerCase().includes("ratchaburi")
      ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
      : "/backgrounds/vibrant/bangkok_sunny.jpg");

  const activeArtworkUrl = resolveAssetUrl(baseArtworkUrl);
  const pictureSources = getPictureSources(baseArtworkUrl);

  const handleSaveWallpaper = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await saveWallpaperToDownloads(baseArtworkUrl, `${place.name}-wallpaper.jpg`);
      alert(t("wallpaper_saved_success", "Wallpaper saved to your downloads!"));
    } catch {
      window.open(baseArtworkUrl, "_blank");
    }
  };

  return (
    <div
      onClick={onOpenGallery}
      className={cn(
        "group cursor-pointer transition-all hover:border-amber-400/60",
        cardVariants.wallpaper(cardStyle),
      )}
    >
      {/* Toolbar row — fixed height, outside the image, so it can never sit on
          the city/condition text again.

          stopPropagation: the whole card has onClick={onOpenGallery}, so every
          control inside it used to bubble into that handler too. Saving the
          wallpaper was already protected (handleSaveWallpaper stops propagation);
          the Size dropdown was not, so clicking it opened the Art Studio modal on
          top of the card and the size list vanished with it. Measured 2026-12-12 in
          Fixed/verification/group-c/group-c-main.check.mjs: one click on the toolbar
          <select> produced 1 onOpenGallery call. */}
      <div
        role="toolbar"
        aria-label={t("wallpaper_controls_aria", "Wallpaper controls")}
        onClick={(e) => e.stopPropagation()}
        className="mb-2 flex flex-wrap items-center justify-between gap-2"
      >
        <div
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white",
            classes.overlay,
          )}
        >
          <span aria-hidden="true">🎨</span>
          <span>{t("active_wallpaper", "Atmospheric Wallpaper")}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <label
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-white",
              classes.overlay,
            )}
          >
            <span className="text-white/70">{t("size_label", "Size")}</span>
            <select
              value={wallpaperSize}
              onChange={(e) => setWallpaperSize(e.target.value as WallpaperSize)}
              className={cn(
                "touch-tiny bg-transparent border-none outline-none text-[11px] font-semibold cursor-pointer",
                // The option list a browser draws for a <select> is its own
                // white menu, so the option text has to be dark or the choices
                // are white-on-white. The closed control keeps its white text.
                "text-white [&>option]:text-zinc-900",
              )}
            >
              {SIZES.map((size) => (
                <option key={size} value={size}>
                  {t(SIZE_CONFIG[size].labelKey, SIZE_CONFIG[size].fallback)}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleSaveWallpaper}
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-medium text-white transition active:scale-95 cursor-pointer hover:bg-black/80",
              classes.overlayStrong,
            )}
            title={t("save_wallpaper", "Save Wallpaper")}
          >
            <span aria-hidden="true">💾</span>
            <span className="hidden sm:inline ml-1">{t("save", "Save")}</span>
          </button>
        </div>
      </div>

      {/* Artwork row. */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl",
          SIZE_CONFIG[wallpaperSize].height,
        )}
      >
        <picture>
          {pictureSources.map((source, index) => (
            <source key={index} srcSet={source.srcSet} type={source.type} />
          ))}
          <img
            src={activeArtworkUrl}
            alt={place.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            onError={(e) => {
              (e.target as HTMLImageElement).src = resolveAssetUrl(
                "/backgrounds/vibrant/bangkok_sunny.jpg",
              );
            }}
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
        />
      </div>

      {/* Caption row — city + condition on the left, the gallery affordance on
          the right. Nothing is painted over the artwork any more, so a size
          change cannot cover a label and a label cannot cover a control. */}
      <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
        <span className={cn("text-xs font-medium truncate", classes.text)}>
          {place.name} • {conditionLabel}
        </span>
        <span
          className={cn(
            "flex items-center gap-1 text-[11px] font-semibold shrink-0 transition-transform group-hover:translate-x-0.5",
            classes.accent,
          )}
        >
          <span>{t("explore_art", "AI Gallery")}</span>
          <span aria-hidden="true">→</span>
        </span>
      </div>
    </div>
  );
}

export default WeatherWallpaper;
