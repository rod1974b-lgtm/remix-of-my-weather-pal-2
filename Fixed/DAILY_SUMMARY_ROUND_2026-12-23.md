# Daily summary + card themes + hazy label + stationary settings — 2026-12-23

Uncommitted. All files root == Fixed (byte-identical, verified with `cmp`).

## What changed

### 1. Per-period daily summaries (the AccuWeather-style "daily summary & what to wear")

The 7-day detail modal now renders, per forecast day, a prose block with four
periods (night 00–05, morning 06–11, afternoon 12–17, evening 18–23, local
hour of day): condition, temperature **range**, rain chip, an outfit summary
line, and the outfit chips — matching the user's AccuWeather sample.

- `src/lib/weather.ts`
  - `Weather["daily"][number]["periods"]` added: per-period `{ code?,
    tempLow?, tempHigh?, rain }`. `tempLow`/`tempHigh` are the period's
    coolest/warmest hour (range display "68…81°", not a single modal temp).
    Code is the modal WMO code over the period's hours; rain is the summed
    hourly amount in the active unit.
  - Derivation reuses the same bucketing loop as day/night item 8 (2026-12-22):
    hours are matched to a daily index by local date prefix, then classified
    into a period by hour-of-day. A period with no hours in the window is
    left off entirely; a period with no valid code falls back to the day's
    `code` in the renderer (never 0).
  - `describe(code, t, visibilityKm, aqi)` gained two optional params. "Hazy"
    label when code is clear/mostly-clear/partly-cloudy AND (visibility < 5 km
    OR US AQI > 100). Overcast and worse never get it — clouds dominate.
- `src/lib/weatherSafe.ts` — `periods` normalized on every payload pass:
  broken/corrupt periods are dropped per-field (never NaN), valid ones pass
  through with `tempLow`/`tempHigh`/`rain`/`code` repaired from strings.
  A raw `periods` key that fails normalization is removed, not leaked.
- `src/hooks/useWeatherView.ts` — main-page condition label now passes
  `curr.vis` and `curr.aqi` into `describe`, so "Hazy" can fire on a
  poor-AQI day with plenty of visibility (the user's own AccuWeather
  screenshot showed 16 km visibility + "Air Quality: Poor").
- `src/components/ForecastDetailModal.tsx` — `DailyDetailItem.periods` +
  `DailyPeriodDetail` (range shape). The daily-mode prose block renders one
  line per period: `Morning: Rain, 24…26° · 💧 8mm — Wear a light jacket…`
  followed by the "What to wear:" chip list. Outfit keys on the period's
  midpoint temp (°C, converted when imperial) and the period's own rain, so
  each period gets a context-appropriate recommendation instead of the day's
  peak.
- i18n: 6 new keys × 14 languages × (.ts + .json) = 112 values
  (`dnd_period_morning`, `dnd_period_afternoon`, `dnd_period_evening`,
  `dnd_period_night`, `dnd_wear`, `daily_summary`), all translated, none
  English-valued in any locale. `cond_hazy` in the `weather` namespace, all
  14 languages.
- `src/lib/i18n.test.ts` — `common: 370`, `weather: 78`,
  `EXPECTED_TOTAL_KEYS: 1_204`.

**Verified by compiling the real modules to CJS and walking i18next's
resources (sandbox can't run vitest):** 14 languages, per-ns counts
`common 370 / weather 78 / gallery 169 / guide 211 / payment 108 /
settings 69 / alerts 81 / outfit 24 / activity 60 / postcard 21 /
errors 13`, total 1,204 in **all 14** languages, and all 7 new keys present
in every language.

### 2. Card-theme text contrast ("can't see some of the text")

`src/lib/cardUtils.ts`:

- `glass-light` (Frosted Light): now a **light card with dark text**
  (`bg-white/80`, `text-black/85`…). The old `bg-white/20` + white text was
  unreadable on both bright day skies (white-on-white) and dark night skies
  (thin fill). The fill is now opaque enough to guarantee contrast on any
  sky.
- `glass-vibrant` (Vibrant Tint): text/chip/button flipped to dark
  (`text-black/80`) — the /20-opacity fill can't carry white on a bright
  sky.
- `glass-clear` (Ultra Clear): a near-transparent card cannot pick ONE
  colour that works on both day and night skies, so instead of flipping text
  to dark (which would vanish on night skies), the shell now carries a
  light frosted scrim + text-shadow (`bg-black/25` +
  `[text-shadow:0_1px_2px_rgba(0,0,0,0.65)]`) so white text stays legible on
  the pale snow/mist day skies while surviving night skies.
- `glass-dark` and `glass-deep` untouched (dark-on-dark was already fine).

### 3. Stationary settings button ("below the weather pal, upper right")

`src/routes/index.tsx`: `AppMenu` moved **out of the sticky header row** into
a `fixed` layer — `top-[4.5rem] right-3` on phones (just below the header,
always visible on the long page, and no longer clipped at 360px where the
header row's ~374px min-content had put the gear off-screen), `sm:top-40
sm:right-6` on desktop (below the header, and clear of the top-right mascot
badge which still sits at `sm:top-18 sm:right-6`).

### 4. Answers to the standing questions (no code changes)

- **"Hazy sunshine"?** We did not have that label — the app's condition
  labels were Clear/Mostly Clear/Partly Cloudy/Overcast/… with no haze.
  Now we do: `cond_hazy` fires on clear/partly-cloudy days with low
  visibility or poor AQI.
- **"All packages free"?** By design this app has **no payment processor**
  wired in — it is donation-based (Buy Me a Coffee / PayPal links open in
  the browser). The "I Contributed — Unlock My Perks Now!" button is a
  self-declaration: tick the box and it grants the tier
  (`method: "self_reported"`), recorded in the receipt ledger. So yes,
  anyone can get every tier for free by declaring it. Closing that would be
  a product decision (verify against a real payment provider's receipt, or
  gate the button behind a verifiable URL return), not a code bug.
- **Accuracy** — Open-Meteo free model data (GFS/ECMWF blend), no API key,
  no paid satellite product. Useful for planning; temps within a couple of
  degrees over 1–3 days, hourly conditions coarse; radar is a separate
  layer. Not for safety-critical decisions.

## Files changed (38, root == Fixed byte-identical)

`src/lib/weather.ts` · `src/lib/weatherSafe.ts` · `src/lib/cardUtils.ts` ·
`src/lib/i18nNamespaces.ts` · `src/lib/i18n.test.ts` ·
`src/lib/weatherDerivation.test.ts` · `src/hooks/useWeatherView.ts` ·
`src/components/ForecastDetailModal.tsx` · `src/routes/index.tsx` ·
`src/locales/{ar,de,en,es,fr,hi,id,ja,ko,pt,ru,th,vi,zh}.{ts,json}`

## Verification

| Gate | Result |
|---|---|
| `tsc --noEmit` (root) | 0 errors |
| `tsc --noEmit` (Fixed) | 0 errors |
| `eslint` on all changed files | 0 errors (after `--fix` of 99 prettier) |
| `prettier --check` on all changed files | clean |
| i18n key walk (real modules, 14 langs) | 1,204 keys each, all 7 new keys present |
| `weatherDerivation.test.ts` via CJS harness | **16/16 pass** (incl. NC: range is order-independent) |
| root == Fixed (`cmp` on all 38) | byte-identical |

vitest itself cannot run in the sandbox (win32-only node_modules), so the
derivation suite ran through the compiled CJS with a vitest stub — same
pattern as prior rounds. The i18n test constants were set from a real
resource walk, so `bun run test:run` in CI will confirm them.

**UNCOMMITTED** — user runs `PULL_PUSH.bat` on Windows (sandbox git writes
leave an `index.lock` only the user can delete).
