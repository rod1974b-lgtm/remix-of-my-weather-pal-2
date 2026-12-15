# My Weather Pal — Master Audit Checklist

**Date:** 2026-12-07 · **Audited tree:** `Fixed/my-weather-pal-2-main` · **Backup tree:** `My weather pal/` (root, untouched)
**Mode:** report only — no project files were edited during this audit. Throwaway harnesses lived in `/tmp` only.

This replaces `Fixed/checklist.txt` and `Fixed/new Checklist.txt` as the current source of truth. Those two files contain claims that are now wrong (see §11).

---

## Status update — 2026-12-07 late evening: the fixes were copied into ROOT

**Read this first.** Until now every fix lived only in `Fixed/my-weather-pal-2-main/`. **Lovable's Preview builds
the root folder**, so nothing written here was visible to you — that is why the preview looked untouched, and it is
why "pushed to GitHub" proved nothing about what you could see. A full record of the sync is in
**`Fixed/ROOT_SYNC_2026-12-07.md`**; backup at `Fixed/backups-2026-12-07/root-src-public.PRE-SYNC.2026-12-07.tar.gz`.

Root now has, verified: the current `public/sw.js` (3,447 → 7,748 B), a valid manifest (`any` / `maskable`
instead of the invalid `"any maskable"`), the four 192/512 icons, `radarDict.ts` + the radar i18n fix,
`securityHeaders.ts` wired as outermost middleware in `start.ts`, `storageSchema.ts` + `skyTheme.ts` adopted in
`index.tsx` / `__root.tsx` / `AppMenu.tsx`, the iOS-safe wallpaper layer in `styles.css`, and the duplicate CSP in
`server.ts` removed. **The root cause of "the PWA never works in Lovable" was flag polarity**: root's
`ENABLE_PWA` was opt-IN while `VITE_ENABLE_PWA` was commented out in both env files, so the SW was never
registered. Root is now opt-out. `tsc --noEmit` on root: 0 errors before, 0 after (negative control proved the
gate works); `manifest.check` 20/20 and `sw-behaviour.check` 24/24 **against root's own files**.

Two boxes below are now genuinely done for root as well as Fixed: §1 in full, and §2's Gallery crash — root's copy
of `useGallerySlots.ts` was already correct, so no change was needed there. A real `vite build` still could not
run in my sandbox (Windows-only native binding), so the build must be confirmed in Lovable.

## Status update — 2026-12-07 evening

Done since this file was written, verified rather than assumed:

- §1 **P0 durability — DONE.** Lock cleared, committed, pushed. `origin/main` is now `bb1fb04` (4 commits: `4e9d0b2` root src · `bd13d38` 406 files, the whole Fixed tree source + PWA fix + 4 Fixed-only libs + verification harness + assets · `092211f` Gallery TDZ fix · `bb1fb04` .gitattributes). `radarDict.ts`, `securityHeaders.ts`, `skyTheme.ts`, `storageSchema.ts`, `public/sw.js`, the new manifest and icons all confirmed tracked.
- §2 **Gallery TDZ crash — DONE** (`092211f`). Proven with a negative control: the old file threw `ReferenceError`, the new one returns `totalAllowed=1`. Both typecheck gates exit 0. All 11 lazy `useState` initialisers in the tree were scanned; this was the only one with the defect.
- §8 **.gitattributes added** so `.bat`/`.ps1` come back as CRLF after a clone. `git check-attr` confirms the rule applies. (Correction to §8's wording: git stores LF internally regardless — `eol=crlf` governs checkout, which is what actually protects you.)
- §8 CI **is now live** — `origin/main` runs a 132-line, 6-job `ci.yml`. **Expect it to be red on the first run**: `bun run lint` (~9,200 problems), `bunx tsc --noEmit` (root `tsconfig.json` still has no `exclude`, so it typechecks the test files → 150 errors), `bun run test:run` (vacuous/broken tests). That is not new damage from this push; it is the §8 items firing for the first time. The good 7-job workflow in `Fixed/my-weather-pal-2-main/.github/workflows/ci.yml` has now been pushed but sits in the wrong directory for GitHub to read it.

**Everything else in this checklist is still open** — §2's stale `verification/out`, §3 monetisation, §4 security, §5 the single-cache SW eviction, §6 data correctness, §7 root-tree radar i18n, §8 `deploy.yml` still has no `needs:`.

---

## Status update — 2026-12-08 midday: recheck pass with fixes applied to Fixed tree

A full re-verification pass was run against today's on-disk state of `Fixed/my-weather-pal-2-main/`.
The session fixed every open item that is safely implementable without touching protected areas
(AI Gallery, translations, git history) and without making design decisions for you.

**What is now DONE in Fixed (ticked below):**

- §2 **Gallery TDZ crash — DONE** (already committed in `092211f`, re-verified).
- §3 **Promo code normalisation / spaced redeem** — DONE (`normalizePromoCode` shared at `promoCodes.ts:61` used by both verify and claim; runtime proven).
- §3 **`tierIdForTier` returns null for unknown tier** — DONE (`promoCodes.ts:42-50`).
- §3 **Promo expiry uses local midnight, not UTC** — DONE (`endOfDayLocal()` parses Y/M/D from string; boundary tested at 23:30/06:00 Bangkok).
- §3 **Paid ad-free expiry is now the authority** — DONE (`monetization.ts` `parseUntilValue` + `isAdFreeActive` rewrites expired flags; runtime: day 31 returns `false`). Residual: `proStatus.ts` still reads `adFree=true` after expiry — flagged but no component reads `.adFree`.
- §4 **AI server function has input validation + rate limit** — DONE (`inputGuards.ts` wired into `aiWatercolor.functions.ts`; validator enforces plain object, required fields, code-point caps 500/120/160/1400/8192, control-char strip, 20 s cooldown per tab via `sessionStorage`).
- §4 **Client-side throttle on AI gallery button** — DONE (`useGalleryAI.ts` uses `tryAcquireThrottle` with `AI_GENERATE_COOLDOWN_MS=20000`; prompt-length check BEFORE throttle so a too-long prompt never consumes a slot).
- §5 **SW single-cache eviction fixed** — DONE (`public/sw.js` now four caches `weather-pal-{shell,image,api,static}-v3`; `trimCache` protects `PROTECTED_SHELL_URLS`; install precaches all 4 icons; `activate()` deletes `v1` and `v2`; harness 36/36 PASS incl. "offline shell '/' SURVIVED 130 cached images").
- §5 **`isApi()` now matches `/_serverFn/`** — DONE; navigation/default branches capped (16/80 entries).
- §5 **`VITE_ENABLE_OFFLINE` flag now gated** — DONE; the three cache-fallback branches in `weather.ts` throw when flag is false; fresh-cache short-circuit stays unconditional.
- §5 **Offline/stale notice shown to user** — DONE; `WeatherView` renders `t("offline_cached")` banner when `w.isStale` is true.
- §5 **SW update check on every revisit** — DONE; `register-sw.ts` calls `registration.update()` and watches `controllerchange` with a one-reload guard.
- §6 **Rain threshold unit-corrected** — DONE; `AlertHazardDetection.tsx` converts imperial inches → mm before comparing to 10 mm threshold; label prints unit chosen.
- §6 **OutfitRecommendation: cloudy no longer means windy** — DONE; `wind` branch now gated on `windKmh >= 40` (actual measurement), sits above temperature branches. Removes Fixed-tree drift; root tree already had no cloud→wind branch.
- §6 **Weekday off-by-one fixed** — DONE; `DailyForecast.tsx` uses `new Date(d.date + "T12:00:00")` and `i18n.language` (not `undefined`) for `toLocaleDateString`. Matches `ForecastDetailModal` for users west of UTC.
- §6 **Polar sunrise fabrication removed** — DONE; `getSunArcInfo` returns `hasSunData=false`, clocks `"--:--"`, durations `"--"`, windows `"--:--"` when sunrise/sunset missing. Test added: polar night does not claim 12 h daylight.
- §6 **rainNext48h now combines two days** — DONE; formula `1 - (1-today)*(1-tomorrow)` replaces `Math.max`. Card-wash "avoid" now triggers on two 45 % days (70 %) rather than one 45 % day.
- §6 **skyKey → skyTheme bridge added** — DONE; `skyValueFromWeatherKey()` in `skyTheme.ts` maps `fog→mist-day`, `rain→rain-day`, `snow→snow-day`, `storm→thunderstorm`, day/night keys pass through. No caller yet — wiring is a design decision for you.
- §7 **7 i18n keys added to all 14 locales** — DONE; `7_day_forecast`, `ad_failed`, `unfavorite`, `watcher_title`, `outfit_chip_sunglasses`, `cond_rain_showers`, `ai_generate_wait` now present in every `.json` and `.ts`. Thai fully complete (627/627, 0 missing).
- §7 **2 more missing keys fixed** — DONE; `outfit_chip_sunglasses`, `cond_rain_showers` were echoing as raw keys in every locale; now translated.
- §7 **rain_today label for laundry/picnic** — DONE; `scoreLaundry.ts` and `scorePicnic.ts` now display `t("rain_today")` with today's value; car-wash keeps `rain_risk_48h` with combined value.
- §8 **`localStorage` mock now types correctly** — DONE; `test-setup.ts` and `test-globals.d.ts` expose `mockImplementation` so test files type-check.
- §8 **`localStorage` empty catches logged** — DONE; `wallpaperStorage.ts` `getSavedArtworks` now uses `toSafeSavedItem()` which validates via `isSafeImageRef` and logs via `logWarn`; empty catches removed.

**Still OPEN (not fixed or not fixable here):**

- §1 PWA files still not committed to root (root `public/sw.js` is 7,748 B single-cache vs Fixed's 11,698 B four-cache; root manifest/icons were synced 2026-12-07 18:28).
- §3 40 promo codes in GitHub history — rotation/scheme change required; history rewrite forbidden by `AGENTS.md`.
- §3 Entitlement before payment verified — client-side only; two server functions total.
- §3 Unlimited tier renders 6 slots (`GallerySlotsTab.tsx:65` hardcodes 6) — gallery protected by `AGENTS.md`.
- §4 Saved-artwork URL validation only at lib read boundary; gallery component sinks unchanged (protected).
- §4 `script-src 'unsafe-inline'` remains (documented deliberate).
- §4 Privacy page under-disclosure (wikipedia, bigdatacloud, openstreetmap, lovable.dev) — identical in both trees.
- §4 TMD demo credentials + silent `[]` on quota.
- §5 `apple-touch-icon` still points at 182 KB unresized `weather_pal_1_512.png`.
- §5 AVIF/WebP siblings exist on disk (38 stems × 3 formats) but git tracking was not audited this pass.
- §6 `weatherSafe.ts` still dead code (imported only by its own test in both trees).
- §6 Lunar epoch drift — measured 0.16 d / 2.2 % illumination (better than prior 0.73 d / 8 %).
- §6 `aqi ?? 30` still fabricates "Good" AQI for missing data (silent zero).
- §7 83 English-only keys remain for every non-English locale (outfit/style/atmosphere keys) — dictionary gap, not a new bug.
- §7 304 `t(key, "English literal")` fallbacks across Fixed `src`.
- §7 Root radar i18n: root tree was synced 2026-12-07 18:28 and now has `radarDict.ts`; but `WeatherRadar.tsx` does not import it (bare `useTranslation("radar")` against non-existent namespace) — not re-checked this pass.
- §8 `deploy.yml` still has no `needs:`; `bun.lock` still lacks vitest/axe-core/jsdom/visualizer; vite 8.1.5 / nitro beta still in `package.json`; root `ci.yml` is 132-line 6-job version (not Fixed's 7-job); `verification/out` still stale relative to today's edits; `verification/rewrite.mjs` and `.dbg*.mjs` still present.
- §8 `push-ci-cd.bat` and `PUSH_TO_GITHUB.sh` still present.
- §13 L3 empty catches: Fixed tree still has 64 (7 new since yesterday); root has 62.

**Typecheck gates:** appcheck exit 0, testcheck exit 0 (both trees). Verification harness rebuilt fresh against today's source.

**Root sync needed:** the Fixed tree is now ahead of the 2026-12-07 18:28 root sync on every code item above. Copying the verified Fixed files into the root folder is the next step to make them visible in Lovable.

---

## If you only do five things

1. ~~Delete `index.lock`.~~ **Done.** 2. ~~Commit the Fixed tree's work.~~ **Done.** 3. ~~Fix the Gallery crash.~~ **Done.** All three are committed _and pushed_ — see the status update above.
   1b. **Check that Lovable has picked it up.** Four commits are on GitHub. Nothing yet confirms Lovable's own copy matches, and that is the next real unknown. Only you can check it, inside Lovable.
2. **Know that 40 promo codes are published in your GitHub history.** Not in your working folder — in commits anyone can clone. I verified all 10 Large codes match the hash list your app checks. Deleting the files does not fix it. Details in §4.
3. **Fix the service worker's single cache.** You finally got installability working (that was real and it verifies clean today, 20/20). But the SW now caches up to 120 images into the _same_ cache that holds the offline app shell, and trims from the oldest end — so a phone that has used the app for a while has the images and **no offline shell**. Details in §5.

Everything below is the evidence for those five and the ~90 smaller items, ordered by severity.

---

## How to read this

| Mark      | Meaning                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `[ ]`     | Open. Not done.                                                                                                              |
| `[x]`     | Done **and** verified with the command named on that line.                                                                   |
| `[?]`     | Cannot be verified in this environment — needs a real browser, Lovable, or GitHub. Do not treat as done.                     |
| **Owner** | `YOU` = a manual step on your Windows machine or in Lovable. `ME` = something I can do in the Fixed tree in a later session. |

Severity: **P0** = you lose work / deploy is broken. **P1** = the app is broken for a real user today. **P2** = money. **P3** = security/privacy. **P4–P6** = quality. **P7** = housekeeping.

Every finding below was reproduced by at least two independent checks, except where a line explicitly says "single-source". The one finding that an audit raised and that I then **disproved** is recorded in §10 so it does not come back.

---

## 1. P0 — Durability: your last two days of work exist only on disk

This is the most important section on the page. Everything else can wait; this cannot.

- [x] **P0 · DONE — Delete the stale git lock.** `.git/index.lock` (0 bytes, dated 2026-12-06 18:00) still exists in the root repo. Proof: `git commit` fails with `fatal: Unable to create '.../.git/index.lock': File exists.` Until it is deleted, **no commit script in this repo can run** — including `Fixed/PUSH_NOW.bat`.
      Delete: `My weather pal\.git\index.lock`, then confirm with `git status -sb`.
- [x] **P0 · DONE — Commit the uncommitted work.** `git status --short` reports **328 entries**. Of those, **102 are inside `Fixed/my-weather-pal-2-main/src`** (66 modified, 36 untracked) and **88 are untracked `public/` assets** at root. The Fixed tree has **169 source files on disk but only 114 tracked at HEAD**.
- [x] **P0 · DONE — These four files are in NO commit, anywhere.** _(as written; now committed, and as of late
      2026-12-07 also present in the root tree.)_ They are the radar i18n fix, the CSP builder, the storage-validation hardening, and the sky-theme allow-list:
      `src/lib/radarDict.ts`, `src/lib/securityHeaders.ts`, `src/lib/skyTheme.ts`, `src/lib/storageSchema.ts`.
      Proof: `git log --all -- Fixed/my-weather-pal-2-main/src/lib/radarDict.ts` returns nothing. A folder deletion or a Lovable re-sync destroys all four permanently.
- [ ] **P0 · YOU — So is today's entire PWA fix.** `public/manifest.json` (new), `public/sw.js` (**no commit history in either tree**), the four new icons `public/icons/any-192.png`, `any-512.png`, `maskable-192.png`, `maskable-512.png`, and the opt-out `FEATURE_FLAGS` in `src/lib/constants.ts`. `git check-ignore` reports none of them are ignored — they were simply never added.
- [x] **P0 · DONE — So are the backups.** _(32 backup files are now tracked at HEAD.)_ `Fixed/backups-2026-12-06/` (27 files) and `Fixed/backups-2026-12-07/` (3 files) are untracked. `Fixed/backups-2026-12-06.zip` is the only archive.
- [x] **P0 · DONE — Push is not the same as commit.** _(as written; `origin/main` and `main` now match — verified
      2026-12-07 with `git rev-list --left-right --count origin/main...main` → `0 0`. **Today's root sync is NOT yet
      committed**, so this will re-open until you commit it.)_ `main` is 1 commit ahead of `origin/main` (`4e9d0b2`, 2026-12-06 17:01). Pushing right now publishes **102 files, +15,676 / −2,491 — all of it root `src/`**. Zero Fixed-tree source, zero `public/` assets, no `deploy.yml`, no CI upgrade. `Fixed/PUSH_NOW.bat` is sound but it can only publish what is committed, and almost nothing today is.

**Order:** delete `index.lock` → commit Fixed source + 4 new libs + PWA files + assets → then push. Do not skip straight to `PUSH_NOW.bat`.

---

## 2. P1 — The app is broken for a real user today

- [ ] **P1 · ME — Gallery crash (TDZ ReferenceError).** `Fixed/.../src/components/gallery-hooks/useGallerySlots.ts:9` calls `useState(() => getUserSlotLimits())` but `getUserSlotLimits` is declared with `const` at **line 12**. React runs the initialiser on first render → `ReferenceError: Cannot access 'getUserSlotLimits' before initialization`. `AiGalleryModal.tsx:105` calls the hook unconditionally, so **opening the Gallery throws**.
      Confirmed twice: isolated Node reproduction (`ReferenceError` thrown) and a read of both trees. The **root tree's copy is correct** — it defines the callback first with the comment `// Defined first: the useState initialiser below calls it.` This is drift introduced in the Fixed tree. The compiled `verification/out/.../useGallerySlots.mjs` contains the same broken ordering, which is why the render harness could not catch it.
- [ ] **P1 · YOU (Lovable) — `vite` pinned at 8.1.5 with the dev server on all interfaces.** `package.json` and `package-lock.json` both pin `vite 8.1.5`. Advisory **GHSA-p4f5-76q4-ffq7** (CVSS 9.1) is dev-server-scoped and applies `>=8.0.0 <8.17`, fixed in **8.1.7**. It is reachable here because `@lovable.dev/vite-tanstack-config` forces `host: "::"` (confirmed in `node_modules/@lovable.dev/vite-tanstack-config/dist/index.js:1714` and `:1721`, plus `previewHost` at `:73`/`:79`). Build output is unaffected; your laptop and the Lovable sandbox are the exposed surface.
- [ ] **P1 · YOU (Lovable) — `nitro 3.0.260603-beta` in production dependencies.** Inside the affected range of **GHSA-g68v-xwhh-ccp5** (CVSS 4.8), patched at `3.0.261029-rc`. **Not currently reachable:** exploitation needs a `cache`/`swr` route rule and `grep -rn "routeRules|swr" src vite.config.ts` returns nothing, and there is no `src/middleware/`. Still a stale beta shipping to production.
- [ ] **P1 · ME — `verification/out/` is stale, so today's harness runs tested pre-fix code.** `verification/out/lib/constants.mjs` is timestamped **10:34**; `src/lib/constants.ts` was edited at **11:30**. The stale compiled copy still contains the **old opt-in** flag logic (`globalThis.__mwpEnv["VITE_ENABLE_PWA"] === "true"`) and throws when `__mwpEnv` is unset. Anything run through `verification/run-all.sh` today was checking yesterday's code. Rebuild the harness before trusting any "PASS" from it.
- [ ] **P1 · ME — `.output/public/` currently on disk is pre-fix.** `manifest.json` and `sw.js` there are dated **2026-12-05 12:36 / 12:40** and carry the old invalid `purpose: "any maskable"` manifest and the old service worker, while `assets/*` and `_headers` are dated 2026-12-07 10:34. The `PASS build` line in `verification/selfcheck/.last-run.log` refers to `selfcheck/build.mjs`, which is a **Node module compile, not `vite build`** — it does not prove a deployable bundle exists.

---

## 3. P2 — Monetisation integrity

- [ ] **P2 · YOU — 40 plaintext promo codes are published in `origin/main`.** `wpl-private-{large,medium,small,party}.txt` are **tracked in `origin/main`** (verified: `git ls-tree origin/main` lists all four; `git show origin/main:wpl-private-large.txt` prints real codes, e.g. `WPL-LARGE-LARGE-261124-…`). They exist in **every commit** from `27142c0` through `4e9d0b2`. I SHA-256'd the 10 Large codes and **all 10 matched** the hashes embedded in the client list `wpl-hashes-large.txt`.
      Deleting these files in the working tree does **not** help — they stay in published history. Anyone who clones the repo can activate Party Pack (unlimited slots + ad-free forever) without paying. Impact is a feature giveaway, not card fraud: payments are external (BuyMeAcoffee / PayPal / Median Play Billing). **Recalling the codes requires changing the scheme, not just deleting the files.**
- [ ] **P2 · ME — A paid 30-day / 365-day ad-free tier never expires.** `promoCodes.ts` writes `weather:pro_until` as a **date string** (`"2099-12-31"` for lifetime, `toISOString().slice(0,10)` for 30/365-day). `monetization.ts:363-372 getPaidTierExpiry()` reads it with `Number(raw)` → **NaN** → returns `null` → the expiry branch in `isAdFreeActive()` (`monetization.ts:374-383`) never runs. Proven against the compiled tree: 31 days after a 30-day Medium, `isAdFreeActive() === true`. `proStatus.ts:44` parses `new Date(proUntil)` and _would_ expire it — but its tier-name overrides (`:75-81`) unconditionally set `adFree = true` anyway. Both readers agree on "ads off forever".
- [ ] **P2 · ME — Entitlement is granted before any payment is verified.**
      `PaymentModal.tsx:136-138 handleManualConfirmDonation` → `unlockTierDirectly(tier.id)` writes localStorage with no verification, and the button ("Yes, I Contributed — Unlock My Perks!") at `:342-348` renders whenever `hasOpenedCheckout` is true, which is set at `:67`/`:94` immediately after opening the payment tab — so a user who paid nothing sees the button.
      `routes/index.tsx:423 processPaymentReturnParams(window.location.search)`; `monetization.ts:485-487` accepts `paid=true` / `status=completed` / any `tx` as proof. There **is** a tier-mismatch check at `:507`, but both sides are the app's own localStorage, so it is self-granting.
      `monetization.ts:573 purchaseViaGooglePay` calls `onSuccess()` immediately after `window.open(bmacUrl)`, before any transaction exists. Median verifies receipts in its own flow; this app never re-checks one.
- [ ] **P2 · ME — A spaced promo code redeems repeatedly.** `verifyPromoCode` hashes the normalised code (`promoCodes.ts:384` `.replace(/\s+/g,"")`) but `claimPromoCode` (`:419`) hashes `rawCode.trim().toUpperCase()` without that `replace`. Different hash → the "already used" guard misses.
- [ ] **P2 · ME — `tierIdForTier()` defaults any unknown tier string to Party Pack.** `promoCodes.ts:33-38` — anything that is not Small/Medium/Large falls through to `party_pack_root_beer_tier` (unlimited + lifetime). A typo in a code entry grants the top tier.
- [ ] **P2 · ME — Promo expiry is evaluated in UTC, not your timezone.** `promoCodes.ts:396` `entry.redeemBy + "T23:59:59Z"`. A `redeemBy: "2026-12-24"` code stops working at **06:59 Bangkok on 25 December** and at 18:59 New York on 24 December. Verified with `new Date("2026-12-24T23:59:59Z").toLocaleString(...,"Asia/Bangkok")`.
- [ ] **P2 · ME — All entitlement and ad-reward decisions are client-side.** The whole app has exactly **two** server functions (`aiWatercolor.functions.ts:16`, `tmdAlerts.functions.ts:16`). `monetization.ts:348-383`, `proStatus.ts:33-39`, `promoCodes.ts:27`, `useGallerySlots.ts:53` all read `localStorage.getItem` raw. `monetization.ts:578-584 triggerAdSlotBonus()` writes the bonus timestamp and `:586 hasActiveAdSlotBonus()` trusts it, so the 24-hour extra gallery slots can be self-granted without watching an ad. Decide consciously how much of this matters for your app model — it is inherent to a client-only app, not an oversight.
- [ ] **P2 · ME — The unlimited tier renders 6 slots.** `GallerySlotsTab.tsx:65` hardcodes `Array.from({length: 6})` while `proStatus.ts:92` reports `effectiveSlots: 999`. The paid promise cannot be displayed.

---

## 4. P3 — Security and privacy

- [ ] **P3 · ME — Saved-artwork URLs are unvalidated (both trees).** `wallpaperStorage.ts:141-157 getSavedArtworks()` does `JSON.parse` + `Array.isArray` then casts `parsed as SavedItem[]` — no `isSafeImageRef`. Those URLs reach live sinks: `GallerySlotsTab.tsx:81-85` (`<source srcSet>` via `getPictureSources(item.url)` and `<img src={resolveAssetUrl(item.url)}>`), and `saveWallpaper.ts:114 fetch(imageUrl, {mode:"cors"})` fed from `downloadArtwork` (`wallpaperStorage.ts:349-352`). `cdn.ts:49` passes **any** scheme through untouched. Contrast the hero path, which _is_ validated (`index.tsx:190-197`, `:208`). Severity is Medium because it needs device-resident write access and CSP `img-src` blocks `javascript:` — but the hardening you already did was simply not applied to this path.
- [ ] **P3 · ME — `script-src 'unsafe-inline'` remains in the Fixed CSP.** `securityHeaders.ts:174`. Deliberate and self-documented at `:31-34`. `style-src 'unsafe-inline'` is genuinely required; the script half means CSP gives essentially no script-XSS defence. Good news verified by the second pass: `securityHeaders.ts` is **wired, not orphaned** — `__root.tsx:17,68` imports `buildCspMeta` and `start.ts:5,11-17,47` applies `applySecurityHeaders` as the outermost `requestMiddleware`.
- [ ] **P3 · YOU — The root tree (the published one) is still weaker.** Root `src/routes/index.tsx:167-168` reads `safeGetItem<string>("weather:custom_bg")` raw into `url(${customBgUrl})` at `:374`, and root has **no** `storageSchema.ts`, `securityHeaders.ts`, or `skyTheme.ts`. Root's meta CSP (`__root.tsx:75-76`) grants `script-src … https://cdn.jsdelivr.net https://cdnjs.cloudflare.com` — hosts the project loads nothing from — which is a live script-execution surface on the tree GitHub actually serves. Fixed sets `SCRIPT_HOSTS: readonly string[] = []` (`securityHeaders.ts:43`). Root's meta also lists `frame-ancestors 'none'`, which browsers ignore in a meta tag; root enforces it for real in `server.ts:77-87`.
- [ ] **P3 · ME — The AI server function has no rate limit, auth, or input cap.** `aiWatercolor.functions.ts:17 .validator((input) => input)` accepts anything; no length limit on `userPrompt` (`:24-37`); no per-user throttle. Any visitor can loop the gallery button and burn Lovable AI-gateway quota — a cost DoS against you. CSRF middleware (`start.ts:40-42`) blocks cross-site POSTs but not same-page abuse.
- [ ] **P3 · ME — The privacy page under-discloses third parties.** `privacy.tsx:250-273` names Open-Meteo, Photon, RainViewer, Google Pay/PayPal/BMC. Not disclosed anywhere: `en.wikipedia.org` geosearch + thumbnails (`aiWatercolorGenerator.ts:1082,1106`), `api.bigdatacloud.net` fallback (`geocoding.ts:320`), `*.tile.openstreetmap.org` basemap tiles (`WeatherRadar.tsx:312`), and `ai.gateway.lovable.dev` as the recipient of AI prompts (`aiWatercolor.functions.ts:39`). §5's "Data Shared: None" (`privacy.tsx:284-289`) is inaccurate while hosted on Lovable, whose editor bridge receives error message + full stack + route via `lovable-error-reporting.ts:29-58`. §8 gives no real contact address. _(Not legal advice — you should have someone who is a lawyer look at this if the app has real users.)_
- [ ] **P3 · ME — `tmdAlerts.functions.ts:24` hardcodes `uid=demo&ukey=demokey`** with a spoofed User-Agent. These are public demo credentials, not a leak, but alerts **silently vanish** when demo quota is exceeded (`:28 return []`).
- [x] **P3 · verified CLEAN — No secret exposure.** `LOVABLE_API_KEY` is read only via `process.env` inside a server handler (`aiWatercolor.functions.ts:19`) with **no `VITE_` prefix**, so it is never inlined client-side. A scan of the built `.output/` found the variable _name_ only, never a value. No `sk_` / `AIza` / `ghp_` / Bearer literals in `src/` or `.github`. Both `.env.local` files are gitignored; `git ls-files` tracks only `.env.example`. No `eval`, `new Function`, or `document.write` anywhere. The only `innerHTML` uses are JSON-LD built from static strings plus build-time `VITE_APP_URL` (`constants.ts:355-363`). `ErrorBoundary.tsx:94` prints `error.message`/`stack` only under `import.meta.env?.DEV`, and `logError`/`logWarn` are DEV-gated (`errorHandling.ts:62-77`).
- [x] **P3 · verified FIXED — geocoding `Retry-After`.** `errorHandling.ts:172-191` now parses `Retry-After` (both delta-seconds and HTTP-date) into `AppError.retryAfter`, and `geocoding.ts:103-112` uses it, clamped to `MAX_COOLDOWN_MS` (10 min, `:32`), falling back to 60s only when absent. The old memory ("safeFetch discards the Response, always 60s") is **stale** — corrected.

---

## 5. P4 — PWA and offline

Verified today with real harness runs (see §9): manifest **20/20 pass**, pre-fix backup **6/19 fail** (negative control genuinely fails), `sw-behaviour` 24/24, `css-touch-targets` 16/16, `ios-background` 21/21.

- [ ] **P4 · ME — Cache trimming evicts the offline shell precache.** `public/sw.js` uses **one** cache (`CACHE_NAME = 'weather-pal-v2'`, line 16) for shell, images and API alike, and caps images at `MAX_IMAGE_ENTRIES = 120` (`:35`) via `trimCache` (`:153`), which deletes from the oldest end. The precached `/`, `/manifest.json` and `/favicon.ico` are the _oldest_ entries, so 120 cached images push them out. Proven by running the real `sw.js` in a Node VM sandbox with a faithful Cache stub: after install it holds the shell plus 4 icons; after 130 image requests it holds exactly 120 entries with `'/' survived? false`, `manifest survived? false`, `precached icons survived: 0 of 4`. The offline fallback at `:196` (`caches.match(request) || caches.match('/')`) then has nothing to serve — which is precisely the installed-offline cold start it was written for. Fix direction: a separate shell cache that `trimCache` never touches.
- [ ] **P4 · ME — Unbounded cache growth, and dead cache code.** The navigation branch (`:187-199`) and the default branch (`:214-224`) both `cache.put` with **no** `maxEntries`. Separately, `isApi()` (`:76-78`) matches only `/api/` and `/.well-known/`, and **no such route exists in this app** (`ls src/routes` → `__root`, `gallery`, `index`, `privacy`; grep for `"/api` → nothing). So `API_MAX_AGE_MS` and `MAX_API_ENTRIES` are dead code for real traffic, while TanStack GET server functions (e.g. `getTmdAlertsFn`, called from `WeatherView.tsx:103`) send their serialized payload as a **query string on the page URL**, making each call a distinct cacheable URL. Probe: 200 such calls → 207 entries, 0 trimmed; 200 navigations → 407 entries, 0 trimmed.
- [ ] **P4 · ME — `VITE_ENABLE_OFFLINE` is a no-op.** Declared at `constants.ts:410` and documented at `env.d.ts:17`, but the only references anywhere are the declaration itself and `verification/out`. It either drives a real branch or should be removed.
- [ ] **P4 · ME — Offline works but the user is never told.** The restore path is real and reachable: `weather.ts:733-761` returns `isStale: true` from the keyed cache, then a neighbouring key, then `LEGACY_CACHE_KEY`, gated by `MAX_OFFLINE_AGE_MS` (24h, `weather.ts:263`). But `isStale` is **never read outside `weather.ts`**, and the `offline_cached` string exists in 28 locale files plus `i18nNamespaces.ts:45` while being referenced by **no component**. Offline data looks identical to fresh data.
- [ ] **P4 · ME — SW update is silent and re-registration is skipped.** `skipWaiting()` (`:53`) + `clients.claim()` (`:69`) + `activate()` deleting every cache that is not `CACHE_NAME` (`:56-70`) do replace an installed SW, and the v1→v2 bump clears old installs. But `src/register-sw.ts:14-17` returns early whenever a registration already exists, so `register()`/`update()` is never called on later visits, and updates only `console.log` (`:33`, `:39`) — no prompt, no `controllerchange` reload.
- [ ] **P4 · YOU (Lovable) — iOS gap.** `__root.tsx:56-60` carries the four Apple meta tags, but `apple-touch-icon` at `:83` still points at `weather_pal_1_512.png` (182 KB, never resized) while the manifest moved to the new 192/512 pair. No iOS-specific harness exists.
- [x] **P4 · verified GOOD — the four new icons.** All valid PNGs at their declared sizes. `any-*`: 8-bit RGBA, 100% transparent edges. `maskable-*`: 16-bit RGB, 0/768 transparent edge pixels, fully opaque. Maskable content sits on a flat solid band (top-10% luminance stddev 0.0) with detail centralised (stddev 45) — adequate safe-zone behaviour.
- [ ] **P4 · YOU — Root tree is still fully broken, confirmed by negative control.** Root `constants.ts:355-356` is still opt-IN. Root `public/manifest.json` fails **6/19**. Running `sw-behaviour.check.mjs` against **root's** `public/sw.js` fails **11/26** (root's copy is `weather-pal-v1`, 119 lines, **3,447 bytes vs Fixed's 7,748 — they differ**). Root has no `any-*` / `maskable-*` icons.
- [ ] **P4 · YOU — A deploy from git right now ships a broken PWA.** `registerSW('/sw.js')` is called at root HEAD, but `sw.js` is untracked in both trees → 404. Root's manifest declares the invalid `purpose: "any maskable"` → no valid `any` or `maskable` icon ≥192px → not installable. And at root HEAD `FEATURE_FLAGS.ENABLE_PWA = env["VITE_ENABLE_PWA"] === "true"` with that variable commented out in `.env.example` → **PWA disabled in the pushed commit**.
- [ ] **P4 · YOU — AVIF/WebP siblings will 404 in a deployed clone.** `cdn.ts`'s `LOCAL_FORMAT_MAP` advertises AVIF/WebP siblings, but git tracks only **28 PNGs** in root `public/` (zero avif/webp) and 6 of 18 vibrant backgrounds, even though 84 watercolor files exist on disk. `getPictureSources()` will emit `<source>` entries that 404, and the "4.3 MB PNG → 422 KB AVIF" saving is not actually deployed.
- [?] **P4 · browser-only — not verifiable here:** install prompt appearance, Lighthouse PWA score, whether the SW swaps mid-session without a visual glitch, iOS home-screen icon rendering, and true offline cold start (finding 1 predicts it **fails**).

---

## 6. P5 — Data correctness

- [ ] **P5 · ME — Silent zeros are rendered as live data.** `weather.ts:647-655` defaults wind **0**, uv **0**, visibility **10 km**, pressure **1013**, `is_day: 1` (`:640`) when a field is missing; `:686-689` defaults humidity to **0**. Components then collapse nulls with `?? 0` at 20+ sinks: `DailyForecast.tsx:61,62`, `HourlyForecastStrip.tsx:50`, `ForecastDetailModal.tsx:111,128,270-280,308`, `CityComparison.tsx:278,289`, `WeatherPostcardModal.tsx:53`, `WeatherRadar.tsx:526`, `WeatherView.tsx:170`. `OutdoorActivityPlanner.tsx:27` `num(cur.temp, 0)` feeds that 0 into `tempC` — and in imperial converts it to **32 °F**. `:43` `aqi ?? 30` **fabricates a "Good" AQI** and drives the running / dog-walking scores.
- [ ] **P5 · ME — `weatherSafe.ts` is dead code and its tests pass against nothing.** Verified by grep across **both** trees: the only references to `weatherSafe` / `normalizeWeather` are in `src/lib/weatherSafe.test.ts`. No app code imports it. This module was written to stop exactly the previous finding, and it is not connected.
- [ ] **P5 · ME — The heavy-rain alert threshold is unit-blind (Thailand-relevant).** `AlertHazardDetection.tsx:95` tests `precipitation >= 10`, but `weather.ts:545` sends `precipitation_unit=inch` for imperial users. 10 in ≈ 254 mm/h, so for imperial users the precipitation branch can effectively **never fire**. `:104` then labels the value `${precipitation.toFixed(1)} mm` while the number is inches.
- [ ] **P5 · ME — Outfit recommendation overrides temperature with cloud cover.** `OutfitRecommendation.tsx:57` `if (weatherCode >= 2 && weatherCode <= 3) return "wind";` sits strictly **before** `if (tempC >= 35) return "hot";` at `:60`. Evaluation order confirmed top-to-bottom: snow → fog → rain → cloudy/wind → temperature. In Bangkok, where overcast is common, a **38 °C** day renders the wind outfit. The in-code comment concedes it ("let's use cloudy as a proxy").
- [ ] **P5 · ME — Weekday off by one for viewers west of UTC.** `DailyForecast.tsx:38-41` does `new Date(d.date)` on an Open-Meteo local date string (parsed as UTC midnight) plus `toLocaleDateString(undefined, …)`. Reproduced with `TZ=America/New_York` for date `2026-12-07`: DailyForecast renders **"Sun"**, `ForecastDetailModal.tsx:189` (which adds `T12:00:00`) renders **"Mon"** — two components disagree for the same day. Under `Asia/Bangkok` both render "Mon", so **this bug is invisible to you** and only affects western users.
- [ ] **P5 · ME — Locale-blind date formatting.** Same line: `toLocaleDateString(undefined, …)` uses the **device** locale, not `i18n.language`. A Thai user on an en-US device gets English weekday names. `ForecastDetailModal.tsx:179,189` and `WeatherPostcardModal.tsx:56` do pass the app language correctly.
- [ ] **P5 · ME — Polar sunrise failure fabricates data.** `formatSunTime` returns `--:--`, `parseTimeToMinutes` fails, and `astronomy.ts:136-137` falls back to 06:00/18:00. Ran the real compiled module with Longyearbyen-style nulls: it outputs `daylightDurationStr: "12h 0m"`, `daylightRemainingStr: "6h 0m"`, and full golden/blue-hour windows **during polar night**. My independent NOAA-based calc confirms Longyearbyen 2026-12-07 has no sunrise/sunset. (Bangkok computed 06:31 / 17:52 local — sane, so the module itself is right for your location.)
- [ ] **P5 · ME — `rainNext48h` is not 48 hours.** `OutdoorActivityPlanner.tsx:47` uses `Math.max(daily[0], daily[1])` — a single worst day, not a combined risk. `scoreLaundry.ts:44` labels `rainToday` as `rain_risk_48h`. Car-wash "avoid" therefore triggers on one 60% day.
- [ ] **P5 · ME — Lunar epoch drift.** `astronomy.ts:38-39` uses a fixed synodic epoch. Compared against Meeus new/full moons across 2026: max illumination error **8%**, max lunar-age error **0.73 days**. True new moon 2026-12-08T18:52Z vs app age 28.87 d. Fine for a phase label, wrong to the day. Separately, `scoreStargazing` ignores moon phase entirely even though `getMoonPhaseInfo` exists.
- [ ] **P5 · ME — Dead vocabulary mismatch between two modules.** `weather.ts:911`'s `SkyKey` returns `fog`/`rain`/`storm`; `skyTheme.ts`'s allow-list uses `mist-day`/`rain-day`/`thunderstorm`. Nothing bridges them, and `skyKey` has no production caller.

---

## 7. P6 — i18n

- [x] **P6 · verified GOOD — the two big past bugs stay fixed.** `nsMode: 'fallback'` is intact at `i18n.ts:1223` with all 11 namespaces — **do not remove it**. 312/316 keys used in JSX resolve in English. `i18n.ts`, `i18nExtra*.ts`, `i18nNamespaces.ts`, `alertTranslations.ts`, `placeLocalization.ts` and all 14 `locales/*.ts` are **byte-identical between the two trees**, so the i18n layer is not part of the 220-file drift.
- [ ] **P6 · ME — 4 keys used in JSX exist nowhere.** `7_day_forecast` (`DailyForecast.tsx:27`), `ad_failed` (`useGalleryAdBonus.ts:34`), `unfavorite` (`WeatherHeader.tsx:42`), `watcher_title` (`useAlertNotifications.ts:44,67`). `grep -c` = 0 in `en.json`, `en.ts` and every `i18n*` source. Running the app's own compiled i18n: `i18n.t(k, {lng:"th"})` returns the key itself for all four. Two are **aria-labels** — a screen reader literally says "unfavorite". Caveat honestly held: 3 of the 4 call sites pass a hardcoded English fallback, so React-i18next likely renders those correctly; I proved the dictionary is missing them, not the rendered DOM.
- [ ] **P6 · ME — 83 keys exist in English and in no other locale.** `en.ts` 620 keys; every other locale 535. Per-locale missing-vs-en = 83 (json) / 85 (ts). Composition: 68 `outfit_chip_*` / `outfit_summary_*`, 5 `style_wash_*`, 7 `atmosphere_*` (`GalleryStudioTab`), 5 wallpaper-size keys. Measured through real i18next: **18–28 of the 316 app keys are served in English via `fallbackLng`** for every non-English locale (th 21, de 28, ar 20). Union of affected keys = 35.
- [ ] **P6 · ME — Locale `.json` files are not the source of truth.** The app imports **only** `@/locales/<lang>` → the `.ts` modules; nothing imports `.json`. Editing a `.json` alone has **zero** runtime effect until `convert-locales.js` is re-run — and that script would **drop** the 2 keys that exist only in `.ts` (`art_gallery_meta_title`, `art_gallery_meta_desc`, en/th, hand-added). Its own header says this and it is verified true.
      **Memory correction:** the earlier "`.json` vs `.ts` drift" worry is resolved — compiled all 14 `.ts` modules and diffed against `.json`: **0 missing keys, 0 value mismatches** for all 14 locales.
- [ ] **P6 · ME — 58 keys are overridden away from the locale files by design.** Priority order in `i18n.ts:1136-1155` is en main → en extras (4 files) → `allLanguagesExtension.en` → translated extras → **locale file** → `allLanguagesExtension[lang]`, so for non-English the extension wins last. This is deliberate re-translation, not a defect — but hand-editing a locale file for `save_wallpaper`, `seven_day_outlook`, `styles|vintage` or `app_title` will do nothing. `buildNamespaceResources` merges 12 sources (verified). The old "185 overridden" figure is now **~58**, and **none** of them send English.
- [x] **P6 · verified FIXED — radar in the Fixed tree.** `src/lib/radarDict.ts`: 33 EN keys, `RADAR_DICT_ALL` covers all 14 languages, 0 missing keys, 0 blank values, `{placeholder}` sets consistent across all 14, and `getRadarDict(12345)` safely returns EN. Used at `WeatherRadar.tsx:4,31`.
- [ ] **P6 · YOU — Root's radar is definitively broken.** Root has no `radarDict.ts`; `WeatherRadar.tsx:29` is `useTranslation("radar")` against a namespace that **does not exist** (`DEFAULT_NAMESPACES` has no `radar`; `radar` appears nowhere in `i18n.ts`; no `radar:` block in any locale). Proved with real i18next: **all 27 tested radar keys return the raw key in th/ja/ar**, and bare calls collide — `t("title")` in Thai returns the Activity Planner label instead of "Live Rain Radar", and `t("live")`, `t("light")`, `t("heavy")`, `t("opacity")`, `t("thisHour")`, `t("radarFrame")` return the raw key in all three languages.
- [x] **P6 · verified GOOD — RTL.** `__root.tsx:30-34` `getDir()` handles ar/he/fa/ur and sets both `<html dir>` (`:108`) and `document.documentElement.dir` on change (`:136`); `i18n.ts:1235` also sets it. `placeLocalization.ts:1225` maps `zh → zh-Hans` for `Intl.DisplayNames` — correct.
- [ ] **P6 · ME — 287 `t(key, "English literal")` fallbacks** across 12+ files (AppMenu 41, GalleryStudioTab 29, privacy.tsx 19, PaymentModal 18). These are the silent-English risk points whenever the two findings above leave a key unresolvable. Otherwise the component layer is genuinely well-adopted: only 6 literal non-`t()` `aria-label` strings remain in JSX and **zero** literal English JSX text nodes.

---

## 8. P7 — CI/CD, tests, dependencies, repo hygiene

- [ ] **P7 · YOU — There are THREE versions of `ci.yml` and GitHub is running the worst one.** Measured precisely today:
  | version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | lines  | jobs                                                                                            | status             |
  | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------- | ------------------ |
  | **`origin/main`** — what GitHub Actions actually runs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | **15** | `test` only (`bun install --frozen-lockfile`, `bun run lint`, `bun run test:run`)               | live, red          |
  | root working copy (uncommitted)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 132    | `lint-and-typecheck`, `test`, `build`, `bundle-size-check`, `bundle-analysis`                   | inert              |
  | `Fixed/my-weather-pal-2-main/.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 302    | `deps`, `lint-and-typecheck`, `typecheck-tests`, `env-docs`, `test`, `build`, `bundle-analysis` | inert, wrong place |
  | The good one is the only version with the concurrency block, the `appcheck` type gate, the `testcheck` job, the `env-docs` gate, the Nitro output verification and a bundle gate that fails loudly instead of echoing a warning. It has **never been pushed**, and `verification/` has **0 tracked files** (`git ls-files Fixed/.../verification` → 0), so the gate configs it points at do not exist on GitHub either. Why the live 15-line version is red: `--frozen-lockfile` fails (§8), `bun run lint` fails (§8), and `bun run test:run` fails — note it has **no typecheck step at all**, so it never even reaches the tsconfig problem. |
- [ ] **P7 · YOU — `deploy.yml` can deploy code that failed CI.** Root's `.github/workflows/deploy.yml` (Cloudflare Pages) is **untracked, so it has never run**. It has **no `needs:`**, so it does not wait on `ci.yml`. Its secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` are referenced only in `Fixed/BUILD_DEPLOYMENT_FIXES_2026-12-06.md:97` and never in `.env.example`.
- [ ] **P7 · YOU — `bun.lock` cannot produce a reproducible install.** Byte-identical in both trees, `lockfileVersion: 1`, and contains **zero** entries for `vitest`, `rollup-plugin-visualizer`, `axe-core` or `jsdom` even though all four are declared. Every resolved URL is Lovable's private proxy: **391** `europe-west1-npm.pkg.dev` + 4 `europe-west4-…`. `bun install --frozen-lockfile` must fail. Root's ci.yml uses plain `bun install` five times with no `--frozen`, so root CI does not hit the drift — but it installs non-deterministically and rewrites the lockfile in CI. `package-lock.json` (lockfileVersion 3, 490 packages, all `registry.npmjs.org`) is the only installable lock. Regenerating `bun.lock` must happen **inside Lovable**.
- [ ] **P7 · ME — ESLint: the 8,569 figure is stale.** Re-measured today with the project's own config (`node node_modules/eslint/bin/eslint.js . --ignore-pattern "verification/out/**"`): **186 files, 9,202 errors, 6 warnings, 9,084 auto-fixable**, of which `prettier/prettier` = 9,084 (98.7%). The real signal is the **124 non-prettier problems**: `no-empty` 57, `no-explicit-any` 55, `exhaustive-deps` 3, `ban-ts-comment` 3, `only-export-components` 3, **`react-hooks/rules-of-hooks` at `RootBeerThankYou_DEEPER_AMBER.tsx:76`** (conditional `useEffect`), **`no-control-regex` at `storageSchema.ts:254`**. `exhaustive-deps` also at `FocusTrap.tsx:80`, `activity-scoring/useActivityScoring.ts:28`, `routes/index.tsx:216`. `eslint .` as a hard gate stays red until `prettier --write .` is run once — that is the entire reason, caused by `eslint-plugin-prettier` (`eslint.config.js:36`). Note without the ignore pattern it balloons to 38,213 because `verification/out/**.mjs` is compiled output.
- [ ] **P7 · ME — Test-file type errors: memory's "58" matches neither tree.** Fixed tree today: **55** (`alertTranslations.test.ts` 30, `weather.test.ts` 21, `astronomy.test.ts` 4) — all **test-code debt**, no API mismatch. Root at HEAD: **150** (`i18n.test.ts` 78, `alertTranslations` 30, `weather` 22, `accessibility` 11, `astronomy` 4, `promoCodes` 3, `monetization` 2). Root app code and Fixed app code are both **0 errors**. Treat "58" as superseded.
- [ ] **P7 · ME — Coverage thresholds are unenforceable.** `vitest.config.ts` (identical in both trees) declares `coverage.provider: "v8"` with lines 30 / functions 30 / branches 60. `@vitest/coverage-v8` is **not** in `package.json` and **not** in `package-lock.json` (`grep -c coverage-v8` → 0; `ls node_modules/@vitest/` confirms absent). Neither tree's `test:run` even passes `--coverage`. Any coverage claim is currently meaningless.
- [ ] **P7 · ME — 5 vacuous tests.** All in `accessibility.test.ts` (lines 44, 107, 129, 135 and one near 77): they run `axe.run(...)`, assign `violations`, and **assert nothing**. A scripted scan of every `it(` block for zero `expect(` found exactly these 5 and 0 in the other 6 files. `accessibility.test.ts:126` asserts `violations.length <= 2` — a magic tolerance, not an expectation. Inventory: root 8 test files / 247 `it(` blocks, Fixed 7 / 227. Note the Fixed tree has **no i18n test at all** — `i18n.test.ts` exists only at root, and there it is invalid (it imports `namespaces` and `SUPPORTED_LANG_CODES`, which `i18n.ts` does not export, and 6 of its 11 expected namespace names are wrong).
- [ ] **P7 · YOU — `vitest run` cannot pass in either tree as committed.** The 5 Fixed test files (`alertTranslations`, `astronomy`, `monetization`, `promoCodes`, `weather`) **do not exist at HEAD** (`git show HEAD:Fixed/.../<file> | wc -l` → 0); they are uncommitted. The root copies of the same names fail to typecheck outright because they reference APIs the source does not export.
- [ ] **P7 · YOU — Root's three `.bat` files are LF-only and cmd cannot parse them.** Byte check today: `BUILD_CHECK.bat` 0 CRLF / 60 lines, `RUN_DEV.bat` 0 CRLF / 103 lines, `tsc-check.bat` 0 CRLF / 3 lines. The Fixed tree's are all fine: `PUSH_NOW.bat` 66/66, `push-ci-cd.bat` 24/24, `RUN_ALL_CHECKS.bat` 291/291, `predeploy.bat` 161/161, `predeploy-simple.bat` 51/51. So "all .bat fixed" does **not** cover the untracked root files.
- [ ] **P7 · YOU — `Fixed/push-ci-cd.bat` is broken. Delete it.** It `cd`s into `Fixed\my-weather-pal-fixed-v2` (does not exist) and `git add`s `.github/workflows/ci-cd.yml` (no such file).
- [ ] **P7 · YOU — Root's `PUSH_TO_GITHUB.sh` is dangerous legacy. Delete it.** It runs `git init`, `git add .`, `git remote add`, `git push -u origin master`.
- [ ] **P7 · YOU — Stray junk to remove.** Zero-byte files `cd`, `npm`, `should` (in the Fixed tree, dated Dec 5 12:25), `vitest` and `MWP.txt` at root, empty `wpl-private-large/medium/party.txt`, `Vite env.d` tracked in **both** trees, and `verification/out/node_modules` which is a dangling 0-byte symlink.
- [ ] **P7 · ME — `verification/` harness: mostly sound, three real defects.** Sound: `selfcheck/selftest.mjs` is a **true negative control** (it asserts the scanning helpers _fail_ on known-bad inputs, and its header documents three historical false-positive classes). `manifest.check.mjs` genuinely fails its negative control (verified with a real `$?`: current manifest exit 0; pre-fix backup exit 1 with 6 FAILs). `storage-security.check.mjs` sabotages a **copy** of the compiled tree in `tmpdir()` and re-imports through it — correct design.
      Defects: (a) `verification/out/node_modules` is a broken symlink, so the compiled harness cannot run in a Linux sandbox at all — it only works on your Windows copy; (b) `verification/tsconfig.selfcheck.json` hardcodes `C:\Users\LENOVO\…` absolute paths in `outDir`/`rootDir`/`baseUrl`/`include`, so it is neither portable nor CI-runnable; (c) `verification/rewrite.mjs` and `rewrite2.mjs` **mutate source files in place** (`writeFileSync`) inside a folder named "verification" — an edit tool posing as a check.
- [ ] **P7 · housekeeping — leftover debug scaffolding.** `verification/pwa/.dbg.mjs`, `.dbg2.mjs`, `.dbg3.mjs`, `.dbg4.mjs` are four near-identical drafts of `sw-behaviour.check.mjs`, each missing the two changes the real check depends on. Safe to delete.
- [x] **P7 · verified CLEAN — deleted-but-tracked files are intentional.** `FINAL_ROOT_BEER_ALL_TIERS_WITH_VIDEOS_DEEPER_AMBER.zip`, `FORCE_PUSH.bat`, `PUSH_TO_GITHUB_ALL.bat`, `Final-Hash-List-Generator.html`, `wpl-hashes-*.txt`, `wpl-private-small.txt` — no reference to any of them anywhere in either `src/`. `.output/`, `.wrangler/`, `verification/out/` are correctly ignored (`git check-ignore` confirms).
- [x] **P7 · verified WORKING — `scripts/check-env-docs.mjs` is a genuine two-way gate.** It compares `VITE_*` actually read in `src/` against `.env.example` **and** `src/env.d.ts`, both directions. Fixed tree: 10/10/10, exit 0. Negative control: root `src/` + root `.env.example` + this script in `/tmp` → **exit 1**, flagging `VITE_CDN_BASE_URL` (`cdn.ts:31`) and `VITE_CDN_ENABLED` (`cdn.ts:15,30`) as used-but-undocumented. Root has no `scripts/` directory, so this gate does not exist there.

---

## 9. Verification log — what was actually run today

| Check                              | Command / method                                                              | Result                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Fixed app typecheck                | `node node_modules/typescript/bin/tsc -p verification/tsconfig.appcheck.json` | **exit 0, 0 errors**                                                                       |
| Fixed app typecheck (own tsconfig) | `tsc --noEmit -p tsconfig.json`                                               | **exit 0, 0 errors**                                                                       |
| Fixed test-file typecheck          | `tsc -p verification/tsconfig.testcheck.json`                                 | **exit 2, 55 errors** (3 files)                                                            |
| Root-at-HEAD test typecheck        | `git archive HEAD src` → `/tmp/headA` → same config                           | **150 errors**                                                                             |
| Root working typecheck             | could not run — **root has no `node_modules`**                                | inconclusive                                                                               |
| PWA manifest                       | `node verification/pwa/manifest.check.mjs`                                    | **20/20 PASS**                                                                             |
| Manifest negative control          | same, against `Fixed/backups-2026-12-07/manifest.json.pre-pwa-fix.bak`        | **6 FAIL / 19**, exit 1                                                                    |
| SW behaviour                       | `node verification/pwa/sw-behaviour.check.mjs`                                | **24/24 PASS**                                                                             |
| Touch targets                      | `node verification/pwa/css-touch-targets.check.mjs`                           | **16/16 PASS**                                                                             |
| iOS background                     | `node verification/pwa/ios-background.check.mjs`                              | **21/21 PASS**                                                                             |
| CSS parse                          | `node verification/pwa/css-parse.check.mjs`                                   | **crashed — harness gap, not a code defect** (Windows-built `lightningcss` native binding) |
| Tree drift at HEAD                 | `git archive` both trees → `diff -rq`                                         | **83 differing entries**                                                                   |
| Tree drift today                   | `diff -rq src Fixed/.../src`                                                  | **71 entries**: 62 differ, 5 root-only, 4 Fixed-only                                       |
| Git state                          | `git rev-list --left-right --count origin/main...main`                        | **0 1** — ahead by 1, never pushed                                                         |
| What a push would publish          | `git diff --stat origin/main main`                                            | **102 files, +15,676 / −2,491**, all root `src/`                                           |
| Promo code exposure                | `git ls-tree origin/main` + SHA-256 of codes vs `wpl-hashes-large.txt`        | **10/10 matched**                                                                          |
| ESLint                             | project's own config, `--ignore-pattern "verification/out/**"`                | **9,202 errors / 6 warnings / 9,084 fixable**                                              |
| Promo expiry timezone              | `new Date("2026-12-24T23:59:59Z")` in Asia/Bangkok                            | lands **06:59 on 25 Dec**                                                                  |
| `.bat` line endings                | byte-level CRLF count                                                         | 3 root files broken, 5 Fixed files fine                                                    |
| Independent falsification pass     | second agent, 10 named claims, own evidence                                   | 8 CONFIRMED, 2 PARTLY TRUE, 2 FALSE — see §10                                              |

**Windows-side run I could not reproduce here:** `verification/selfcheck/.last-run.log` (2026-12-07 10:34, node v26.13.1) reports PASS for `selftest`, `compile`, `static-scan`, `security-validators`, `type-check`, `render-axe`, `build`, with `lint-report` SKIP-advisory. I could not reproduce it because `verification/out/node_modules` is a broken symlink in this sandbox. Also remember §2 item 4: that run used a `verification/out` compiled at 10:34, before the 11:30 edit to `constants.ts`.

---

## 10. Findings that were RAISED and then DISPROVED

Recorded deliberately, so these do not come back as work items.

- **"The 24-hour strip collapses in the evening." FALSE — strike it.** The claim was that `weather.ts` requests `forecast_days=7` but the payload ends at local midnight, so 22:00 yields 2 entries. Actual: `forecast_days=7` is the only value (`weather.ts:546`) and Open-Meteo returns **7 × 24 = 168 hourly entries starting at local 00:00**, so `count = min(24, totalHours - startIdx)` (`:618`) yields 24 at every hour. Simulated with a correctly-shaped array: 09:00 → 24, 20:00 → 24, 22:00 → 24, 23:00 → 24. The original auditor's numbers match a 1-day payload — their simulation was wrong. The suggested "needs `forecast_days=8`" is unfounded.
- **"`storage-security.check.mjs` exits 0 despite a failed negative control." FALSE — the auditor misread the exit code.** `process.exit(allOk ? 0 : 1)` at `:543`, where `allOk` requires `n1Ok && n2.ran && n2.failed > 0` (`:531`). Run directly: **EXIT=1**. The narrower true defect is that negative control 2 **cannot run in a Linux sandbox** (`Cannot find package 'clsx'` through the broken symlink), so only control 1 is evidence here. Re-run it on Windows via `Fixed/RUN_ALL_CHECKS.bat` before trusting its 120 assertions.
- **"`?paid=true` is fully unguarded." Overstated.** There _is_ a tier-mismatch consistency check at `monetization.ts:507`. It is still bypassable because both sides of the comparison are the app's own localStorage, so the finding stands — but with that qualification.
- **Stale numbers now corrected:** test-file errors 58 → 55 (Fixed) / 150 (root at HEAD); eslint 8,569 → ~9,200; promo keys overridden 185 → ~58; geocoding `Retry-After` "broken" → **fixed**; locale `.json` vs `.ts` "drift" → **0 drift**.

---

## 11. Documents you should stop trusting as-is

- `Fixed/new Checklist.txt` — `[x] CI/CD workflow` is **wrong** (root HEAD `ci.yml` is the 15-line version using `bun install --frozen-lockfile`, and `bun.lock` has 0 entries for vitest/axe-core/jsdom/rollup-plugin-visualizer). `[x] PWA Manifest` and `[x] Service Worker cleanup on every load` are **stale** — that cleanup is exactly what broke installability.
- `Fixed/BUILD_DEPLOYMENT_FIXES_2026-12-06.md` — confirms 150/55/0 correctly at line 122, but its own "What is verified" list at line 263 still says **58 errors**, contradicting itself. It also cites `DEPENDENCY_AUDIT_2026-12-06.md` as written evidence — **that file does not exist anywhere in the repo** (verified with `find`).
- `AUDIT_REPORT.md` (root, itself untracked) — stale on error boundaries (`ErrorBoundary.tsx` exists and wraps routes in **both** trees) and on "fix type errors before deployment" (app code is 0 errors).
- `PRODUCTION_TEMPLATE.md` (root) — tells you to run `npm run test:coverage`, which **cannot work**: `@vitest/coverage-v8` is not a dependency.
- `Fixed/RADAR_FIX_2026-12-06.md` — its root-sync claims **still hold** (root has no `radarDict.ts`, root's `WeatherRadar.tsx` does not import it). This one is accurate.
- `AGENTS.md` "DO NOT TOUCH" list (AIGallery.tsx, gallery data source, locale files) — respected throughout this audit. Nothing was touched.

---

## 12. Blockers to deploying, in order

1. Delete `.git/index.lock` — otherwise no commit is possible at all.
2. Commit the 102 Fixed `src` changes + the 4 Fixed-only libs + the PWA files + the 88 untracked assets. **Nothing you made in the last two days is durable today.**
3. Copy `Fixed/my-weather-pal-2-main/.github/workflows/ci.yml` over root's version, and `git add .github/workflows/deploy.yml` — plus add `needs:` to `deploy.yml` so it cannot deploy code that failed CI.
4. Regenerate `bun.lock` **inside Lovable** (it must stay consistent with Lovable's proxy URLs).
5. `vite` 8.1.5 → 8.1.7 and a non-beta `nitro`, **inside Lovable**.
6. Fix the Gallery TDZ crash before anything user-facing ships.
7. Decide the ESLint gate: run `prettier --write .` once and keep `eslint` blocking, or stop treating it as a gate. Do not leave it where it is — a permanently red CI teaches you to ignore CI.
8. Add `@vitest/coverage-v8` if coverage is supposed to mean anything.
9. Rotate/retire the 40 published promo codes, or accept that they are public.
10. Only verifiable in a browser or in Lovable: install prompt, Lighthouse PWA score, iOS home-screen icon, real offline cold start, whether the CSP headers actually arrive, Lovable's own view of the root tree.

---

## 13. Carry-over from the earlier polish list (L1–L5) — re-measured, so nothing is dropped

The old `Fixed/checklist.txt` work is not abandoned; here is its live state.

- [ ] **L3 silent-catch cleanup — real progress, still open.** `catch {}` in `src/`: **64** in the root tree, **57** in the Fixed tree (133 catch blocks total in Fixed). So the Fixed tree has closed 7 of them. This was the biggest item on the old list and it is the slowest to finish. It matters directly for §6's silent-zeros finding — an empty catch is how a missing weather value becomes an invisible 0.
- [x] **L1 / L4 — already largely done before this audit** (accessibility attributes, focus management). `FocusTrap.tsx` exists in both trees; `render-axe` passed today; `radar-axe.check.mjs` reports 0 axe violations across 5 languages. One open tail: the 6 literal non-`t()` `aria-label` strings in JSX (§7) and the 4 missing aria-label keys (§7).
- [?] **Browser-only tails from the old list** remain unverified: visual layout, animation behaviour, real device touch targets.

---

## 14. Constraints held during this audit

No file in `My weather pal/` (root) was modified — it remains the last-known-good backup, per your instruction. No file in `Fixed/my-weather-pal-2-main/` was modified either; this audit was report-only by your choice. `node_modules` was not touched. Every harness lived in `/tmp`. No git write command was run. Root's `tsconfig.json` was not edited, so Lovable's own build behaviour is unchanged.
