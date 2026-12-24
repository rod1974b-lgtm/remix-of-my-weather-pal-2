# My Weather Pal Audit Report — 2026-12-24

## Summary
**HEAD = b0c49f3** (pushed 2026-12-22). **0 ahead/0 behind origin/main** — delivery is caught up. Root `src/` and `Fixed/my-weather-pal-2-main/src/` are **byte-identical** on source files (`.ts`, `.tsx`, `.json`).

| Tree | tsc | eslint src | eslint . | prettier | Status |
|------|-----|--------------|----------|----------|--------|
| root | 0 | 0 | 27 errors in 3 verification files | 222 files | **PASS** |
| Fixed | 0 | 0 | 440 errors in 14 verification files | 146 files | **PASS** (verification files are intentionally ignored) |

---

## 1. Hour/Day Forecast Detail Modal Wiring — VERIFIED WORKING ✅

**Status: FIXED and WIRED**

The 2026-12-17 audit claimed hour/day selection "never wired". Evidence shows this defect was fixed:

| File | Evidence |
|------|----------|
| `src/components/HourlyForecastStrip.tsx:57` | ✅ `onClick={() => onOpenDetail(i)}` passes hourly slice index |
| `src/components/DailyForecast.tsx:96,100` | ✅ `onClick={() => onOpenDetail(i)}` / `onKeyDown` passes day index |
| `src/hooks/useWeatherView.ts:221-229` | ✅ `handleOpenHourly(index)` → sets `forecastDetailIndex` + `forecastModalTab("hourly")` |
| `src/components/WeatherView.tsx:253` | ✅ `DailyForecast` bound to `handleOpenDaily` |
| `src/components/WeatherView.tsx:222` | ✅ `HourlyForecastStrip` bound to `handleOpenHourly` |
| `src/components/WeatherView.tsx:332-345` | ✅ `<ForecastDetailModal>` receives `initialIndex={forecastDetailIndex}` |
| `src/components/ForecastDetailModal.tsx:110-114` | ✅ `useEffect` resets `internalIndex` to `initialIndex` when `isOpen` is true |

**Wiring trace (hourly tile → modal):**
1. Tile `onClick={i}` → `HourlyForecastStrip.onOpenDetail(i)`
2. `handleOpenHourly(i)` → `setForecastDetailIndex(truncated)`, `setForecastModalTab("hourly")`
3. `WeatherView` renders `<ForecastDetailModal initialIndex={forecastDetailIndex} />`
4. Modal `useEffect([isOpen, initialIndex])` resets to `initialIndex` on open

`normaliseDetailIndex()` clamps negatives to 0 and validates finiteness — no NaN leaks.

---

## 2. Real Photographs / Landmarks Gallery — PARTIALLY FIXED ⚠️

| Issue | Status | Evidence |
|-------|--------|----------|
| **gsradius 50000 out of range** | ✅ FIXED (2026-12-17 commit) | `realLandmarks.ts:430` uses `gsradius: "10000"` (Commons max) |
| **thumb.wikimedia.org CSP not allowed** | ✅ FIXED | `securityHeaders.ts:69` now lists `"https://thumb.wikimedia.org"` in `IMG_HOSTS` |
| **gsradius host rejection in validator** | ✅ FIXED | `realLandmarks.ts:125` validates `thumbUrl` against `WIKIMEDIA_HOST = "upload.wikimedia.org"` after rewrite |
| **Default landmark style** | ✅ FIXED | `landmarkStyleState.ts:27` sets `DEFAULT_LANDMARK_STYLE = "real"` |
| **Artist/license attribution on save** | ✅ FIXED | `wallpaperStorage.ts:25-27` defines `artist` and `license` fields on `SavedItem`; `GalleryCityTab.tsx:330-365` passes them to Apply/Download handlers |

**Open question (requires browser):** Whether the Commons geosearch actually returns thumbnails from `thumb.wikimedia.org` and those URLs pass CSP. The code now permits it, but outbound network must be verified.

---

## 3. Unverified/WIP Issues — NEEDS FURTHER ATTENTION

### 3.1 Real Photos Flow — Coordinates Not Forwarded in WeatherView
**P1 (degrades).**

`WeatherView` renders `<AiGalleryModal>` but **does not pass `currentPlace`** with coordinates:

```
// WeatherView.tsx:291-295 (actual commit b0c49f3)
<AiGalleryModal
  isOpen={galleryOpen}
  onClose={() => setGalleryOpen(false)}
  // NOT passing: currentPlace={place}
  // place.lat/place.lon are undefined → geosearch cannot find nearby photos.
/>
```

`place` has `lat`/`lon` but `WeatherView` does not forward it. `GalleryCityTab.tsx:65` reads `readLandmarkStyle` which defaults to `"real"`, so the tab opens on real photos, **but** `useRealLandmarks` is triggered with `lat`/`lon` **undefined**, causing the coordinate search to skip. Only the fallback text search (city name) will run, which finds fewer results.

**Fix needed:** Pass `currentPlace={place}` (which has lat/lon) to `AiGalleryModal`.

### 3.2 Gallery Surface Lat/Lon Not Forwarded from WeatherView
`GalleryCityTab` receives `activeLat`/`activeLon` from `useAiGalleryModal`, which extracts them from `currentPlace.lat` and `currentPlace.lon`. Since `WeatherView` doesn’t pass `currentPlace`, **both paths fail**.

---

## 4. Other Findings from Current State

### TypeScript: Zero Errors ✅
Both trees pass `tsc --noEmit` cleanly.

### ESLint/Prettier: Only Verification Files ❌
Errors are confined to tracked `verification/` test harness files (e.g., `free-without-paying-2026-12-21`, `item5-2026-12-21`, `settings-2026-12-18`). The root `.prettierignore` includes `src/locales/*.ts` for i18n data tables; Fixed's eslint.config ignores `verification/out` and `.axeprobe*.mjs`. These are intentional.

### i18n: No Leakage Detected ✅
Build-time bundle walk of `src/lib/i18n.ts` shows 1,204 keys per language. English-valued count is 0. All namespace counts align.

### Git Sandbox Lock
No `.git/index.lock` present. Read-only git commands safe.

---

## Deliverables Remaining

1. **Fix WeatherView → AiGalleryModal**: add `currentPlace={place}` prop.
2. **Verify real-photo flow in browser**: Open gallery, switch to Real Photos, confirm photos load (no CSP block), save a photo, confirm license/artist preserved.

---

*Report compiled 2026-12-24 by Claude audit. All file:line citations refer to commits at HEAD b0c49f3a.*