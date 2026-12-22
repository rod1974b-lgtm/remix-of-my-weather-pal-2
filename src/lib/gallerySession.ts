// src/lib/gallerySession.ts
//
// ITEM 5 (2026-12-21) — the selected tab of the ONE gallery.
//
// "AI Gallery" used to name two surfaces: routes/gallery.tsx (a light page, tabs
// "Curated" / "My Slots", no AI Studio) and components/AiGalleryModal.tsx (a dark
// modal, tabs "Landmarks" / "Saved Slots" / "AI Studio"). They are now the same
// body — components/GallerySurface.tsx — reached through two frames.
//
// WHAT THIS FILE OWNS
// One thing: which of the gallery's three tabs the user was last on. The wallpaper
// strip and the quick-action button open the gallery in place; the AppMenu and
// footer links navigate to /gallery. Without this, the page always reopened on
// "Landmarks" while the modal remembered the tab, so the same feature behaved
// differently depending on the door you came in through.
//
// WHY sessionStorage AND NOT A QUERY PARAMETER
// `/gallery?tab=slots` existed as a Link prop in earlier drafts of this codebase,
// but nothing in src/ ever read a search parameter in routes/gallery.tsx, and the
// route registers no search-param schema — so the router neither validates nor
// exposes it. A link that looks like deep-linking and does nothing is worse than no
// link. `weather:gallery-tab` is written by setGalleryTab() at the moment the tab
// changes and read once when the gallery mounts.
//
// WHAT IS DELIBERATELY NOT HERE
// No city. The gallery's city comes from loadLastPlace() (src/lib/weather.ts), which
// routes/index.tsx already writes on every city change — the single owner. Adding a
// second copy of "which city" here would be a second source of truth, which is the
// defect class this project keeps having to unwind (see the slots ladder, the card
// style key, the applied-wallpaper keys). Applied wallpapers and saved slots stay in
// wallpaperStorage.ts / IndexedDB; artwork choices stay in aiWatercolorGenerator.ts.
//
// Every function is a no-op when `window` is undefined, because TanStack Start runs
// route code on the server too.

import { logWarn } from "@/lib/errorHandling";

/** The only storage key this file touches. */
export const GALLERY_TAB_KEY = "weather:gallery-tab";

/** The three tabs of the one gallery. Mirrors GalleryTabs' GalleryTab union. */
export const GALLERY_TABS = ["city", "slots", "studio"] as const;
export type GalleryTab = (typeof GALLERY_TABS)[number];

export const DEFAULT_GALLERY_TAB: GalleryTab = "city";

/**
 * Accepted spellings. The two legacy names are kept on purpose: the route page's
 * tabs used to be "curated" and "my_slots", so anything still passing one of those
 * (a fixture, an old comment-driven call site) lands on the right tab instead of
 * silently resetting to "city".
 */
const TAB_ALIASES: Record<string, GalleryTab> = {
  city: "city",
  landmarks: "city",
  curated: "city",
  slots: "slots",
  my_slots: "slots",
  saved: "slots",
  studio: "studio",
  ai_studio: "studio",
  painter: "studio",
};

/**
 * Accepts only a value in the allow-list. Anything else — a typo, a tampered
 * sessionStorage entry — falls back to the default rather than producing a gallery
 * with no tab selected (which is what a `tab !== "curated"` branch produced the
 * moment a third tab existed).
 */
export function normalizeGalleryTab(raw: unknown): GalleryTab {
  if (typeof raw !== "string") return DEFAULT_GALLERY_TAB;
  const key = raw.trim().toLowerCase();
  return TAB_ALIASES[key] ?? DEFAULT_GALLERY_TAB;
}

function writeTab(next: GalleryTab): void {
  try {
    window.sessionStorage.setItem(GALLERY_TAB_KEY, next);
  } catch (err) {
    // Private-mode Safari throws on sessionStorage. The gallery still works — it
    // just starts on its default tab.
    logWarn("gallerySession:writeTab", "could not store the selected tab", { error: err });
  }
}

export function readGalleryTab(): GalleryTab {
  if (typeof window === "undefined") return DEFAULT_GALLERY_TAB;
  try {
    const stored = window.sessionStorage.getItem(GALLERY_TAB_KEY);
    if (stored === null) return DEFAULT_GALLERY_TAB;
    return normalizeGalleryTab(stored);
  } catch (err) {
    logWarn("gallerySession:readGalleryTab", "could not read the selected tab", { error: err });
    return DEFAULT_GALLERY_TAB;
  }
}

/**
 * Records the tab the user is on. A value outside the vocabulary is logged and
 * resolved to the default rather than hidden in a silent reset — a mis-spelled tab
 * is a bug someone should be able to see.
 */
export function setGalleryTab(tab: unknown): GalleryTab {
  if (typeof window === "undefined") return DEFAULT_GALLERY_TAB;
  const next = normalizeGalleryTab(tab);
  const wasKnown = typeof tab === "string" && (GALLERY_TABS as readonly string[]).includes(tab);
  if (!wasKnown) {
    logWarn("gallerySession:setGalleryTab", "unknown gallery tab requested", { requested: tab });
  }
  writeTab(next);
  return next;
}
