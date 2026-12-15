---
name: new-master-checklist-2026-12-12
description: "Comprehensive 14-item master checklist based on exact visual analysis of screenshots and code verification."
type: project
---

# 📋 My Weather Pal — New Master Checklist (2026-12-12)

This checklist covers the 14 critical items identified from the screenshots and code audit. **No code changes will be made until this plan is approved.**

### 1. Merge Current Weather into 1 Unified Card

- **Issue**: `WeatherHeader` (City/Temp/Icon) and `WeatherHero` (Feels like/Humidity/Wind) are currently two separate stacked cards.
- **Goal**: Combine them into one cohesive, beautifully styled hero card.

### 2. Fix Wallpaper Card Size Controls

- **Issue**: The size dropdown ("Size M v") is squished in the bottom-left, overlapping city/weather text.
- **Goal**: Relocate size controls to a dedicated toolbar or header area on the wallpaper card to prevent overlap.

### 3. Add Activity Styles to "What to Wear"

- **Issue**: The recommendation is strictly weather-based with no style categories.
- **Goal**: Add "Casual", "Business", and "Sport" tabs so users can get outfit suggestions tailored to their planned activity.

### 4. Fix City Landmark Image Matching

- **Issue**: Bangkok shows Japanese temples; Kyoto shows Swiss chalets! Curated city images are completely mismatched.
- **Goal**: Audit and correct the landmark-to-city mapping in `aiWatercolorGenerator.ts` to ensure authentic city scenery.

### 5. 10-Slot Gallery System & String Fixes

- **Issue**: Saved Slots header shows raw `Your Slots ({{count}})` and only displays 2 tiles.
- **Goal**: Fix the i18n interpolation and implement a 10-slot grid (Slot 1: Free Forever, Slot 2: Ad-Unlock/Small Root Beer, Slots 3–10: Tiers).

### 6. Repair Payment Links & Verification

- **Issue**: Clicking payment buttons leads to Buy Me A Coffee 404 pages.
- **Goal**: Update `monetization.ts` with valid URLs and ensure the payment verification flow (return params) is robust.

### 7. Move & Enhance Weather Warnings

- **Issue**: Warnings appear at the very bottom of the page with vague generic text.
- **Goal**: Move warnings ABOVE the hourly forecast and enhance them with specific hazard details, timing, and safety advice.

### 8 & 13. Fix Scrambled Weather Icons

- **Issue**: **CRITICAL BUG.** PNG files in `public/icons/watercolor/` have swapped names. `01d_clear_sky.png` is a rain cloud; `11d_thunderstorm.png` is a sun!
- **Goal**: Rename/re-map the icon assets so "Clear Sky" is a sun and "Thunderstorm" is a storm. Remove black background boxes from icon containers.

### 9. Complete i18n Translations

- **Issue**: Many areas (AI Studio, Gallery Slots, description boxes) still show English text even when Thai or French is selected.
- **Goal**: Move all remaining hardcoded strings and placeholders into the 14 translation dictionaries.

### 10. Unified Main Screen Theme

- **Issue**: Cards and buttons use inconsistent colors (navy, yellow, cyan, white) and styling.
- **Goal**: Apply a single, cohesive theme palette (glassmorphism/vibrant tint) across all main screen elements.

### 11. Wire Navigation to Weather Guide

- **Issue**: Clicking icons or metrics on the main screen does nothing.
- **Goal**: Make items (AQI, UV, Wind, Icons) clickable so they open the Weather Guide pre-focused on that specific topic.

### 12. Clean Up Weather Guide Layout

- **Issue**: The "Currently Selected Condition" card clutters the top of every single tab in the guide.
- **Goal**: Only show the spotlight condition card when relevant (Icons tab or specific code selected) to free up screen space.

### 14. Fix AI Studio Form Controls

- **Issue**: Prompt textarea and dropdown menus are unclickable or non-interactive in the AI Studio tab.
- **Goal**: Fix state bindings and z-index issues in the AI generation interface so users can actually type and select options.
