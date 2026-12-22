# Item 4 — Wallpaper is now full-screen (2026-12-21)

## What was actually wrong

The full-screen layer was **never missing**. `src/styles.css .app-wallpaper` has been
`position: fixed; inset: 0` since the P3 round (2026-12-15), and `src/routes/index.tsx`
renders it behind the page whenever a wallpaper is applied. What made the wallpaper look
like "a bounded card" is that **WeatherWallpaper.tsx covered it**:

- On a 360px phone the reading column (`main.max-w-md`, 448px) spans the full width, so the
  only wallpaper a user could see was the card's own image.
- `SIZE_CONFIG` capped that image at `h-24 sm:h-28` / `h-36 sm:h-40` / `h-48 sm:h-56`
  (96 / 144 / 192px of a ~740px screen). "Set Wallpaper" therefore appeared to paint a card.

Two secondary defects found while measuring:

1. The size picker was `useState("medium")` — pure component state, reset on every mount.
2. There was no way to undo an applied wallpaper except AppMenu → Clear Cache, which also
   drops the forecast cache and the map tiles.

## Changes (all in root and Fixed — Lovable's Preview builds root)

### New: `src/lib/wallpaperState.ts`
One module for "what a wallpaper is": the applied-wallpaper keys (written by the storage
layer and read by the page from the *same* exported constant), the change event name, the
single `wallpaperBackdropVisible(skyPref, url)` rule (an explicit Sky Theme wins; "auto"
shows the wallpaper — the rule was written twice before and the card had neither), and the
persisted preview-size vocabulary (`compact` / `tall` / `full`, with legacy
small/medium/large remapped). Depends on nothing in the storage layer, so no import cycle.

### `WeatherWallpaper.tsx` — the card is now the strip
- Full-bleed: the wrapper cancels `main`'s side padding (`-mx-4 -mr-5`), and below `sm` the
  shell loses its rounded, padded, bordered look — that box is what read as "a card".
- The artwork row is now viewport-sized (`.wp-preview-*`, see CSS) — **compact** (a band),
  **tall** (just over half the screen, the default), **full** (viewport minus the header).
- The choice persists across reloads.
- A **Remove** (✕) control appears only when something is applied, and actually clears the
  applied wallpaper.
- When an explicit Sky Theme is covering the art, the card says so (set Sky Background to
  Auto) instead of advertising a wallpaper that isn't painted; when the art is live on the
  screen, a "Full screen" badge says so.

### `wallpaperStorage.ts`
- New `removeCustomWallpaper(city?)` — clears the applied keys (+ per-city key) and
  dispatches the change event with `url: null` so the page drops the layer immediately.
  Favorites, saved gallery slots and the forecast cache are preserved.
- `applyCustomWallpaper` now rejects an unsafe image reference on the way **in** (it was only
  validated on read, so the gallery showed "Wallpaper updated successfully!" while the
  background stayed empty) and writes through the shared key constants.

### `routes/index.tsx`
One boolean (`wallpaperVisible`) now decides the whole page, computed from the shared rule
and reused by the backdrop layer and the card. The change listener handles `url: null`
(removal), which previously fell through and left the layer painted until reload.

### `styles.css`
`.wp-preview-compact/tall/full` as plain CSS: each declares `vh` first and `dvh` second
(the same progressive-enhancement pattern `.app-wallpaper` used to replace
`background-attachment`), so older browsers keep the `vh` height instead of losing it.
compact/tall get `≥640px` overrides; full deliberately doesn't — its meaning *is* the viewport.

### i18n — 7 new keys, all 14 languages, `.ts` + `.json`
`wallpaper_preview_label`, `btn_remove_wallpaper`, `wallpaper_full_screen`,
`wallpaper_preview_compact`, `wallpaper_preview_tall`, `wallpaper_preview_full`,
`wallpaper_hidden_by_sky` — filed under `gallery`, none English-valued in any locale.
Snapshot: gallery 161 → 168, total 1,184 → 1,191 (`i18n.test.ts` constants updated in the
same round).

## Verification

| Gate | Fixed | Root (what Lovable builds) |
|---|---|---|
| tsc (strict, project tsconfig) | 0 | 0 |
| eslint src | 0 | 0 |
| prettier --check (changed files) | clean | clean |
| i18n suite (38, incl. sabotage) | 38/38 | 38/38 |
| group-c suite (74) | 74/74 | — (Fixed-only harness) |
| **New wallpaper harness (77)** | **77/77** | **77/77** |
| ios-background (updated, 29) | 29/29 | 29/29 |
| css-touch-targets (16) | 16/16 | 16/16 |

- The new harness runs the **real compiled components in jsdom** and the **real styles.css
  through postcss**, and its negative-control section runs the same item-4 assertions against
  the **pre-fix card frozen from the ROOT tree** (`fixtures/wallpaper-legacy.tsx`) where every
  one of them must fail — they do.
- `verification/pwa/ios-background.check.mjs` had a **stale assertion** (a literal regex for
  the Dec-15 spelling; the layer became `customBgUrl && (skyPref === "auto" || !skyPref) ?`
  on Dec-17, so it was red on correct code). Replaced with a real guard extractor with six
  discriminating synthetic controls. 29/29.
- `css-parse.check.mjs` cannot run in the Linux sandbox (needs a lightningcss native binary
  from the Windows-installed node_modules) — a known limitation, not a code failure.

## One intentional root/Fixed difference

`src/components/WeatherView.tsx` — the radar section. Fixed's version passes `weather` +
`unit` to `WeatherRadar` (the 6-hour-outlook wiring from the **Dec-20 round**) and imports
`@/lib/radarOutlook`. Root's `WeatherRadar` has no `unit` prop and root has no
`radarOutlook.ts` — that whole Dec-20 round was never synced to root. Blind-copying Fixed's
`WeatherView` broke root's tsc (TS2322). Root's radar call site keeps its old shape until the
radar round is synced in full (component + lib + its i18n keys together).

Run the new harness:

```
bash verification/wallpaper-2026-12-21/run.sh
```

(Stages the pure-JS dependency closure onto a Linux path first — `new JSDOM()` hangs when
jsdom is reached through the Windows mount.)

Backup taken: `Fixed/backups-2026-12-21/root-src-public.PRE-SYNC.2026-12-21.tar.gz`.
Nothing committed — the user commits/pushes on Windows.
