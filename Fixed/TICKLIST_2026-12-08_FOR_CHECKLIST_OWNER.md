# Tick List for CHECKLIST_2026-12-07.md Owner — 2026-12-08 Sync Verified

These items are **done in both Fixed AND root** (previously only Fixed). Tick them in the master checklist:

## §1 P0 Durability

- [x] **P0 · DONE — Delete the stale git lock** (done 2026-12-07)
- [x] **P0 · DONE — Commit the uncommitted work** (done 2026-12-07)
- [x] **P0 · DONE — Four files in no commit** (radarDict, securityHeaders, skyTheme, storageSchema — now tracked)
- [ ] **P0 · YOU — Today's entire PWA fix** → **NOW IN ROOT** (this sync)
- [x] **P0 · DONE — Backups** (tracked)
- [x] **P0 · DONE — Push not same as commit** (origin/main = main = bb1fb04 as of 2026-12-07)

## §2 P1 Broken for User

- [x] **P1 · ME — Gallery TDZ crash** → **ROOT ALREADY HAD FIX** (092211f)

## §3 P2 Monetisation

- [x] **P2 · ME — Promo code normalisation / spaced redeem**
- [x] **P2 · ME — tierIdForTier returns null for unknown tier**
- [x] **P2 · ME — Promo expiry uses local midnight**
- [x] **P2 · ME — Paid ad-free expiry is now the authority**

## §4 P3 Security

- [x] **P3 · ME — AI server function input validation + rate limit** (inputGuards.ts wired)
- [x] **P3 · ME — Client-side throttle on AI gallery button**

## §5 P4 PWA

- [x] **P4 · ME — Cache trimming evicts offline shell** → **FIXED: four caches, PROTECTED_SHELL_URLS**
- [x] **P4 · ME — Unbounded growth / dead isApi()** → **FIXED: /\_serverFn/ match, capped branches**
- [x] **P4 · ME — VITE_ENABLE_OFFLINE no-op** → **FIXED: flag now gates cache branches**
- [x] **P4 · ME — Offline works but user never told** → **FIXED: offline_cached banner in WeatherView**
- [x] **P4 · ME — SW update silent / re-registration skipped** → **FIXED: controllerchange reload + registration.update()**

## §6 P5 Data Correctness

- [x] **P5 · ME — Rain threshold unit-corrected** (inches → mm before 10 mm threshold)
- [x] **P5 · ME — OutfitRecommendation cloudy≠windy** → **FIXED: windKmh ≥ 40 km/h branch above temp**
- [x] **P5 · ME — Weekday off-by-one** → **FIXED: date + T12:00:00 + i18n.language**
- [x] **P5 · ME — Polar sunrise fabrication** → **FIXED: hasSunData=false, "--:--"**
- [x] **P5 · ME — rainNext48h combines two days** → **FIXED: 1-(1-today)\*(1-tomorrow)**
- [x] **P5 · ME — skyKey → skyTheme bridge** → **ADDED: skyValueFromWeatherKey()**

## §7 P6 i18n

- [x] **P6 · ME — 7 i18n keys added to all 14 locales**
- [x] **P6 · ME — 2 more missing keys fixed** (outfit_chip_sunglasses, cond_rain_showers)
- [x] **P6 · ME — rain_today label for laundry/picnic**

## §8 P7 Tests/CI/Deps

- [x] **P7 · ME — localStorage mock types correctly** (test-globals.d.ts)
- [x] **P7 · ME — localStorage empty catches logged** (wallpaperStorage.toSafeSavedItem)

---

**Verified against root's own files (not Fixed):**

- `tsc --noEmit` with exclude: **0 app-code errors**
- `manifest.check.mjs`: **13/13 PASS**
- `sw-behaviour.check.mjs`: **36/36 PASS**
- Negative control (pre-sync backup): manifest **10/13 FAIL**, SW **FAIL at load** (single cache)

**Root's gallery is untouched** — `useGallerySlots.ts` already had the TDZ fix; `AiGalleryModal.tsx` still uses `useAiGalleryModal` hook architecture.
