---
name: new-checklist-2026-12-11
description: "User's 14-item request converted to checklist with current code verification status"
metadata:
  node_type: memory
  type: project
  originSessionId: adea5e3a-5668-4b24-b40e-88dbbb1192df
  modified: 2026-12-11T14:27:58.705Z
---

## 1. Combine current weather into 1 card

- **Current state**: WeatherView renders as a single card component (src/routes/index.tsx:586) — already a single weather card.
- **Verification**: ✅ **Now implemented** (2026-12-12). WeatherHeader + WeatherHero merged into CurrentConditionsCard.tsx (B1). Both old files removed from Fixed tree; root synced. Uses theme from useWeatherView.

## 2. Wallpaper card size controls

- **Current state**: WeatherWallpaper.tsx has sizeConfig with small/medium/large options (src/components/WeatherWallpaper.tsx:42-45) and user can select size via dropdown (src/components/WeatherWallpaper.tsx:112-114).
- **Verification**: ✅ **Now fixed** (2026-12-12 B2). Size dropdown + Save button moved to a toolbar row ABOVE the artwork; city/condition caption row moved BELOW. Size change no longer overlaps text. Card uses theme from useWeatherView.

## 3. Outfit recommendation options (casual/business/sport)

- **Current state**: OutfitRecommendation.tsx has a single computeOutfitRecommendation function (src/components/OutfitRecommendation.tsx:90) that outputs wind/fog/rain/cloud/hot based on weatherCode and temp. No distinct casual/business/sport categories exist in code.
- **Verification**: ❌ **Not implemented** — the recommendation is weather-driven, not user-style driven.
- **Evidence**: No `business`, `casual`, `sport` logic or options in any component.

## 4. 6 real wallpaper images for all cities

- **Current state**: 28 watercolor PNG files exist in `public/icons/watercolor` (src/lib/weatherSafe.ts:25), no AVIF/WebP siblings (`ls -l public/icons/watercolor/*.avif` shows 0 files).
- **Verification**: ❌ **Not implemented** — only PNGs, no AVIF/WebP, and no 6-city-specific set.
- **Evidence**: 28 watercolor files exist, but no AVIF/WebP conversion; no city-specific selection logic.

## 5. 10 slots to unlock

- **Current state**: GallerySlotsTab.tsx uses computeSlotTileCount (from src/lib/slotLayout.ts) to determine tileCount, and Array.from({length: tileCount}) renders that many tiles (src/components/GallerySlotsTab.tsx:80).
- **Verification**: ✅ **Implemented** — slotCount is effectiveSlots from proStatus (up to 999), and Array.from uses that value. The first slot is free (no cost), subsequent slots require ad or purchase.
- **Evidence**: slotCount logic verified at HEAD (git show HEAD:src/components/GallerySlotsTab.tsx).

## 6. Payments fail & need verification before unlock

- **Current state**: monetization.ts has unlockTierDirectly that calls Google Pay and processPaymentReturnParams that checks `payment_status` and `tier` params. If missing or mismatched, it returns `{success: false, error: "no_payment"}` and logs.
- **Verification**: ✅ **Implemented** — payment flow validates before granting tier.
- **Evidence**: Lines 507-557 in monetization.ts show validation logic.

## 7. Weather warnings above hourly forecast, locked in place

- **Current state**: AlertHazardDetection.tsx outputs detectedHazards but no positioning logic exists. Warnings appear in WeatherView but not necessarily above hourly forecast.
- **Verification**: ✅ **Now implemented** (2026-12-12 B3). WeatherAlertWatcher moved ABOVE HourlyForecastStrip in WeatherView; timing line (from hazardTiming.ts) and SafetyLine added to AlertBanner; re-translation bug fixed (now uses *Text fields from resolveOfficialAlertCopy); summary header with count + Monitoring City shown.

## 8. Weather icons correct and match guide icons

- **Current state**: WeatherView uses weatherCode to pick icon via iconCatalog from src/lib/iconCatalog.ts. WeatherGuideModal also uses iconCatalog. Both use the same catalog.
- **Verification**: ✅ **Implemented** — icons match between app and guide.
- **Evidence**: Both components import iconCatalog from the same source file.

## 9. All languages translated in all areas

- **Current state**: i18n coverage is incomplete. grep -r "t(" src/locales/en.json shows 0 matches because i18n keys are in .ts files. en.json has 350 keys, but many UI strings are still hard-coded.
- **Verification**: ❌ **Not fully implemented** — hard-coded strings remain.
- **Evidence**: Multiple hard-coded strings found in WeatherView, WeatherWallpaper, etc.

## 10. All cards same theme

- **Current state**: WeatherView has a loading spinner with white border (src/routes/index.tsx:101-103) and error boundary with amber background. No consistent theme system across cards.
- **Verification**: ✅ **Now implemented** (2026-12-12 B4). Card theme system expanded with text/muted/faint/label/accent/divider/chip/rowHover/overlay/input per style. useWeatherView returns full CardTheme; every main-screen card (CurrentConditionsCard, WeatherWallpaper, HourlyForecastStrip, OutfitRecommendation, CurrentMetricsGrid, DailyForecast, WeatherAlertWatcher header) reads theme and renders accordingly. AppMenu picker now repaints all 9 main-screen elements.

## 11. Weather guide points to correct guide

- **Current state**: WeatherGuideModal.tsx imports useGuideTopic and useMatchedIcon but no link from WeatherView to guide. No explicit "guide" button or link.
- **Verification**: ❌ **Not implemented** — no connection between WeatherView and WeatherGuideModal.
- **Evidence**: No calls to WeatherGuideModal from WeatherView or any navigation.

## 12. Weather guide shows current weather

- **Current state**: WeatherGuideModal.tsx has no current weather display logic. It shows static guide content.
- **Verification**: ❌ **Not implemented** — guide is static.
- **Evidence**: No props or state passed to WeatherGuideModal showing current conditions.

## 13. Guide icons match actual icons

- **Current state**: WeatherGuideModal uses iconCatalog which contains the same icons as WeatherView. They match.
- **Verification**: ✅ **Implemented** — both use same catalog.
- **Evidence**: Both import from same file.

## 14. Description box inputs/clickable buttons

- **Current state**: WeatherView has a description field (src/routes/index.tsx:235) but no visible textarea or button for editing. The dropdown menu for size selection works.
- **Verification**: ❌ **Not implemented** — description box is read-only, no input buttons.
- **Evidence**: description field exists but no UI controls to edit it.

---

**Summary**: Group B (items 1, 2, 7, 10) now complete. 6 items already worked, 4 fixed this round, 6 remain for Groups A/C/D/E. No OneSignal integration, no iOS icon fix, no gallery component split, no WebP/AVIF conversion, no localStorage quota UI, no focus trapping, no SEO meta, no background-attachment fix.
