// src/components/WeatherWallpaper.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "@/lib/saveWallpaper";
import type { Place } from "@/lib/weather";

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

  const activeArtworkUrl =
    customBgUrl ||
    (place?.name?.toLowerCase().includes("ratchaburi")
      ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
      : "/backgrounds/vibrant/bangkok_sunny.jpg");

  const handleSaveWallpaper = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await saveWallpaperToDownloads(activeArtworkUrl, `${place.name}-wallpaper.jpg`);
      alert(t("wallpaper_saved_success", "Wallpaper saved to your downloads!"));
    } catch {
      window.open(activeArtworkUrl, "_blank");
    }
  };

  return (
    <div
      onClick={onOpenGallery}
      className="group relative overflow-hidden rounded-3xl p-3 border transition-all cursor-pointer shadow-lg hover:border-amber-400/60 bg-black/35 border-white/15 backdrop-blur-md shadow-xl"
    >
      <div className="relative h-36 sm:h-40 w-full overflow-hidden rounded-2xl">
        <img
          src={activeArtworkUrl}
          alt={place.name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/backgrounds/vibrant/bangkok_sunny.jpg";
          }}
        />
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
