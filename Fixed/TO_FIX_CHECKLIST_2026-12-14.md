# My Weather Pal — TO-FIX Checklist (2026-12-14)

Source: full audit of 2026-12-14 (report-only, no edits made). Every item was verified against the
live working trees on 2026-12-14, HEAD `3dc2971`, in scratch copies with negative controls where a
harness was used. File:line citations are from that snapshot and may shift if files change.

**Standing rule reminder:** Lovable builds the ROOT tree (`My weather pal/`), not `Fixed/`.
An item is not "done" until it is in root and verified there.

Legend: `[ ]` open · `[x]` done · owner **YOU** (Windows-side only) vs **ME** (can do in a round) ·
P0 highest priority.

---

## P0 — Durability (do this first, everything else is at risk)

- [ ] **Commit and push all Dec 11–13 work.** `git diff HEAD` = 248 files, +6,478/−1,665. NOT in any
      commit: `src/lib/i18nExtraPart5.ts`, `src/lib/i18nExtraPart6.ts`, `src/lib/realLandmarks.ts`,
      `src/lib/landmarkStyleState.ts`, `src/lib/outfitStyleState.ts`, plus Group C/E edits and ~90
      re-encoded watercolor AVIF/WebP icons. A folder accident or Lovable re-sync destroys this.
      **Owner: YOU.** (Commit from Windows; the sandbox never touches the index.)
- [ ] **Decide the 10-slot ladder port.** The `MAX_SLOTS=10` ladder (Small 3 / Medium 6 / Large 10)
      exists ONLY in Fixed — root's `slotLayout.ts` is byte-identical to HEAD (old ladder). Root pays
      **2/4/6** (`proStatus.ts:95-110`) while the pay screen sells **3/6/10** (`monetization.ts`
      `TIER_SLOT_LADDER`), so a Large supporter in root sees 6 tiles. Porting needs 6 root files moved
      together (`proStatus.ts`, `slotLayout.ts`, `AiGalleryModal.tsx`, `GallerySlotsTab.tsx`,
      `useGalleryAdBonus.ts`, `useGallerySlots.ts`). This changes paid entitlements — **ask first**.
      **Owner: ME after your go-ahead.**

## P1 — Money and entitlement (real-user defects)

- [ ] **`?tx=` unlocks any tier with no payment** (NEW 2026-12-14). `monetization.ts:792` treats any
      `tx` URL parameter as proof of payment: `?tx=x&tier=large_root_beer_tier` grants Large, with no
      pendingTier requirement. Looser than the already-known `?paid=true` hole. Needs: require a pending
      tier written at checkout time AND a provider-verifiable return value, not "any param exists".
      **Owner: ME.**
- [ ] **PaymentModal credits the top tier on a missing prop** (NEW). `PaymentModal.tsx:208`
      `tier?.name || "Party Pack Root Beer"` — a failed-prop render silently targets the most expensive
      package, and the 1200 ms auto-close on `onSuccess` hides it. Default should be the cheapest tier or
      a hard error, and success should not auto-close before the receipt is written. **Owner: ME.**
- [ ] **Promo redemption bypasses the donation ledger.** `promoCodes.ts:521-563` writes
      `weather:pro_*` + `weather:claimed_code:*` directly and never calls `unlockTierDirectly`, so a
      promo unlock records NO receipt in `weather:donation_receipts` (proven behaviourally 2026-12-14:
      "ledger after promo redeem: NOT WRITTEN"). Route promos through the same grant path so every unlock
      has a receipt. **Owner: ME.**
- [ ] **Two sources of truth for slot counts.** Promo codes write `weather:pro_slots` from the code
      record, but `proStatus.ts:83-85` recomputes slots from tier-name substring matching and ignores the
      stored value — so any tier id containing "large" grants 6 slots regardless of the ladder. Pick one
      authority (the tier ladder) and derive, don't store-then-ignore. **Owner: ME.**
- [ ] **E2 remainder: tier names/taglines/perks are English-only** (~21 on-screen values) — plain
      strings in `monetization.ts` rendered directly by `PaymentModal`/`AppMenu`. Content work in 13
      locales. **Owner: ME, or YOU supply the wording.**
- [ ] **E2 remainder: 7 `redeem_*` keys are dead** — present in all 14 dictionaries
      (`i18nExtraPart6.ts`) with zero consumers, and `components/RedeemPromoModal.tsx` is imported
      nowhere and uses no `t()` at all. Either wire the modal into the menu (it duplicates
      PaymentModal's promo flow, so merge instead) or delete both. **Owner: your UI call, then ME.**
- [ ] **Buy Me a Coffee `?extra=` acceptance — unproven.** The sandbox has no egress and no public
      page was found for handle `rod1974b`. Open one real checkout link, complete (or cancel) a payment,
      and confirm the return lands on the app and unlocks correctly. If extras live under a different
      path, target `/extras/<slug>` or the membership URL instead. **Owner: YOU (browser).**

## P2 — Code health

- [ ] **Dead thank-you listener.** `routes/index.tsx:455-464` listens for
      `weather:trigger-tier-thankyou`, which nothing dispatches; the handler also silently defaults to
      the Small tier. Wire the dispatcher or delete the listener. **Owner: ME.**
- [ ] **Native `alert()` for tier mismatch** at `routes/index.tsx:452` — inconsistent with the
      toast/modal error UX used everywhere else. Replace with the standard error surface. **Owner: ME.**
- [ ] **`weatherSafe.ts` is dead code in BOTH trees** — only its own test imports it. It exists to
      validate weather payloads against exactly the silent-zero class of bugs. Wire it into
      `weather.ts` response handling or delete it. **Owner: ME (wiring) / your call.**
- [ ] **2 eslint warnings left** — both are `WallpaperGallery.tsx:77` `react-hooks/exhaustive-deps`
      (missing `t`). The only lint noise standing between both trees and a perfectly clean `eslint .`.
      **Owner: ME.**

## P3 — CI / infra (breaks automation, not users)

- [ ] **`verification/pwa/pwa/` (5 files) is still committed** at HEAD and crashes when run
      (harnesses resolve REPO two levels up). Delete the folder — Windows-side
      `rmdir /s /q verification\pwa\pwa` then commit. **Owner: YOU (needs a commit anyway).**
- [ ] **`deploy.yml` still has no `needs:`** — it can deploy code that failed CI. Add a `needs:`
      gate on the CI job. **Owner: ME to write, YOU to commit.**
- [ ] **`bun.lock` still can't satisfy `--frozen-lockfile`** — missing 4 declared deps and pointing
      at Lovable's private proxy URLs, so `bun install` fails in CI. Regenerate the lockfile from
      `package.json` on Windows. **Owner: YOU.**
- [ ] **Whole-tree `prettier --check .`** — src is clean (verified 2026-12-14) but the whole-tree
      check CI runs may still flag workflow/docs/tier-plan JSON files; re-check on a fresh clone after
      the P0 commit lands and fix the stragglers. **Owner: ME after your commit.**

## Carried forward from earlier rounds — flagged, NOT re-verified today

These were open in the 2026-12-07 audit and were not re-measured in the 2026-12-14 audit. Treat as
"believed still open", re-verify before working on them.

- [ ] Silent zeros in `weather.ts` (wind/uv/visibility/pressure/humidity defaults, `is_day:1`)
      feeding 20+ `?? 0` render sinks; fabricated "Good" AQI `?? 30` drives activity scores.
- [ ] Heavy-rain alert unit-blind: threshold `>= 10` assumes mm while imperial requests send inches.
- [ ] `DailyForecast.tsx` weekday off-by-one west of UTC + device-locale instead of `i18n.language`.
- [ ] Polar-night sunrise fallback fabricates 06:00/18:00 daylight.
- [ ] Outfit recommendation returns "wind" before the `tempC >= 35` branches.
- [ ] `vite 8.1.5` advisory (GHSA-p4f5-76q4-ffq7) and beta `nitro` advisory still pinned.

---

**If you only do three things:** (1) commit + push (P0) — 4 days of work exist only on this disk;
(2) the `?tx=` bypass fix (P1) — it is the loosest hole in the money path; (3) the 10-slot ladder
decision (P0) — it blocks reconciling the two trees, which is the precondition for every future round.
