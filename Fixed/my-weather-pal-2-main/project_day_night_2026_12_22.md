---
name: day-night-2026-12-22
description: "Item 8 GALLERY SLOTS: day/night summary paragraphs delivered & synced Fixed==root; 29 files; derivation from hourly is_day (NOT weather_code_day/night which is invalid); 10 new derivation tests + NC; 5 i18n keys × 14 locales; tsc/eslint/prettier clean both trees; UNCOMMITTED"
metadata:
  node_type: memory
  type: project
  modified: "2026-12-22T10:15:00.000Z"
  originSessionId: caa4b4b4-0cd5-45e2-b8f3-b082eece4d28
---

**Item 8** ("DAY & NIGHT SUMMARY PARAGRAPHS") done 2026-12-22. Deliverable: `Fixed/DAY_NIGHT_2026-12-22.md`.

**Measured reality vs checklist**: The checklist proposed changing the Open-Meteo request to `daily=weather_code_day,weather_code_night`. **This is invalid** — live API call on 2026-12-22 returned HTTP 400: "Cannot initialize ForecastVariableDaily from invalid String value weather_code_day". Open-Meteo exposes **no per-day day/night weather code variables**. The ONLY day/night signal is `hourly.is_day` (0/1). The correct implementation derives the split from the hourly series.

**Core changes (4 files + 1 new test + i18n):**

1. `src/lib/weather.ts` — Added `precipitation_sum` to daily request. Inline derivation (lines 742–815): bucket hourly entries by local date, split by `is_day`, pick modal WMO code per bucket. Surfaces `codeDay?`, `codeNight?`, `rainSum?` in `Weather.daily` type. `rainSum` uses the API's authoritative `daily.precipitation_sum` (same unit as request).

2. `src/lib/weatherSafe.ts` — Added alias lists for `CODE_DAY_KEYS`, `CODE_NIGHT_KEYS`, `DAILY_PRECIP_KEYS` so any payload variant normalizes onto the canonical fields. Conditional spreads respect `exactOptionalPropertyTypes`.

3. `src/lib/weatherDerivation.test.ts` — **NEW**, 10 pure-unit tests replicating the exact inline derivation logic. Negative controls (`NC:`) prove the old `saved+1` anti-pattern produces different numbers, so the check is not vacuous. Missing `codeNight`/`codeDay` → `undefined` → caller falls back to daily `code` (never 0).

4. `src/components/DailyForecast.tsx` — Row restructured to two compact lines (Day/Night) with emoji, condition, temps ("up to X°" / "down to Y°"), rain chip (`💧12mm`). Fits 360px viewport. Uses new i18n keys.

5. `src/components/ForecastDetailModal.tsx` — Daily mode paragraph below hero card: "Day: <cond>, up to <max>° · Night: <cond>, down to <min>° · 12mm rain expected". Same fallback rule.

6. i18n: 5 keys (`dnd_day`, `dnd_night`, `dnd_up_to`, `dnd_down_to`, `dnd_rain`) × 14 locales = 70 values, all translated (`.ts` + `.json`). `dnd_up_to`/`dnd_down_to` interpolate `{{temp}}`, `dnd_rain` interpolates `{{amount}}` + `{{unit}}`.

7. `src/lib/i18n.test.ts` — `common: 359 → 364`, `EXPECTED_TOTAL_KEYS: 1_192 → 1_197`.

**Verification (Linux /tmp mirror, local node_modules so jsdom loads):**

| Suite | Pre-edit | Post-edit | Delta |
|-------|----------|-----------|-------|
| weatherDerivation | — | 10/0 | +10 |
| weatherSafe | 53/0 | 53/0 | 0 |
| i18n | 38/0 | 38/0 | 0 |
| weather | 44/3 | 44/3 | 0 (3 pre-existing `loadFavorites` mock failures) |
| **TOTAL** | **351/9** | **361/9** | **+10, 0 new failures** |

`tsc --noEmit`: 0 errors both trees. `eslint src`: 0 errors. `prettier --check src`: clean. Root byte-identical to Fixed on all 29 changed files.

**Sync**: All 29 files copied Fixed → root. Root typecheck passes. Lovable Preview builds root — this is the tree users see.

**UNCOMMITTED**. Next: `git add -A && git commit -m "item 8: day/night summary paragraphs (derivation + 2 UIs + i18n)"`.
