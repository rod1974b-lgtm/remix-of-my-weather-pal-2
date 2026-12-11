// src/components/WeatherWallpaper.tsx
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "@/lib/saveWallpaper";
import type { Place } from "@/lib/weather";
import { getCardClasses, cn } from "@/lib/cardUtils";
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
}

export function WeatherWallpaper({
  place,
  weather,
  conditionLabel,
  customBgUrl,
  onOpenGallery,
}: WeatherWallpaperProps) {
  const { t } = useTranslation();
  const [wallpaperSize, setWallpaperSize] = useState<WallpaperSize>("medium");

  const baseArtworkUrl =
    customBgUrl ||
    (place?.name?.toLowerCase().includes("ratchaburi")
      ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
      : "/backgrounds/vibrant/bangkok_sunny.jpg");

  const activeArtworkUrl = resolveAssetUrl(baseArtworkUrl);
  const pictureSources = getPictureSources(baseArtworkUrl);

  const sizeConfig: Record<WallpaperSize, { height: string; label: string }> = {
    small: { height: "h-24 sm:h-28", label: "S" },
    medium: { height: "h-36 sm:h-40", label: "M" },
    large: { height: "h-48 sm:h-56", label: "L" },
  };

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
        "group relative overflow-hidden rounded-3xl p-3 border transition-all cursor-pointer shadow-lg hover:border-amber-400/60",
        getCardClasses("glass-dark").card,
      )}
    >
      <div
        className={`relative ${sizeConfig[wallpaperSize].height} w-full overflow-hidden rounded-2xl`}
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        {/* Top Left Badge */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 border border-white/20 backdrop-blur-md text-[11px] font-medium text-white shadow-xs">
          <span>🎨</span>
          <span>{t("active_wallpaper", "Atmospheric Wallpaper")}</span>
        </div>

        {/* Top Right Save Wallpaper Button */}
        <button
          type="button"
          onClick={handleSaveWallpaper}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 backdrop-blur-md text-[11px] font-medium text-white transition active:scale-95 cursor-pointer shadow-sm flex items-center gap-1"
          title={t("save_wallpaper", "Save Wallpaper")}
        >
          <span>💾</span>
          <span className="hidden sm:inline">{t("save", "Save")}</span>
        </button>

        {/* Size Selector - Bottom Left */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 bg-black/50 border border-white/20 backdrop-blur-md rounded-full px-2 py-1">
          <span className="text-[10px] text-white/70 font-medium">{t("size_label", "Size")}</span>
          <select
            value={wallpaperSize}
            onChange={(e) => setWallpaperSize(e.target.value as WallpaperSize)}
            className="bg-transparent border-none outline-none text-[10px] text-white font-medium cursor-pointer"
            aria-label={t("wallpaper_size_aria", "Wallpaper size")}
          >
            <option value="small">{t("size_small", "S")}</option>
            <option value="medium">{t("size_medium", "M")}</option>
            <option value="large">{t("size_large", "L")}</option>
          </select>
        </div>

        {/* Bottom Bar: Tap to open gallery */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-xs text-white">
          <span className="font-medium truncate drop-shadow-md">
            {place.name} • {conditionLabel}
          </span>
          <span className="text-[11px] text-amber-300 font-semibold flex items-center gap-1 drop-shadow-md group-hover:translate-x-0.5 transition-transform">
            <span>{t("explore_art", "AI Gallery")}</span>
            <span>→</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export default WeatherWallpaper;
