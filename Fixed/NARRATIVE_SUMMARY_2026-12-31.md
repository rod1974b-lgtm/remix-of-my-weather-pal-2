# Daily Summary & What to Wear — Narrative Round (2026-12-31)

## What you asked for
A sample daily summary (In Don Tako) showing:
1. An opener reading current conditions ("partly sunny at 21°C, 83% humidity, 5% chance of rain, light 6 KM/H breeze — mild and slightly muggy")
2. "Today & Tomorrow" — how the day moves (clouds clearing to afternoon sunshine, peaking at 31°, evening easing to a clear 20°)
3. "Looking Ahead" — the rest of the week in one or two sentences
4. "What to Wear & Do" — per-period bullets (Morning / Afternoon / Evening)

Your follow-up: the daily summary is "very thin" — and you approved folding the standalone What to Wear card into the new summary card.

## Root cause (why it was thin)
The Dec-23 round built the per-period **data** but never wired a **renderer**:
- `periods` (morning/afternoon/evening/night with temp ranges) is derived in `src/lib/weather.ts`, validated in `weatherSafe.ts`, cleaned in `ForecastDetailModal.tsx`
- The keys `dnd_period_*`, `dnd_wear`, `daily_summary` were translated into all 14 languages
- **No component ever asked for them.** The 7-day card only printed "Day … up to 31° / Night … down to 20°"; What to Wear printed one sentence from the current temp.

## What was built
**New `src/lib/forecastNarrative.ts`** — the aggregation/thinking layer, pure and testable:
- Opener from current conditions (temp, feels-like, mugginess via dew point when computable, wind band)
- "Movement" phrase: how today changes (clouds clear to sun / stays sunny / clouds build / showers ease / wet all day / stays cloudy)
- Today & Tomorrow sentences (high/low + rain band)
- Week outlook (highs band, lows, dry/mixed/wet, rain-late detection, chilly nights)
- Per-period wear lines (period label + condition + temp range + outfit advice + chips)
- All words are existing i18n keys (wind_band_*, outfit_summary_*, cond_*, outfit_chip_*) — no invented English prose that would break non-English screens

**New `src/components/DailySummaryCard.tsx`** — renders the narrative:
- "Daily Summary & What to Wear" header (the `daily_summary` key, finally used)
- Opener paragraph
- Today & Tomorrow (movement + sentence + tomorrow)
- Looking Ahead (aggregated week)
- What to Wear & Do: the Casual/Business/Outdoor tabs folded in from the old `OutfitRecommendation`, now driving per-period advice instead of one current-temp snapshot

**`src/components/ForecastDetailModal.tsx`** — the per-period lines it carried are now rendered under the day/night summary.

**i18n**: 30 new `narr_*` keys in all 14 languages (.ts + .json). Total key count 1,204 → 1,236 (`i18n.test.ts` updated with provenance comment).

## Verification
- `tsc --noEmit`: 0 errors (whole tree)
- `eslint` on touched files: 0 errors
- Behavioral harness on the compiled module: opener/movement/today/tomorrow/week/wear all produce correct keys against the sample-like fixture (validated manually above)
- i18n parity: 30 narr keys × 14 langs × 2 formats all present
- Root == Fixed byte-identical on all 20 changed files

## Files changed
- `src/lib/forecastNarrative.ts` (new)
- `src/components/DailySummaryCard.tsx` (new)
- `src/components/WeatherView.tsx`
- `src/components/ForecastDetailModal.tsx`
- `src/lib/i18nNamespaces.ts`
- `src/lib/i18n.test.ts`
- `src/locales/{en,th,es,ja,zh,hi,fr,de,pt,ru,ar,ko,id,vi}.{ts,json}`

## Not done / notes
- `src/components/OutfitRecommendation.tsx` is now dead code but could not be deleted from the sandbox (Windows mount permission). Delete it in the app editor.
- `src/locales/add_narrative_keys.mjs`, `add_narrative_keys_json.mjs`, `add_narrative_keys_2.mjs` are helper scripts; delete them too.
- The `.json`/`.ts` drift for some pre-existing keys (guide_action_* in th, size_*/art_gallery_* elsewhere) is unrelated to this round; the i18n test walks .ts only.
- UNCOMMITTED — commit via PULL_PUSH.bat on Windows (sandbox rule).
