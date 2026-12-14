# Chat Prompts for Each Checklist Item (2026-12-14)

Companion to `Fixed/TO_FIX_CHECKLIST_2026-12-14.md`. Paste ONE prompt into a NEW chat to start
that round. Each prompt is self-contained: it names the trees, the files, the verification
standard, and what the round must end with. Do not run two of these in parallel — rounds here
must be serial (single edit tree, sync to root at the end).

---

## 1. Commit & push (P0 — you, not Claude)

Not a chat prompt — do this on Windows yourself before anything else:

```
cd "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
git status
git add -A
git commit -m "Group C/E + Real Landmarks + watercolor re-encodes (Dec 11-13)"
git push origin main
```

Then confirm in Lovable's editor that the preview rebuilt.

---

## 2. Fix the `?tx=` payment bypass (P1)

```
Do a paid-entitlement fix round in My Weather Pal, editing the Fixed tree first and syncing to root at the end (Lovable builds root only).

The defect: src/lib/monetization.ts line ~792 treats ANY `tx` URL parameter as proof of payment — `?tx=x&tier=large_root_beer_tier` unlocks the Large tier with no payment and no pendingTier requirement. It is looser than the already-known `?paid=true` hole.

Requirements:
1. An unlock from a URL return must require BOTH (a) a pending donation tier written by setPendingDonationTier at checkout time, and (b) the tier on the URL to match that pending tier.
2. Do not break the legitimate return flow: routes/index.tsx:432 processPaymentReturnParams and the thank-you modal at :654 must still work for real provider returns (BMAC `?extra=<slug>&tier=<id>`, PayPal `item_number=tier_small`).
3. resolveTierId must keep resolving the slug forms it resolves today (small-root-beer, tier_small) — verify with a compiled-module behavioural test before and after.
4. End with: root tsc 0, root `eslint .` 0 errors, the return-flow behavioural harness still passing with a NEW negative control (a crafted `?tx=x&tier=large_root_beer_tier` URL must now FAIL to unlock), and root+Fixed src byte-identical after CR-strip. Do not commit or push — I do that.
```

---

## 3. Fix PaymentModal top-tier fallback + auto-close (P1)

```
Do a PaymentModal fix round in My Weather Pal, editing the Fixed tree first and syncing to root at the end.

Two defects found in the 2026-12-14 audit:
1. src/components/PaymentModal.tsx:208 — `tier?.name || "Party Pack Root Beer"` means a missing/failed tier prop silently targets the most expensive package. Change the fallback to the cheapest tier or a hard visible error state — never the top tier.
2. The onSuccess path auto-closes the modal after ~1200ms, which can hide a failed receipt write. Keep the modal open until the receipt ledger write is confirmed, or show a visible failure state instead of closing.

End with: root tsc 0, `eslint .` 0 errors, a behavioural test that renders the modal without a tier prop and asserts it does NOT target the Party Pack, plus a negative control proving the test fails on the old code. Root+Fixed byte-identical after CR-strip. Do not commit.
```

---

## 4. Route promo codes through the receipt ledger (P1)

```
Do a promo-code round in My Weather Pal, editing the Fixed tree first and syncing to root at the end.

Defect: src/lib/promoCodes.ts lines ~521-563 write weather:pro_* and weather:claimed_code:* directly with raw localStorage.setItem and never call unlockTierDirectly, so a promo unlock records NO entry in weather:donation_receipts. Proven 2026-12-14: "ledger after promo redeem: NOT WRITTEN".

Also: promoCodes.ts writes weather:pro_slots from the code record but proStatus.ts:83-85 recomputes slots from tier-name substring matching and ignores the stored value — pick ONE authority (the tier ladder in monetization.ts) and derive from it; do not store-then-ignore. Note the substring match means any tier id containing "large" grants 6 slots.

Requirements:
1. Promo redemption goes through the same grant path as URL returns (unlockTierDirectly) so every unlock has a receipt with method "promo_code" (DONATION_METHODS already defines it).
2. Slot count derives from the tier ladder, not from the stored string or a substring match.
3. Keep the whitespace normalisation fix (claim must use the same normalisation as verify — spaced re-claims must say "already used").
4. End with: root tsc 0, eslint 0 errors, behavioural harness from the compiled modules proving (a) promo redeem now writes a receipt, (b) spaced re-claim fails, (c) negative control: reverting the grant path fails exactly the new assertions. Root+Fixed byte-identical. Do not commit.
```

---

## 5. The 10-slot ladder decision (P0 — needs YOUR answer first)

```
Port the 10-slot gallery ladder from the Fixed tree into root in My Weather Pal. Background: the ladder (Small 3 / Medium 6 / Large 10, MAX_SLOTS=10) exists only in Fixed; root still pays 2/4/6 (proStatus.ts:95-110) while the pay screen sells 3/6/10, so a Large supporter in root sees 6 tiles.

Port ALL SIX files together so root cannot half-adopt it: src/lib/proStatus.ts, src/lib/slotLayout.ts (+ its test), src/components/AiGalleryModal.tsx, src/components/GallerySlotsTab.tsx, src/components/gallery-hooks/useGalleryAdBonus.ts, src/components/gallery-hooks/useGallerySlots.ts. Root and Fixed AiGalleryModal.tsx have 4 pre-existing fork hunks (adUnlockedSlots, onWatchAdForSlot, watchingSlot) — that IS the port, do not blind-copy anything else. Root's ad button is currently hardcoded to slot #2 only; slot #3 needs an on-screen ad route too.

End with: root tsc 0, eslint 0 errors, the slot-layout behavioural tests passing in BOTH trees, and the four trees' expectations aligned (pay screen == proStatus grants == rendered tiles). Confirm in the first line of your report that the ladder is live in the tree Lovable builds. Do not commit.
```

---

## 6. E2 remainder: redeem modal + translations (P2)

```
Close Group E item 2 in My Weather Pal, editing the Fixed tree first and syncing to root at the end.

Two remainders:
1. Seven redeem_* i18n keys exist in all 14 dictionaries (i18nExtraPart6.ts) with zero consumers, and src/components/RedeemPromoModal.tsx is imported nowhere and uses no t() at all. Either (a) wire the modal into AppMenu and translate it, or (b) delete the modal and the keys — your choice; if (a), note it duplicates PaymentModal's promo flow, so merge rather than duplicate.
2. Tier names/taglines/perks (~21 on-screen values) are plain English strings in monetization.ts rendered directly by PaymentModal/AppMenu. Move them behind i18n keys with translations in all 13 non-English locales. Keep new keys inside the i18nExtraPart* pattern and update EXPECTED_TOTAL_KEYS in both trees' i18n.test.ts (currently 1_136).

End with: root tsc 0, eslint 0 errors, i18n suite passing with the new total, a grep proving every new key has a consumer, and root+Fixed byte-identical. Do not commit.
```

---

## 7. Small code-health batch (P2)

```
Do a code-health round in My Weather Pal, editing the Fixed tree first and syncing to root at the end. Four small items from the 2026-12-14 audit:

1. routes/index.tsx:455-464 listens for weather:trigger-tier-thankyou which nothing dispatches, and silently defaults to the Small tier — wire the dispatcher or delete the listener (check git history for who was meant to fire it first).
2. routes/index.tsx:452 uses native alert() for tier_mismatch — replace with the app's standard toast/error surface.
3. Both trees: weatherSafe.ts is imported only by its own test. Wire it into weather.ts response handling (it exists to stop silent zeros) or delete it — recommend wiring, ask me if unsure.
4. WallpaperGallery.tsx:77 exhaustive-deps warning (missing `t`) — the only remaining eslint warning in both trees.

End with: root tsc 0, `eslint .` 0 errors AND 0 warnings on both trees, behavioural proof for the weatherSafe wiring (feed it a payload with missing fields and show it normalises instead of defaulting to zeros), negative controls for anything you wire. Root+Fixed byte-identical. Do not commit.
```

---

## 8. CI / infra batch (P3)

```
Do a CI/infra round in My Weather Pal. Note the first item needs ME (you) to commit on Windows; the rest can be prepared in the Fixed tree.

1. verification/pwa/pwa/ (5 files) is committed at HEAD and crashes when run (harnesses resolve REPO two levels up). I will run: rmdir /s /q "verification\pwa\pwa" then commit — prepare the exact command list and check nothing imports those files first.
2. .github/workflows/deploy.yml has no `needs:` gate — it can deploy code that failed CI. Add a needs: dependency on the CI job (check ci.yml's job names first) and confirm with actionlint or equivalent if available.
3. bun.lock is missing 4 declared deps and points at Lovable's private proxy URLs, so bun install --frozen-lockfile fails in CI — tell me the exact Windows commands to regenerate it, do not edit the lockfile yourself.
4. After my next commit, re-run the whole-tree prettier --check . on a fresh clone copy and fix any stragglers outside src (workflow yml, docs, tier-plan JSON were the suspects on 2026-12-11).

End with: the fixed deploy.yml syntax-checked, and a written list of exactly what I must run on Windows. Do not commit.
```

---

## 9. Carried-forward weather-data items (re-verify first)

```
Re-verify and fix the weather-data correctness items from the 2026-12-07 audit in My Weather Pal (they were NOT re-measured on 2026-12-14, so measure each one fresh before believing it): silent zeros in weather.ts (wind/uv/visibility/pressure/humidity defaults, is_day:1, the fabricated AQI ?? 30 that drives activity scores); the heavy-rain alert threshold >=10 assuming mm while imperial requests send inches (AlertHazardDetection.tsx:95); DailyForecast.tsx weekday off-by-one west of UTC plus device-locale instead of i18n.language; the polar-night 06:00/18:00 sunrise fabrication in astronomy.ts:136-137; OutfitRecommendation returning "wind" before the tempC>=35 branches. Editing the Fixed tree first, syncing to root at the end, tsc 0 / eslint 0 errors, and a behavioural test per fixed item with negative controls. Do not commit.
```

---

## 10. Buy Me a Coffee acceptance check (you, in a browser)

Not a chat prompt. Open one real checkout link (e.g. the Small tier's
`https://buymeacoffee.com/rod1974b/?extra=small-root-beer&tier=small_root_beer_tier`), confirm the
page accepts the query parameters, then complete a payment and confirm the app unlocks the tier on
return. If the page 404s or ignores `?extra=`, report the URL bar you ended on — the fix is to
retarget `/extras/<slug>` or the membership URL.
