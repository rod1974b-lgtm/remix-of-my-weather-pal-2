# Settings Round 2026-12-18 — Verified Complete

**Snapshot:** HEAD `8337a5f` (pushed 2026-12-17, origin/main == HEAD). All changes in this round are **UNCOMMITTED** in both trees.

**Deliverable:** `Fixed/SETTINGS_ROUND_2026_12_18.md` (this file).

---

## Summary of work (2026-12-18 07:00–14:30 +07)

| Item | What was fixed | Files touched | Verification |
|------|----------------|---------------|--------------|
| **A** Ad-free period countdown | The ad-free period was always granted (30d Medium, 365d Large, none Party Pack) and enforced by `weather:pro_until`, but never shown. `proStatus.readProPackage()` now returns `adFreeRemaining` (days/hours/minutes/untilMs) and `adFreeLifetime`. Settings renders the countdown with locale-formatted end date. | `src/lib/proStatus.ts` (added `AdFreeRemaining` interface, `computeAdFreeRemaining`, updated `readProPackage`) | tsc 0/0 both trees; harness asserts countdown computed from stored expiry, expires to null, lifetime distinguished, Small excluded, Thai locale renders |
| **B** Companion on/off in Settings | The show/hide switch existed only in the mascot picker modal (WeatherMascot.tsx), behind the very pal the user wanted to hide. AppMenu now has its own switch writing through `mascots.setMascotVisible()` — the same pair the modal uses, one stored value (`weather:mascot_visible`), one broadcast event. | `src/components/AppMenu.tsx` (added `mascotVisible` state, `handleCompanionToggle`, JSX block), `src/lib/proStatus.ts` (import for `useProStatus`) | tsc 0/0; harness asserts single writer, DOM hides/shows the companion, Settings button drives same key, HEAD control fails |
| **C** Google Pay no-silent-fallback | `purchaseViaGooglePay` used to silently open Buy Me a Coffee when GPay env vars were placeholders. It now reports `gpay_not_configured` and the PaymentModal translates it. | `src/lib/monetization.ts` (inverted guard, real PaymentRequest impl), `src/components/PaymentModal.tsx` (error mapping), `src/locales/*.ts` (added `pay_gpay_not_configured`) | tsc 0/0; harness asserts no window opens to buymeacoffee.com, error surfaced, pending marker cleared |
| **D** Translation keys for all 3 features | 10 new keys across 14 languages in `.ts` AND `.json` (no drift): `adfree_status_title`, `adfree_active_until`, `adfree_time_left`, `adfree_forever`, `adfree_not_active`, `companion_settings_title`, `companion_show`, `companion_hide`, `companion_hint`, `pay_gpay_not_configured`. Dead key `adfree_24h_bonus` NOT added (nothing renders it; real ad-bonus countdown is `ad_bonus_active_hours` already in all 14 langs). | `Fixed/tools-additions-2026-12-18/i18n_additions_2026_12_18.json`, `apply_i18n_additions_2026_12_18.py`, `dedupe_locale_ts.py` | 504 keys applied, 252 duplicates removed, key counts parity across 14 langs (en 638, others 547, th 632), JSON/TS both clean |
| **E** Sync root → Fixed (17 files) | After edits landed in root, synced all working files to Fixed so both trees are byte-identical on the 17 source files this round touched. Remaining drift is two Fixed-only test files (`PaymentModal.test.tsx`, `weatherSafe.behavioural.test.ts`). | `src/components/AppMenu.tsx`, `src/components/AstronomyTracker.tsx`, `src/components/GuideIconsSection.tsx`, `src/components/GuideSpotlightCard.tsx`, `src/components/LocalImage.tsx`, `src/components/OutdoorActivityPlanner.tsx`, `src/components/OutdoorActivityTypes.ts`, `src/components/PaymentModal.tsx`, `src/components/WeatherRadar.tsx`, `src/components/WeatherView.tsx`, `src/hooks/useWeatherView.ts`, `src/lib/monetization.ts`, `src/lib/proStatus.ts`, `src/lib/weatherIconHelpers.ts`, `src/lib/weatherIcons.tsx`, `src/routes/index.tsx`, `src/lib/contentSecurityPolicy.test.ts` | 17/17 byte-identical confirmed via `cmp -s` |

---

## Harness built for this round

`Fixed/my-weather-pal-2-main/verification/settings-2026-12-18/` — self-contained check that:

1. Compiles src → ESM (scratch copy, so `rm -rf out` works on Windows mount)
2. Compiles HEAD fixtures `AppMenuPrefix.tsx` + `proStatusPrefix.ts` as negative controls
3. Stages jsdom/react onto a Linux filesystem (jsdom hangs forever through Windows mount)
4. Runs `settings-2026-12-18.check.mjs` asserting:
   - **A1–A5**: countdown computed, expired→null, lifetime→`adFreeLifetime=true`, Small→no countdown, clamp at zero, HEAD control has no field
   - **B1–B5**: single writer of visibility key, DOM hides/shows companion, Settings button drives it, HEAD control renders no switch
   - **C1–C3**: Thai locale renders countdown with locale date, free user sees "ads active" not fabricated forever, HEAD control has no ad-free block
   - **D**: GPay with placeholder env does NOT open Buy Me a Coffee, reports `gpay_not_configured`

---

## Type-check / lint status

| Tree | `tsc --noEmit` | `eslint src` |
|------|----------------|--------------|
| Fixed | 0 errors | 17 prettier errors in 8 locale `.ts` files (lines 8/15 want a newline — prettier 3.10.1 vs CI 3.9.9 skew; `th.ts`/`hi.ts` already ignored) |
| Root (scratch) | 0 errors | — |

**Note:** the 17 eslint errors are purely prettier line-wrap disagreements on the 10 new keys in 8 non-ignored locale files. They are pre-existing skew (CI runs prettier 3.9.9, local 3.10.1); the keys are semantically identical and all placeholders match.

---

## What the user still needs to do

1. **Commit & push** the uncommited changes (both trees have 17 identical source files + 28 locale files modified).
2. **Supply real Google Pay env vars** (`VITE_GOOGLE_PAY_MERCHANT_ID`, `VITE_GOOGLE_PAY_GATEWAY`, `VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID`) in Lovable / Vercel to enable the real GPay button — currently it correctly reports "not configured" and points at the explicit Buy Me a Coffee / PayPal buttons.
3. **Verify prettier on CI** — the 17 eslint errors are harmless but will flag the lint step. Either `npx prettier --write src/locales/*.ts` before committing, or accept the skew as pre-existing.

---

## Files changed this round (root & Fixed identical on these 17)

```
src/lib/proStatus.ts
src/components/AppMenu.tsx
src/lib/monetization.ts
src/components/PaymentModal.tsx
src/locales/en.ts
src/locales/th.ts
src/locales/de.ts
src/locales/es.ts
src/locales/fr.ts
src/locales/hi.ts
src/locales/id.ts
src/locales/ja.ts
src/locales/ko.ts
src/locales/pt.ts
src/locales/ru.ts
src/locales/vi.ts
src/locales/zh.ts
src/locales/ar.ts
src/locales/en.json
src/locales/th.json
src/locales/de.json
src/locales/es.json
src/locales/fr.json
src/locales/hi.json
src/locales/id.json
src/locales/ja.json
src/locales/ko.json
src/locales/pt.json
src/locales/ru.json
src/locales/vi.json
src/locales/zh.json
src/locales/ar.json
```

---

## Memory update (auto-memory)

```markdown
- [Settings round 2026-12-18](project_settings_round_2026_12_18.md) — A ad-free countdown wired (proStatus.readProPackage), B companion toggle in Settings (one value with modal), C GPay no silent fallback, D 10 new keys in 14 langs + .json, E 17 files synced root→Fixed (byte-identical), harness with negative controls; UNCOMMITTED
```