// verification/wallpaper-2026-12-21/fixtures/wallpaper-legacy.tsx
//
// NEGATIVE CONTROL — the pre-item-4 wallpaper card, frozen.
//
// This is src/components/WeatherWallpaper.tsx as it stood in the ROOT tree on
// 2026-12-21 (copied from `My weather pal/src/components/WeatherWallpaper.tsx`,
// i.e. the version Lovable's Preview actually builds), before item 4:
//   - SIZE_CONFIG gave the artwork row fixed Tailwind heights (h-24 / h-36 / h-48
//     with sm: variants), so the "wallpaper" was a 96 / 144 / 192 px band.
//   - The size was `useState("medium")` — component-local, reset on every mount.
//   - There was no Remove control: undoing an applied wallpaper meant
//     AppMenu → Clear Cache, which also drops the forecast cache and map tiles.
//   - Nothing told the user whether the applied art was covering the screen.
//
// The harness runs its item-4 assertions against this copy too and REQUIRES them
// to fail here. An assertion that passes against both the fixed and the broken
// implementation proves nothing (same rule as i18n.test.ts's sabotage section).
//
// Deliberately a copy rather than a git ref, so the control survives refactors of
// the real component and cannot expire the way a HEAD-keyed control did
// (VERIFY_ROOT.bat stage 6 — see Fixed/VERIFY_STEPS_2026-12-09.md).
//
// Imports are INLINED: this fixture compiles with tsconfig.wallpaper.json, which
// has no `paths` mapping and has rootDir = fixtures, so `@/lib/...` or a relative
// import into src/ would both fail. Only what the DOM shape depends on is
// reproduced, and it is reproduced faithfully.

import React, { useState } from "react";
import { useTranslation } from "react-i18next";

type WallpaperSize = "small" | "medium" | "large";

const SIZE_CONFIG: Record<WallpaperSize, { height: string; labelKey: string; fallback: string }> = {
  small: { height: "h-24 sm:h-28", labelKey: "size_small", fallback: "S" },
  medium: { height: "h-36 sm:h-40", labelKey: "size_medium", fallback: "M" },
  large: { height: "h-48 sm:h-56", labelKey: "size_large", fallback: "L" },
};

const SIZES: WallpaperSize[] = ["small", "medium", "large"];

// ---- inlined helpers (faithful to the real ones, minimal) ------------------
function cn(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const CARD_CLASSES = {
  overlay: "bg-black/50 border border-white/20 backdrop-blur-md",
  overlayStrong: "bg-black/60 border border-white/20 backdrop-blur-md",
  text: "text-white",
  accent: "text-amber-300",
  card: "rounded-3xl backdrop-blur-md border shadow-xl bg-black/35 border-white/15",
};

// cardVariants.wallpaper("glass-dark") from lib/cardUtils.ts, expanded.
function cardVariantsLegacy(): string {
  return cn(
    "rounded-3xl p-3 border transition-all shadow-lg hover:border-amber-400/60",
    CARD_CLASSES.card,
  );
}

function resolveAssetUrlLegacy(path: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path;
  return path.startsWith("/") ? path : `/${path}`;
}

interface LegacyProps {
  place: { name: string };
  weather: { current: { code: number } };
  conditionLabel: string;
  customBgUrl?: string | null;
  onOpenGallery: () => void;
}

export function WeatherWallpaperLegacy({
  place,
  conditionLabel,
  customBgUrl,
  onOpenGallery,
}: LegacyProps) {
  const { t } = useTranslation();
  const [wallpaperSize, setWallpaperSize] = useState<WallpaperSize>("medium");

  const baseArtworkUrl = customBgUrl || "/backgrounds/vibrant/bangkok_sunny.jpg";

  return (
    <div
      onClick={onOpenGallery}
      className={cn(
        "group cursor-pointer transition-all hover:border-amber-400/60",
        cardVariantsLegacy(),
      )}
    >
      <div
        role="toolbar"
        aria-label={t("wallpaper_controls_aria", "Wallpaper controls")}
        onClick={(e) => e.stopPropagation()}
        className="mb-2 flex flex-wrap items-center justify-between gap-2"
      >
        <div
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white",
            CARD_CLASSES.overlay,
          )}
        >
          <span aria-hidden="true">🎨</span>
          <span>{t("active_wallpaper", "Atmospheric Wallpaper")}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <label
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-white",
              CARD_CLASSES.overlay,
            )}
          >
            <span className="text-white/70">{t("size_label", "Size")}</span>
            <select
              value={wallpaperSize}
              onChange={(e) => setWallpaperSize(e.target.value as WallpaperSize)}
              className="text-white [&>option]:text-zinc-900"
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
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-medium text-white",
              CARD_CLASSES.overlayStrong,
            )}
          >
            <span aria-hidden="true">💾</span>
          </button>
        </div>
      </div>

      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl",
          SIZE_CONFIG[wallpaperSize].height,
        )}
      >
        <img
          src={resolveAssetUrlLegacy(baseArtworkUrl)}
          alt={place.name}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
        <span className={cn("text-xs font-medium truncate", CARD_CLASSES.text)}>
          {place.name} • {conditionLabel}
        </span>
        <span
          className={cn(
            "flex items-center gap-1 text-[11px] font-semibold shrink-0",
            CARD_CLASSES.accent,
          )}
        >
          <span>{t("explore_art", "AI Gallery")}</span>
        </span>
      </div>
    </div>
  );
}

export default WeatherWallpaperLegacy;
