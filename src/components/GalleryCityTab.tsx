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
import { getAllAvailableArtworks, landmarkTitleFor } from "@/lib/aiWatercolorGenerator";
import { getLocalizedCity } from "@/lib/placeLocalization";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";
import { readLandmarkStyle, saveLandmarkStyle } from "@/lib/landmarkStyleState";
import type { LandmarkStyle } from "@/lib/landmarkStyleState";
import { useRealLandmarks } from "./gallery-hooks/useRealLandmarks";
import { realPhotoTitle } from "@/lib/realLandmarks";
import type { RealLandmarkPhoto } from "@/lib/realLandmarks";

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

interface GalleryCityTabProps {
  activeCity: string;
  activeCountry: string;
  activeCode: number;
  /** The caller chooses what to do with the full photo record (including
   *  attribution metadata). Watercolor cards pass a string URL, real photos
   *  pass the RealLandmarkPhoto record (with artist/license/pageUrl). */
  onApplyWallpaper: (photo: string | RealLandmarkPhoto) => void;
  /** Called with the photo record so the downloader can include attribution. */
  onDownload: (photo: string | RealLandmarkPhoto) => void;
  i18nLanguage: string;
  /** Present when the app knows where the city is; enables Commons' geosearch.
   *  Spelled `number | undefined` (not `?: number`) because the project sets
   *  exactOptionalPropertyTypes — a caller forwarding possibly-undefined values
   *  would otherwise be a type error. */
  activeLat?: number | undefined;
  activeLon?: number | undefined;
}

export function GalleryCityTab({
  activeCity,
  activeCountry,
  activeCode,
  onApplyWallpaper,
  onDownload,
  i18nLanguage,
  activeLat,
  activeLon,
}: GalleryCityTabProps) {
  const { t } = useTranslation();
  const localizedName = getLocalizedCity(activeCity, i18nLanguage);

  // Read from storage on mount rather than threading state through the modal: the
  // tab is the only consumer, and a persisted read means the control is already
  // correct on the first render after a reload.
  const [style, setStyle] = React.useState<LandmarkStyle>(readLandmarkStyle);

  const { photos, status, retry } = useRealLandmarks({
    isActive: style === "real",
    city: activeCity,
    ...(activeCountry ? { country: activeCountry } : {}),
    ...(typeof activeLat === "number" ? { lat: activeLat } : {}),
    ...(typeof activeLon === "number" ? { lon: activeLon } : {}),
  });

  const chooseStyle = (next: LandmarkStyle) => {
    // saveLandmarkStyle returns false for an unknown value and writes nothing;
    // the tab still switches in memory so the control cannot get stuck.
    saveLandmarkStyle(next);
    setStyle(next);
  };

  const styleOptions: { id: LandmarkStyle; label: string; icon: string }[] = [
    { id: "watercolor", label: t("landmark_style_watercolor", "Watercolor"), icon: "🎨" },
    { id: "real", label: t("landmark_style_real", "Real Photos"), icon: "📷" },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/70">
        {style === "real"
          ? t(
              "city_gallery_desc_real",
              "Real photographs of the landmarks around {{city}}, from Wikimedia Commons.",
              { city: localizedName },
            )
          : t(
              "city_gallery_desc",
              "Authentic watercolor paintings and scenic backdrops matching the current atmospheric conditions in {{city}}.",
              { city: localizedName },
            )}
      </p>

      {/* The tab's own sub-tabs. Deliberately NOT a fourth gallery tab. */}
      <div
        role="tablist"
        aria-label={t("landmark_style_label", "Landmark art style")}
        className="flex gap-2"
      >
        {styleOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={style === option.id}
            id={`landmark-style-${option.id}`}
            onClick={() => chooseStyle(option.id)}
            className={`flex-1 py-1.5 px-3 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              style === option.id
                ? "bg-white/20 text-white"
                : "bg-white/5 text-white/60 hover:text-white"
            }`}
          >
            <span aria-hidden="true">{option.icon}</span>
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      {style === "watercolor" ? (
        <WatercolorGrid
          artworks={getAllAvailableArtworks(activeCity, activeCode)}
          localizedName={localizedName}
          onApplyWallpaper={onApplyWallpaper}
          onDownload={onDownload}
        />
      ) : (
        <RealPhotoGrid
          photos={photos}
          status={status}
          onRetry={retry}
          onApplyWallpaper={onApplyWallpaper}
          onDownload={onDownload}
          localizedName={localizedName}
        />
      )}
    </div>
  );
}

interface GridProps {
  localizedName: string;
  /** The parent passes a handler that accepts both string (watercolor) and
   *  RealLandmarkPhoto (real). Each grid calls it with whatever shape it has. */
  onApplyWallpaper: (photo: string | RealLandmarkPhoto) => void;
  onDownload: (photo: string | RealLandmarkPhoto) => void;
}

/** The original markup, unchanged, moved into its own component so the two views
 *  cannot drift from one another's card shape. */
function WatercolorGrid({
  artworks,
  localizedName,
  onApplyWallpaper,
  onDownload,
}: GridProps & { artworks: string[] }) {
  const { t } = useTranslation();
  const fallbackUrl = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
      role="list"
      aria-label={t("curated_landmarks_label", "Curated Landmark Wallpapers")}
    >
      {artworks.map((url, idx) => {
        const title = landmarkTitleFor(url) ?? `${localizedName} #${idx + 1}`;
        const cdnUrl = resolveAssetUrl(url);
        const pictureSources = getPictureSources(url);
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
                onClick={() => onDownload(url)}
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
  );
}

interface RealPhotoGridProps extends GridProps {
  photos: RealLandmarkPhoto[];
  status: "idle" | "loading" | "ready" | "failed";
  onRetry: () => void;
}

function RealPhotoGrid({
  photos,
  status,
  onRetry,
  onApplyWallpaper,
  onDownload,
  localizedName,
}: RealPhotoGridProps) {
  const { t } = useTranslation();

  if (status === "loading" || status === "idle") {
    return (
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="aspect-video rounded-2xl bg-white/5 border border-white/10 animate-pulse"
            />
          ))}
        </div>
        <span className="text-xs text-white/60">
          {t("real_photos_loading", "Finding real photos of this city…")}
        </span>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3 items-center text-center"
      >
        <p className="text-xs text-white/70">
          {t(
            "real_photos_failed",
            "Could not reach the photo library. Check your connection and try again.",
          )}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="py-1.5 px-4 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer"
        >
          {t("real_photos_retry", "Try again")}
        </button>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3 items-center text-center"
      >
        <p className="text-xs text-white/70">
          {t(
            "real_photos_empty",
            "No real photographs were found for {{city}}. Try the watercolor view.",
            { city: localizedName },
          )}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="py-1.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white/80 transition cursor-pointer"
        >
          {t("real_photos_retry", "Try again")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
        role="list"
        aria-label={t("real_landmarks_label", "Real landmark photographs")}
      >
        {photos.map((photo, idx) => {
          // The card renders the ~800px thumbnail; Apply and Download use the full
          // file. A wallpaper built from a thumbnail is a blurred wallpaper.
          const title = realPhotoTitle(photo.fileTitle) || `${localizedName} #${idx + 1}`;
          const credit = photo.artist
            ? t("photo_credit", "Photo by {{author}}", { author: photo.artist })
            : t("photo_credit_unknown", "Photo from Wikimedia Commons");
          return (
            <div
              key={`${photo.url}-${idx}`}
              role="listitem"
              className="group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-800">
                <img
                  src={photo.thumbUrl}
                  alt={title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80"
                  aria-hidden="true"
                />
                <div className="absolute bottom-2 left-2 right-2">
                  <h4 className="text-xs font-bold text-white drop-shadow-md">{title}</h4>
                  <p className="text-[10px] text-white/70 leading-tight mt-0.5">
                    {/* Text only, never dangerouslySetInnerHTML: Commons' metadata
                        is HTML authored by other people. */}
                    <a
                      href={photo.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-white/30 hover:decoration-white"
                    >
                      {credit}
                    </a>
                    {photo.license ? (
                      <span className="ml-1 rounded bg-black/50 px-1 py-0.5">{photo.license}</span>
                    ) : null}
                  </p>
                </div>
              </div>

              <div className="p-2.5 flex items-center gap-2 bg-black/50 mt-auto">
                <button
                  type="button"
                  onClick={() => onApplyWallpaper(photo)}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer"
                  aria-label={t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", { title })}
                >
                  {t("btn_apply_wallpaper", "Apply")}
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(photo)}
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

      <p className="text-[10px] text-white/50">
        {t(
          "real_photos_attribution",
          "Photographs are from Wikimedia Commons and remain under their own licenses.",
        )}
      </p>
    </div>
  );
}

export default GalleryCityTab;
