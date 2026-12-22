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

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveWallpaperToDownloads } from "@/lib/saveWallpaper";
import type { Place } from "@/lib/weather";
import { cardVariants, getCardClasses, cn, type CardStyleKey } from "@/lib/cardUtils";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";
import { removeCustomWallpaper } from "@/lib/wallpaperStorage";
import {
  DEFAULT_WALLPAPER_PREVIEW_SIZE,
  WALLPAPER_PREVIEW_SIZES,
  normalizeWallpaperPreviewSize,
  readWallpaperPreviewSize,
  setWallpaperPreviewSize,
  type WallpaperPreviewSize,
} from "@/lib/wallpaperState";
import { logWarn } from "@/lib/errorHandling";

/**
 * Preview height per size. The class is defined in src/styles.css (see the header
 * note); the i18n key is the <option> label.
 */
const PREVIEW_CONFIG: Record<WallpaperPreviewSize, { className: string; labelKey: string }> = {
  compact: { className: "wp-preview-compact", labelKey: "wallpaper_preview_compact" },
  tall: { className: "wp-preview-tall", labelKey: "wallpaper_preview_tall" },
  full: { className: "wp-preview-full", labelKey: "wallpaper_preview_full" },
};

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
  /**
   * Item 4: true when the applied wallpaper is actually painting the screen.
   * Decided by wallpaperBackdropVisible() in src/routes/index.tsx, which owns the
   * sky preference — this component must not read `weather:sky-theme` itself, or
   * two files would each decide whether the wallpaper is visible and could
   * disagree (which is exactly what they did before: the gradient said one thing
   * in getSkyBackgroundStyle() and the JSX layer said another).
   */
  wallpaperOnScreen?: boolean;
}

export function WeatherWallpaper({
  place,
  conditionLabel,
  customBgUrl,
  onOpenGallery,
  cardStyle = "glass-dark",
  wallpaperOnScreen = true,
}: WeatherWallpaperProps) {
  const { t } = useTranslation();

  // Read once on mount. Nothing else in the app writes this key — the picker below
  // is the only producer — so there is no event to subscribe to.
  const [previewSize, setPreviewSize] = useState<WallpaperPreviewSize>(() =>
    readWallpaperPreviewSize("WeatherWallpaper"),
  );
  const [removing, setRemoving] = useState(false);

  const classes = getCardClasses(cardStyle);

  // `customBgUrl` is the applied wallpaper; the bundled city image is a preview of
  // the city's default art when nothing has been applied.
  const applied = Boolean(customBgUrl);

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

  const handleSizeChange = (raw: string) => {
    // setWallpaperPreviewSize returns null for anything outside the allow-list. The
    // <select> can only produce its own option values, but the old code cast
    // e.target.value straight to the union and stored it; an extension or autofill
    // can fire a change event with any string.
    const stored = setWallpaperPreviewSize(normalizeWallpaperPreviewSize(raw), "WeatherWallpaper");
    if (stored === null) return;
    setPreviewSize(stored);
  };

  const handleRemoveWallpaper = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (removing) return;
    setRemoving(true);
    try {
      await removeCustomWallpaper(place.name);
      // No local state to clear: routes/index.tsx already listens for
      // "weather:custom-bg-change", and removeCustomWallpaper dispatches it with
      // url: null. The page drops customBgUrl and this card re-renders on the
      // default city art, so the strip and the full-screen backdrop go back
      // together.
    } catch (err) {
      logWarn("WeatherWallpaper:remove", "could not remove the applied wallpaper", { error: err });
    } finally {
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
    <div className="-mx-4 -mr-5">
      <div
        onClick={onOpenGallery}
        // cardVariants.wallpaper is still the theme shell (radius, blur, border, tint,
        // shadow for whichever Card Appearance is chosen). The trailing overrides are
        // item 1: below `sm` the shell loses its rounding and its 12px padding,
        // because a rounded, padded, bordered box is precisely what made the wallpaper
        // read as "a card" instead of as the screen. tailwind-merge resolves those
        // against the variant's rounded-3xl / p-3 in the same utility group.
        className={cn(
          "group cursor-pointer transition-all hover:border-amber-400/60",
          cardVariants.wallpaper(cardStyle),
          "rounded-none sm:rounded-3xl p-0 sm:p-3",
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
          className="mb-2 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-3"
        >
          <div
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white",
              classes.overlay,
            )}
          >
            <span aria-hidden="true">🎨</span>
            <span>
              {applied
                ? t("active_wallpaper", "Atmospheric Wallpaper")
                : t("wallpaper_preview_label", "Wallpaper preview")}
            </span>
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
                aria-label={t("wallpaper_size_aria", "Wallpaper size")}
                value={previewSize}
                onChange={(e) => handleSizeChange(e.target.value)}
                className={cn(
                  "touch-tiny bg-transparent border-none outline-none text-[11px] font-semibold cursor-pointer",
                  // The option list a browser draws for a <select> is its own
                  // white menu, so the option text has to be dark or the choices
                  // are white-on-white. The closed control keeps its white text.
                  "text-white [&>option]:text-zinc-900",
                )}
              >
                {WALLPAPER_PREVIEW_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {t(PREVIEW_CONFIG[size].labelKey, size)}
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

            {/* Rendered only when something is applied. A ✕ on the default preview
                would be a button that does nothing — the dead-listener defect class
                this project has hit three times. */}
            {applied ? (
              <button
                type="button"
                onClick={handleRemoveWallpaper}
                disabled={removing}
                className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-medium text-white transition active:scale-95 cursor-pointer hover:bg-black/80 disabled:opacity-60",
                  classes.overlayStrong,
                )}
                title={t("btn_remove_wallpaper", "Remove")}
              >
                <span aria-hidden="true">✕</span>
                <span className="hidden sm:inline ml-1">{t("btn_remove_wallpaper", "Remove")}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Artwork row — full-bleed, viewport-relative height (.wp-preview-*). */}
        <div className={cn("relative w-full overflow-hidden", preview.className)}>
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

          {/* Item 4's visible answer: the applied art also covers the whole screen
              behind every other card on this page (.app-wallpaper). The user could
              not tell that before, which is what "not full-screen" meant. */}
          {applied && wallpaperOnScreen ? (
            <span
              className={cn(
                "absolute top-2.5 right-2.5 px-2 py-1 rounded-full text-[10px] font-semibold text-white",
                classes.overlay,
              )}
            >
              {t("wallpaper_full_screen", "Full screen")}
            </span>
          ) : null}

          {/* An explicit Sky Theme wins over a wallpaper. Without this line the card
              advertised "Atmospheric Wallpaper" while the page painted a gradient. */}
          {applied && !wallpaperOnScreen ? (
            <p
              className={cn(
                "absolute left-2.5 right-2.5 bottom-2.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium leading-snug text-white",
                classes.overlay,
              )}
            >
              {t(
                "wallpaper_hidden_by_sky",
                "Your Sky Background choice is covering the wallpaper. Set it to Auto to see the wallpaper full screen.",
              )}
            </p>
          ) : null}
        </div>

        {/* Caption row — city + condition on the left, the gallery affordance on
            the right. Nothing is painted over the artwork any more, so a size
            change cannot cover a label and a label cannot cover a control.

            ITEM 5 (2026-12-21): the label was t("explore_art") = "AI Gallery", while
            the same feature was "Art Gallery" on the quick-action tile and in AppMenu,
            "Watercolor Gallery" in the footer, "Atmospheric Art Studio" in the modal
            header and "Art Gallery" on the /gallery page — five names for one thing,
            which is half of why item 5 reads as "two different AI Galleries". The chip
            now says art_gallery ("Art Gallery"), the name the menu and the tile
            already used. The affordance itself is unchanged: the whole strip is the
            tap target and the modal it opens is now the same gallery body as the page. */}
        <div className="mt-2 flex items-center justify-between gap-2 px-4 sm:px-3.5">
          <span className={cn("text-xs font-medium truncate", classes.text)}>
            {place.name} • {conditionLabel}
          </span>
          <span
            className={cn(
              "flex items-center gap-1 text-[11px] font-semibold shrink-0 transition-transform group-hover:translate-x-0.5",
              classes.accent,
            )}
          >
            <span>{t("art_gallery", "Art Gallery")}</span>
            <span aria-hidden="true">→</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export default WeatherWallpaper;
