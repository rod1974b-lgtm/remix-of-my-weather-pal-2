# Item 8 — Day/Night Summary Paragraphs (2026-12-22)

**Done & synced Fixed ↔ root (UNCOMMITTED).**

## What was shipped

For each of the 7 forecast days the app now shows:
- **DailyForecast card (360px)**: two compact lines — "Day: <cond>, up to 32°" / "Night: <cond>, down to 22°" + optional `💧12mm` rain chip
- **ForecastDetailModal daily mode**: paragraph below hero — "Day: <cond>, up to <max>° · Night: <cond>, down to <min>° · 12mm rain expected"

Fallback rule: a day whose hourly window lacked daytime hours has no `codeDay`; one lacking night hours has no `codeNight`. Both fall back to the daily `code` (never 0), so the user never sees "undefined" or a misleading "Clear Sky".

## Key discovery

The checklist suggested changing the Open-Meteo request to `daily=weather_code_day,weather_code_night`. **This is invalid** — live API on 2026-12-22 answered HTTP 400:
```
Cannot initialize ForecastVariableDaily from invalid String value weather_code_day
```
Open-Meteo exposes **no per-day day/night weather code variables**. The correct implementation derives the split from the hourly `is_day` series (bucketing by local date and picking the modal WMO code per day/night bucket).

## Files changed (29, byte-identical Fixed ↔ root)

- `src/lib/weather.ts` — request `precipitation_sum`, inline derivation, daily type extension
- `src/lib/weatherSafe.ts` — alias resolution for `codeDay`/`codeNight`/`rainSum`
- `src/lib/weatherDerivation.test.ts` — **NEW**, 10 pure tests replicating the exact inline logic; negative controls prove old `saved+1` anti-pattern differs
- `src/components/DailyForecast.tsx` — two-line row with i18n interpolation
- `src/components/ForecastDetailModal.tsx` — daily paragraph below hero card
- `src/lib/i18n.test.ts` — `common: 359→364`, `total: 1_192→1_197`
- 14 locale `.ts` + 14 locale `.json` — 5 new keys × 14 languages = 70 values, all translated

## Verification (Linux /tmp mirror, local node_modules)

| Suite | Pre | Post | Delta |
|-------|-----|------|-------|
| weatherDerivation | — | 10/0 | +10 |
| weatherSafe | 53/0 | 53/0 | 0 |
| i18n | 38/0 | 38/0 | 0 |
| weather | 44/3 | 44/3 | 0 (3 pre-existing localStorage mock failures) |
| **TOTAL** | **351/9** | **361/9** | **+10, 0 new failures** |

tsc/eslint/prettier: clean on both trees. Root typecheck: 0 errors.

## Commit

`git add -A && git commit -m "item 8: day/night summary paragraphs (derivation + 2 UIs + i18n)"`
