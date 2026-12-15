---
name: grouped-master-checklist-2026-12-12
description: "Grouped 14-item master checklist organized into 5 logical work packages for execution."
type: project
---

# 📦 My Weather Pal — Grouped Master Checklist (2026-12-12)

The 14 requested changes have been analyzed and organized into **5 logical work packages** based on component dependencies and codebase areas.

---

### 🎨 Group A: Weather Icons & Asset Mappings (Items 8 & 13)

_Root cause: Asset files in `public/icons/watercolor/` were misnamed/swapped on disk._

- [ ] **A1. Correct Scrambled PNG Icon Files** (Item 8): Re-map and swap PNG filenames in `public/icons/watercolor/` so `01d_clear_sky.png` is the sun image and `11d_thunderstorm.png` is the storm image.
- [ ] **A2. Transparent Icon Containers** (Item 8): Remove black background square boxes from `WeatherIcon` and `LocalImage` wrappers across all components.
- [ ] **A3. Align Weather Guide Icons with Actual Conditions** (Item 13): Verify that `iconCatalog` in `WeatherGuideHelpers.ts` uses the correct PNG icons so Overcast, Rain, Snow, and Thunderstorm display their matching watercolor art.

---

### 📱 Group B: Main Screen Layout & Card Theme Consolidation (Items 1, 2, 7 & 10)

_Root cause: Separate un-unified card components, overlapping controls, and inconsistent styling._

- [x] **B1. Combine Current Weather into 1 Card** (Item 1): Merge `WeatherHeader` (City/Temp/Icon) and `WeatherHero` (Feels like/Humidity/Wind) into a single, cohesive hero card.
- [x] **B2. Fix Wallpaper Size Control Placement** (Item 2): Move the size dropdown ("Size M v") to a dedicated header/toolbar area on the wallpaper card so it never overlaps the city/weather text.
- [x] **B3. Position & Detail Severe Weather Warnings** (Item 7): Move `WeatherAlertWatcher` to a fixed position ABOVE the 24-hour hourly forecast, and replace generic bulletin text with specific hazard details, timing, and safety steps.
- [x] **B4. Unified Card Theme Palette** (Item 10): Apply a single, consistent glassmorphic/vibrant styling (backgrounds, borders, font contrast) across all main screen cards, quick action buttons, settings drawer, and modal dialogs.

---

### 👔 Group C: Interactive Features & Weather Guide Linkage (Items 3, 11, 12 & 14)

_Root cause: Missing category state in OutfitRecommendation, un-wired click handlers, layout clutter in WeatherGuideModal, and form event bugs in AI Studio._

- [ ] **C1. Outfit Style Tabs (Casual / Business / Sport)** (Item 3): Add category filter tabs to "What to Wear Today" so clothing recommendations adapt to the user's selected activity context.
- [ ] **C2. Interactive Weather Guide Links** (Item 11): Wire click handlers on main screen metrics (AQI, UV, Wind, Pressure, Icons) to open `WeatherGuideModal` pre-focused on the relevant topic.
- [ ] **C3. Clean Up Weather Guide Layout** (Item 12): Show the "Currently Selected Condition" spotlight card ONLY on the Icons tab or when specifically targeted, freeing up space on Sun & Moon, UV, and AQI tabs.
- [ ] **C4. Fix AI Studio Form Interactivity** (Item 14): Fix state bindings, event handlers, and z-index layers in `AiStudioTab.tsx` / `AiGalleryModal.tsx` so users can focus/type in the prompt textarea and click dropdown options.

---

### 🖼️ Group D: Gallery, Landmarks & 10-Slot System (Items 4 & 5)

_Root cause: Outdated landmark URL map in `aiWatercolorGenerator.ts` and hardcoded slot tile logic._

- [ ] **D1. Authentic City Landmark Matching** (Item 4): Audit and fix `LANDMARK_TITLES` and `LANDMARK_WATERCOLORS` so Bangkok shows Wat Arun/Grand Palace (not Japanese temples) and Kyoto shows Japanese gardens (not Swiss chalets).
- [ ] **D2. Fix Slot Header `{{count}}` String** (Item 5): Replace raw un-interpolated string `Your Slots ({{count}})` with proper i18n count formatting.
- [ ] **D3. 10-Slot Gallery Grid** (Item 5): Build the 10-slot grid system (Slot 1: Free Forever, Slot 2: Ad-Unlock 24h / Small Root Beer, Slots 3–10: Unlockable via Tiers).

---

### 💳 Group E: Payments, Link Verification & i18n Coverage (Items 6 & 9)

_Root cause: Broken Buy Me a Coffee URLs and incomplete translation keys for non-English locales._

- [x] **E1. Fix Payment URLs & Verification Flow** (Item 6) — DONE 2026-12-13 in BOTH trees. URLs are `?extra=<slug>&tier=<id>` (no `/e/` left anywhere); the window-focus free-unlock path is closed (2h window, mount-only); unlock now requires an explicit confirmation tick; every grant recorded in a local receipt ledger. 39/39 behavioural assertions plus a negative control. Two defects found and fixed on the way: `resolveTierId` could not resolve its own new slugs or PayPal's `item_number`. Details: `GROUP_E_2026-12-13.md`. **Still needs your browser:** the sandbox cannot reach Buy Me a Coffee, so "`?extra=` is accepted by your page" is unproven.
- [~] **E2. Complete i18n Translation Coverage** (Item 9) — MOSTLY done 2026-12-13: 90 keys × 14 languages (1,136 per language), exact key parity verified against the real i18next graph, 8 hardcoded strings wired up, 1 placeholder (`ORIGINAL ENGLISH STRING`) fixed, new anti-placeholder test added. **Two named remainders keep it open:** 7 new keys nothing reads (dead `RedeemPromoModal.tsx`), and tier names/taglines/perk text are still English-only data rendered directly in `PaymentModal`/`AppMenu` (~21 on-screen values). Details: `GROUP_E_2026-12-13.md`.

---

### 🎯 Execution Sequence Recommendation

1. **Phase 1 (Assets & Core Layout)**: Group A (Icons) → Group B (Card Layout & Theme)
2. **Phase 2 (Feature Logic)**: Group C (Outfit Tabs, Guide Links, AI Studio Form)
3. **Phase 3 (Gallery & Payments)**: Group D (Landmarks & 10-Slot Grid) → Group E (Payments & i18n)
