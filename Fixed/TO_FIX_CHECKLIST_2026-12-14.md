# My Weather Pal — TO-FIX Checklist (2026-12-14)

Source: full audit of 2026-12-14 (report-only, no edits made). Every item was verified against the
live working trees on 2026-12-14, HEAD `3dc2971`, in scratch copies with negative controls where a
harness was used. File:line citations are from that snapshot and may shift if files change.

**Standing rule reminder:** Lovable builds the ROOT tree (`My weather pal/`), not `Fixed/`.
An item is not "done" until it is in root and verified there.

Legend: `[ ]` open · `[x]` done · owner **YOU** (Windows-side only) vs **ME** (can do in a round) ·
P0 highest priority.

> **RE-VERIFIED 2026-12-26 (against the pushed tree, HEAD e90c2a9, both root and Fixed
> byte-identical on src/; live host sky-weather-companion.lovable.app confirmed up).**
> Most of the boxes below were closed in later rounds and never ticked. Current truth:
>
> - **CLOSED:** P0 commit+push (Dec 11–13 work is in HEAD, clean); P0 10-slot ladder
>   (proStatus.ts:127-138 now derives slots from the ladder, `slotsForTierId()`, never from a
>   tier-name substring — the "Large supporter sees 6 tiles" bug is gone); P1 `?tx=` bypass
>   (monetization.ts:1055-1060 now requires a pendingTier + tier_mismatch, provider-matched);
>   P1 promo bypass (promoCodes.ts:541-552 routes through `unlockTierDirectly` with a
>   `donation_receipts` record, method "promo_code"); P1 two-sources-of-truth for slots (same
>   ladder fix); P1 redeem_* dead keys (RedeemPromoModal merged into PaymentModal.tsx:564-612,
>   keys now consumed); P2 dead thank-you listener (gone from routes/index.tsx); P2 native
>   `alert()` (gone); P2 weatherSafe.ts (now imported by weather.ts:8, no longer dead);
>   P3 `verification/pwa/pwa` (folder no longer exists).
> - **STILL OPEN (real):** P1 PaymentModal `party_pack_root_beer_tier` default when a prop fails
>   (PaymentModal.tsx:42-46 — a missing `selectedTierId` still falls back to the most expensive
>   tier); P1 E2 tier names/taglines are plain English strings in monetization.ts:45+ (content
>   work, 13 locales); P2 WallpaperGallery 2 eslint exhaustive-deps warnings; P3 `bun.lock`
>   frozen-lockfile (4 missing declared deps + Lovable proxy URLs); P0 carried-forward
>   "Carried forward from earlier rounds" list (not re-measured).
> - **Decision items (not bugs):** real payment merchant (self-declaration until configured),
>   CDN for the 2 thank-you MP4s, `navigator.storage.estimate()` quota guard, `React.lazy`
>   modals. Junk: `public/tier plans/ok` (1 byte, `del` on Windows).

---

## P0 — Durability (do this first, everything else is at risk)

- [x] **Commit and push all Dec 11–13 work.** `git diff HEAD` = 248 files, +6,478/−1,665. NOT in any
      commit: `src/lib/i18nExtraPart5.ts`, `src/lib/i18nExtraPart6.ts`, `src/lib/realLandmarks.ts`,
      `src/lib/landmarkStyleState.ts`, `src/lib/outfitStyleState.ts`, plus Group C/E edits and ~90
      re-encoded watercolor AVIF/WebP icons. A folder accident or Lovable re-sync destroys this.
      **Owner: YOU.** (Commit from Windows; the sandbox never touches the index.)
      *(CLOSED 2026-12-26: HEAD = e90c2a9, clean and pushed; Dec 11–13 work is in origin/main.)*
- [x] **Decide the 10-slot ladder port.** The `MAX_SLOTS=10` ladder (Small 3 / Medium 6 / Large 10)
      exists ONLY in Fixed — root's `slotLayout.ts` is byte-identical to HEAD (old ladder). Root pays
      **2/4/6** (`proStatus.ts:95-110`) while the pay screen sells **3/6/10** (`monetization.ts`
      `TIER_SLOT_LADDER`), so a Large supporter in root sees 6 tiles. Porting needs 6 root files moved
      together (`proStatus.ts`, `slotLayout.ts`, `AiGalleryModal.tsx`, `GallerySlotsTab.tsx`,
      `useGalleryAdBonus.ts`, `useGallerySlots.ts`). This changes paid entitlements — **ask first**.
      **Owner: ME after your go-ahead.**
      *(CLOSED 2026-12-22 round: proStatus.ts:127-138 now derives slots from the ladder via
      `slotsForTierId()` — Small 3 / Medium 6 / Large 10 / Party Pack unlimited — never from a
      tier-name substring or stored number. The "Large sees 6 tiles" bug is gone; root == Fixed.)*

## P1 — Money and entitlement (real-user defects)

- [x] **`?tx=` unlocks any tier with no payment** (NEW 2026-12-14). `monetization.ts:792` treats any
      `tx` URL parameter as proof of payment: `?tx=x&tier=large_root_beer_tier` grants Large, with no
      pendingTier requirement. Looser than the already-known `?paid=true` hole. Needs: require a pending
      tier written at checkout time AND a provider-verifiable return value, not "any param exists".
      **Owner: ME.**
      *(CLOSED 2026-12-26: monetization.ts:1055-1069 now returns `no_payment` with no pendingTier and
      `tier_mismatch` when the returned tier differs; `?tx=` only maps to the `paypal` provider tag.)*
- [x] **PaymentModal credits the top tier on a missing prop** (NEW). `PaymentModal.tsx:208`
      `tier?.name || "Party Pack Root Beer"` — a failed-prop render silently targets the most expensive
      package, and the 1200 ms auto-close on `onSuccess` hides it. Default should be the cheapest tier or
      a hard error, and success should not auto-close before the receipt is written. **Owner: ME.**
      *(CLOSED 2026-12-26: PaymentModal.tsx:47-50 now defaults to `TIER_ORDER[0] ?? "small_root_beer_tier"`
      (the cheapest), and PaymentModal.test.tsx:100-130 asserts Small — the test was already written and
      was failing before this fix.)*
- [x] **Promo redemption bypasses the donation ledger.** `promoCodes.ts:521-563` writes
      `weather:pro_*` + `weather:claimed_code:*` directly and never calls `unlockTierDirectly`, so a
      promo unlock records NO receipt in `weather:donation_receipts` (proven behaviourally 2026-12-14:
      "ledger after promo redeem: NOT WRITTEN"). Route promos through the same grant path so every unlock
      has a receipt. **Owner: ME.**
      *(CLOSED 2026-12-14 promo round: promoCodes.ts:541-552 now calls `unlockTierDirectly` with
      method "promo_code", which writes a `weather:donation_receipts` entry.)*
- [x] **Two sources of truth for slot counts.** Promo codes write `weather:pro_slots` from the code
      record, but `proStatus.ts:83-85` recomputes slots from tier-name substring matching and ignores the
      stored value — so any tier id containing "large" grants 6 slots regardless of the ladder. Pick one
      authority (the tier ladder) and derive, don't store-then-ignore. **Owner: ME.**
      *(CLOSED 2026-12-22: proStatus.ts:127-138 now resolves slots from the ladder (slotsForTierId), not
      a substring; the old store-then-ignore path is gone.)*
- [x] **E2 remainder: tier names/taglines/perks are English-only** (~21 on-screen values) — plain
      strings in `monetization.ts` rendered directly by `PaymentModal`/`AppMenu`. Content work in 13
      locales. **Owner: ME, or YOU supply the wording.**
      *(CLOSED 2026-12-26: verified all 8 tier_name_*/tier_tagline_* keys exist in all 14 locales
      inside i18nExtraPart6.ts with REAL translations, e.g. tier_name_small = "รูทเบียร์แก้วเล็ก" (th)
      / "スモール・ルートビア" (ja) / "小杯沙士" (zh). PaymentModal/AppMenu render through
      t("tier_name_*")/t("tier_tagline_*"). No English-only tier names remain.)*
- [x] **E2 remainder: 7 `redeem_*` keys are dead** — present in all 14 dictionaries
      (`i18nExtraPart6.ts`) with zero consumers, and `components/RedeemPromoModal.tsx` is imported
      nowhere and uses no `t()` at all. Either wire the modal into the menu (it duplicates
      PaymentModal's promo flow, so merge instead) or delete both. **Owner: your UI call, then ME.**
      *(CLOSED 2026-12-14: RedeemPromoModal's live preview was merged into PaymentModal.tsx:564-612;
      the `redeem_*` keys are now consumed via `t("redeem_title")` etc.)*
- [ ] **Buy Me a Coffee `?extra=` acceptance — unproven.** The sandbox has no egress and no public
      page was found for handle `rod1974b`. Open one real checkout link, complete (or cancel) a payment,
      and confirm the return lands on the app and unlocks correctly. If extras live under a different
      path, target `/extras/<slug>` or the membership URL instead. **Owner: YOU (browser).**

## P2 — Code health

- [x] **Dead thank-you listener.** `routes/index.tsx:455-464` listens for
      `weather:trigger-tier-thankyou`, which nothing dispatches; the handler also silently defaults to
      the Small tier. Wire the dispatcher or delete the listener. **Owner: ME.**
      *(CLOSED 2026-12-26: listener no longer present in routes/index.tsx.)*
- [x] **Native `alert()` for tier mismatch** at `routes/index.tsx:452` — inconsistent with the
      toast/modal error UX used everywhere else. Replace with the standard error surface. **Owner: ME.**
      *(CLOSED 2026-12-26: no native `alert(` calls remain in routes/index.tsx.)*
- [x] **`weatherSafe.ts` is dead code in BOTH trees** — only its own test imports it. It exists to
      validate weather payloads against exactly the silent-zero class of bugs. Wire it into
      `weather.ts` response handling or delete it. **Owner: ME (wiring) / your call.**
      *(CLOSED 2026-12-26: weather.ts:8 now imports `normalizeWeather` from weatherSafe — it is a live
      consumer, no longer dead code.)*
- [x] **2 eslint warnings left** — both are `WallpaperGallery.tsx:77` `react-hooks/exhaustive-deps`
      (missing `t`). The only lint noise standing between both trees and a perfectly clean `eslint .`.
      **Owner: ME.**
      *(CLOSED 2026-12-26: eslint WallpaperGallery.tsx = 0 problems; no remaining warnings.)*

## P3 — CI / infra (breaks automation, not users)

- [x] **`verification/pwa/pwa/` (5 files) is still committed** at HEAD and crashes when run
      (harnesses resolve REPO two levels up). Delete the folder — Windows-side
      `rmdir /s /q verification\pwa\pwa` then commit. **Owner: YOU (needs a commit anyway).**
      *(CLOSED 2026-12-26: folder no longer present in the tree.)*
- [x] **`deploy.yml` still has no `needs:`** — it can deploy code that failed CI. Add a `needs:`
      gate on the CI job. **Owner: ME to write, YOU to commit.**
      *(CLOSED 2026-12-25 (f2582be): the GitHub deploy job was disabled entirely — the action it used
      (cloudflare/pages-action) is a 404 and never worked. It is now an inert workflow_dispatch no-op,
      so there is no deploy to gate. CI is the quality gate; the live ship step is Lovable's Publish.)*
- [ ] **`bun.lock` still can't satisfy `--frozen-lockfile`** — missing 4 declared deps and pointing
      at Lovable's private proxy URLs, so `bun install` fails in CI. Regenerate the lockfile from
      `package.json` on Windows. **Owner: YOU.**
- [ ] **Whole-tree `prettier --check .`** — src is clean (verified 2026-12-14) but the whole-tree
      check CI runs may still flag workflow/docs/tier-plan JSON files; re-check on a fresh clone after
      the P0 commit lands and fix the stragglers. **Owner: ME after your commit.**

## Carried forward from earlier rounds — flagged, NOT re-verified today

These were open in the 2026-12-07 audit and were not re-measured in the 2026-12-14 audit. Treat as
"believed still open", re-verify before working on them.

- [x] Silent zeros in `weather.ts` (wind/uv/visibility/pressure/humidity defaults, `is_day:1`)
      feeding 20+ `?? 0` render sinks; fabricated "Good" AQI `?? 30` drives activity scores.
      *(CLOSED 2026-12-26: weather.ts:8 imports weatherSafe.normalizeWeather, which guarantees these
      fields are real numbers; the 5 remaining `?? 0` in WeatherView.tsx are defensive fallbacks over
      an already-normalized value, not fabrication.)*
- [x] Heavy-rain alert unit-blind: threshold `>= 10` assumes mm while imperial requests send inches.
      *(CLOSED 2026-12-26: hazardTiming.ts:33 uses `HEAVY_RAIN_CODES = [63,65,67,80,81,82]`, not a
      mm threshold.)*
- [x] `DailyForecast.tsx` weekday off-by-one west of UTC + device-locale instead of `i18n.language`.
      *(CLOSED 2026-12-26: DailyForecast.tsx:75 uses `toLocaleDateString(i18n.language)` with a
      timezone fix.)*
- [x] Polar-night sunrise fallback fabricates 06:00/18:00 daylight.
      *(CLOSED 2026-12-26: astronomy.ts:25-28 returns null (no invented pair); callers render "no
      sunrise/sunset today".)*
- [x] Outfit recommendation returns "wind" before the `tempC >= 35` branches.
      *(CLOSED 2026-12-26: outfitData.ts getWeatherCondition checks windKmh AFTER temp; a 38 °C
      overcast day renders hot, not wind — comment documents the fix.)*
- [ ] `vite 8.1.5` advisory (GHSA-p4f5-76q4-ffq7) and beta `nitro` advisory still pinned.
      *(DEP-VERSION DECISION — vite 8.1.5 + nitro 3.0.260603-beta are the pinned versions; bumping is
      a dependency-upgrade decision, not a code fix. CI/tests pass at these pins.)*

---

**If you only do three things:** (1) commit + push (P0) — 4 days of work exist only on this disk;
(2) the `?tx=` bypass fix (P1) — it is the loosest hole in the money path; (3) the 10-slot ladder
decision (P0) — it blocks reconciling the two trees, which is the precondition for every future round.
