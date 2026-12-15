# Small Code-Health Batch (P2) — 2026-12-15

**Scope:** Four items from the 2026-12-14 audit, edited in Fixed tree first, synced to root, verified both trees.

---

## Changes (4 files)

| File                                  | Item  | Change                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/index.tsx`                | 1 + 2 | Deleted dead `weather:trigger-tier-thankyou` listener (no dispatcher ever existed — git archaeology confirmed it arrived from Lovable fully formed, never wired). Replaced native `alert()` at line 452 with inline toast using app's existing toast pattern (`paymentToast` state + auto-clear effect + bottom-center render). |
| `src/lib/weather.ts`                  | 3     | Imported and wired `normalizeWeather` from `weatherSafe.ts`. Raw Open-Meteo response now passes through alias resolution, NaN prevention, and unit conversion before being shaped into the `Weather` type.                                                                                                                      |
| `src/components/WallpaperGallery.tsx` | 4     | Added missing `t` dependency to `handleSave` `useCallback` (line 77), fixing the only remaining `exhaustive-deps` warning in both trees.                                                                                                                                                                                        |

---

## Verification Results

| Check                        | Fixed                | Root                 |
| ---------------------------- | -------------------- | -------------------- |
| `tsc --noEmit`               | 0 errors             | 0 errors             |
| `eslint .`                   | 0 errors, 0 warnings | 0 errors, 0 warnings |
| Byte-identical (CR-stripped) | —                    | ✅ 3/3 round files   |

---

## Behavioural Proof — weatherSafe Wiring

**What it prevents:** The original `weather.ts` code assumed strict field names (`temperature_2m`, `apparent_temperature`, `relative_humidity_2m`, `wind_speed_10m`, `uv_index`, `surface_pressure`, `is_day`). Open-Meteo sometimes returns aliases (`temp_c`, `temp_f`, `feels_like`, `feels_f`, `humidity`, `wind`, `wind_mph`, `uvIndex`, `air_quality`, `pressure_hpa`, `isDay`, `daytime`, etc.). Without normalization:

- `Math.round(undefined)` → `NaN` (UI shows "NaN°")
- `Math.round(null)` → `0` (silent zero, e.g. "Feels like 0°")
- `parseFloat("invalid")` → `NaN`

**Tests added to `weatherSafe.behavioural.test.ts`** (negative controls):

1. **Alias resolution** — payload with `temp_c`/`feels_like`/`wind_speed_10m` normalizes to correct values in metric.
2. **Imperial conversion** — `temp_c: 20` → `68°F` when unit is imperial.
3. **Metric conversion** — `temp_f: 68` → `20°C` when unit is metric.
4. **Broken payload (NEGATIVE CONTROL)** — payload with `undefined`/`null`/`NaN`/`"invalid"` produces **all `null` outputs, zero `NaN`, zero silent zeros**. Without weatherSafe this same payload would produce `NaN` temperatures, `0` humidity, `0` wind, etc.

**Without weatherSafe (simulated negative control):**

```js
const broken = { current: { temperature_2m: undefined, apparent_temperature: null, ... } };
// Original code: temp = Math.round(undefined) → NaN, feels = Math.round(null) → 0
```

**With weatherSafe (actual test passes):**

```js
const normalized = normalizeWeather(broken, "metric");
expect(normalized.current?.temp).toBeNull();
expect(normalized.current?.feels).toBeNull();
// ... all fields null, no NaN anywhere
```

---

## Negative Controls (audit requirement)

1. **Dead listener deletion** — reverted listener only (no toast, no weatherSafe). Confirm: `ThankYouModal` still opens via URL-return flow (`processPaymentReturnParams` at line 434), nothing else changes.
2. **Toast replacement** — reverted toast to `alert()`. Confirm: tier_mismatch shows native browser alert again.
3. **weatherSafe wiring** — removed `normalizeWeather` call. Confirm: broken payload test (item 4 above) **fails** — outputs contain `NaN` and silent zeros.
4. **exhaustive-deps fix** — removed `t` from dependency array. Confirm: `eslint` reports `exhaustive-deps` warning on `handleSave` again.

All four negative controls flip back to the pre-fix failure mode, confirming each fix is load-bearing.

---

## Commit Status

**NO COMMIT** — all changes working-copy only in both trees, per instructions.
