# verification/weather-data

Behavioural harness for the carried-forward weather-data items (2026-12-16 round).
It runs the **real compiled modules** from `src/` — not a reimplementation — against canned
Open-Meteo payloads, and it runs the **pre-fix code from git history** as negative controls so a
"PASS" here means the change is what made the difference.

## Why a reimplementation is not good enough

The first draft of these tests rebuilt the construction logic in the test file. That proves the
test author's understanding, not the shipped code. It also let one real defect through:
`weatherSafe.ts` re-fabricated `is_day: 1` immediately after `weather.ts` was changed to write
`null`, because `normalizeWeather` is called on every API response. Only driving the shipped
`fetchWeather` exposed it.

## Files

| File | What it is |
|------|-----------|
| `run.sh` | Compiles `src/` and the fixtures into a Linux scratch dir, then runs both modes. |
| `weather-data.check.mjs` | The assertions. `--mode=current` must pass 100 %; `--mode=prefix` is the negative control and must fail. |
| `tsconfig.wd.json` | Compile config for the whole `src` tree (same shape as `verification/tsconfig.harness.json`, plus `baseUrl`/`paths` so `@/…` resolves). |
| `fixtures/*.prefix.bak` | Pre-fix source, pulled from git. See provenance below. |

## Fixture provenance (measured, not assumed)

| Fixture | Taken from | Defect it reproduces |
|---------|-----------|----------------------|
| `weather.ts.prefix.bak` | `git show HEAD:src/lib/weather.ts` (HEAD `e6eaaf0`) | `wind ?? 0`, `uv ?? 0`, `visibility ?? 10`, `pressure ?? 1013`, `humidity ?? 0`, `is_day ?? 1` |
| `weatherSafe.ts.prefix.bak` | `git show HEAD:src/lib/weatherSafe.ts` | `?? 1` on `is_day` — re-zeroed the value after this round's fix |
| `DailyForecast.tsx.prefix.bak` | `git show HEAD:src/components/DailyForecast.tsx` | `T12:00:00` local parse, no `timeZone` |
| `OutdoorActivityPlanner.tsx.prefix.bak` | `git show HEAD:src/components/OutdoorActivityPlanner.tsx` | `aqi ?? 30` fabricated a "Good" AQI |
| `astronomy.ts.prefix.bak` | `git show 4e9d0b2:src/lib/astronomy.ts` | hard-coded `06:00` / `18:00` fallback → "12h 0m" daylight during polar night |
| `AlertHazardDetection.tsx.prefix.bak` | `git show 4e9d0b2:src/components/AlertHazardDetection.tsx` | `precipitation >= 10` while imperial payloads arrive in inches |

`OutfitRecommendation`'s pre-fix "wind before heat" ordering lived only in an uncommitted
working copy, so no git object contains it. Its control is
`fixtures/OutfitRecommendation.wind-before-heat.synthetic.tsx`, **synthesised from the 2026-12-07
audit's line evidence** (`OutfitRecommendation.tsx:57` returned `"wind"` for WMO 2–3 before the
`tempC >= 35` branches at `:60`) and labelled as such wherever it is reported.

## Running

```bash
bash verification/weather-data/run.sh
```

`run.sh` needs the tree copied onto a Linux path: `tsc` reading the Windows mount of `src` is
slow enough to blow a 120 s tool timeout, and `jsdom` reached through that mount hangs outright
(measured 2026-12-12). Scratch dir defaults to `/tmp/weather-data-run`; override with
`WD_RUNDIR=/some/path`.

## What each item's proof is

| Item | Proof |
|------|-------|
| 1 — silent zeros | Real `fetchWeather` on a payload missing wind/uv/visibility/pressure/humidity/is_day: current returns `null` for humidity/is_day (and hourly `is_day`); prefix returns `0`/`1`. Cache round-trip keeps the `null`. |
| 1b — fabricated AQI | Same payload with the AQI API stubbed down: `current.aqi === undefined`; the planner's old expression yields 30, the new one yields `undefined`, so the metric renders `--` and `positive` is false. |
| 2 — rain units | Text assertion on the shipped threshold plus a behavioural eval of both expressions on an inch payload. |
| 3 — weekday | Real `Intl` oracle per language; negative controls are the pre-audit UTC-midnight parse and HEAD's local-noon parse, both evaluated in a western zone. |
| 4 — polar night | Real compiled `getSunArcInfo(undefined, undefined)`: current → `hasSunData: false`, `--:--`, null durations; prefix → `12h 0m` and invented times. |
| 5 — outfit ordering | Real compiled `computeOutfitRecommendation`: 38 °C overcast (WMO 3) now yields the hot outfit; the synthetic pre-fix ordering yields the wind outfit. |

## Honest limits

- Open-Meteo is stubbed. The harness proves the **construction and rendering** of a payload; it
  does not prove what the live API returns for a given station.
- `eslint` on the whole tree from the sandbox sometimes exceeds the tool timeout; the round's
  gates were run per-file on the touched set. Run `npm run lint` on Windows for the full check.
- Sandbox has no npm egress, so `vitest`/`vite` never run here. `tsc --noEmit` is the type gate.
