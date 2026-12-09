// src/components/GalleryCityTab.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getAllAvailableArtworks, landmarkTitleFor } from "@/lib/aiWatercolorGenerator";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import type { Place } from "@/lib/weather";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

interface GalleryCityTabProps {
  activeCity: string;
  activeCountry: string;
  activeCode: number;
  onApplyWallpaper: (url: string) => void;
  onDownload: (url: string, title: string) => void;
  i18nLanguage: string;
}

export function GalleryCityTab({
  activeCity,
  activeCountry,
  activeCode,
  onApplyWallpaper,
  onDownload,
  i18nLanguage,
}: GalleryCityTabProps) {
  const { t } = useTranslation();
  const cityArtworks = getAllAvailableArtworks(activeCity, activeCode);

  return (
    <div
      className="space-y-4"
      role="list"
      aria-label={t("curated_landmarks_label", "Curated Landmark Wallpapers")}
    >
      <p className="text-xs text-white/70">
        {t(
          "city_gallery_desc",
          "Authentic watercolor paintings and scenic backdrops matching the current atmospheric conditions in {{city}}.",
          { city: getLocalizedCity(activeCity, i18nLanguage) },
        )}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {cityArtworks.map((url, idx) => {
          const title =
            landmarkTitleFor(url) ?? `${getLocalizedCity(activeCity, i18nLanguage)} #${idx + 1}`;
          const cdnUrl = resolveAssetUrl(url);
          const pictureSources = getPictureSources(url);
          const fallbackUrl = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
          return (
            <div
              key={`${url}-${idx}`}
              role="listitem"
              className="group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-800">
                <picture>
                  {pictureSources.map((source, si) => (
                    <source key={si} srcSet={source.srcSet} type={source.type} />
                  ))}
                  <img
                    src={cdnUrl}
                    alt={title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes("/backgrounds/vibrant/")) {
                        target.src = fallbackUrl;
                      }
                    }}
                  />
                </picture>
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80"
                  aria-hidden="true"
                />
                <div className="absolute bottom-2 left-2 right-2">
                  <h4 className="text-xs font-bold text-white drop-shadow-md">{title}</h4>
                </div>
              </div>

              <div className="p-2.5 flex items-center gap-2 bg-black/50 mt-auto">
                <button
                  type="button"
                  onClick={() => onApplyWallpaper(url)}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer"
                  aria-label={t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", { title })}
                >
                  {t("btn_apply_wallpaper", "Apply")}
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(url, title)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs transition cursor-pointer"
                  aria-label={t("download_aria", "Download {{title}}", { title })}
                >
                  <span aria-hidden="true">📥</span>
                  <span className="sr-only">{t("download", "Download")}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GalleryCityTab;
