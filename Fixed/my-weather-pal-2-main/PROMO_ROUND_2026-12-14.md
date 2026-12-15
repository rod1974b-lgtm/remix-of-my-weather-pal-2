# Promo-Code Round 2026-12-14 — Summary

**Goal:** route promo-code redemptions through the same grant path as paid unlocks
(`unlockTierDirectly`) so every unlock has a receipt with `method: "promo_code"`,
and make slot counts derive from the tier ladder (Single source of truth).

## Files changed (4 in `src/lib/` + 1 in `src/components/`)

- `promoCodes.ts` — claim path hands off to `unlockTierDirectly`; `slots` field in
  `VALID_CODE_HASHES` is now **descriptive only**.
- `monetization.ts` — new exported `slotsForTierId()`, `getGrantedTierId()`,
  `getGrantedSlotCount()`; `unlockTierDirectly` clears stale `pro_lifetime`
  flag when granting a timed tier; comment updates for `promo_code` method.
- `proStatus.ts` — slots read via `getGrantedSlotCount()`, no more substring
  match on tier name/id; fake `..._large` tier id no longer grants anything.
  Descriptive fields (`tier`, `adFreeDesc`) also resolved from the ladder.
- `promoCodes.test.ts` — rewritten to the new contract (receipts, ladder slots,
  whitespace normalisation, refused claim = no receipt, no code marked used).
- `PaymentModal.tsx` — already had the auto-close fix from the morning commit
  (365fbd9); unchanged except it now calls the new `redeemPromoCode` which
  inherits the ledger behaviour.

## Behavioural proof (compiled modules + Map-backed localStorage)

| Test                                                                  | Before                        | After    |
| --------------------------------------------------------------------- | ----------------------------- | -------- |
| A1 promo claim succeeds                                               | PASS                          | PASS     |
| A2 **receipt ledger written on promo redeem**                         | **FAIL (empty)**              | **PASS** |
| A3 receipt method = "promo_code"                                      | FAIL                          | PASS     |
| A4 receipt tierId = real ladder tier                                  | FAIL                          | PASS     |
| A6 3 promo grants → 3 receipts                                        | FAIL (0)                      | PASS     |
| B1-B3 spaced re-claim refused                                         | PASS                          | PASS     |
| C1-C4 **ladder slots granted** (Small 3, Medium 6, Large 10, Party ∞) | **FAIL (1/2/6/∞)**            | **PASS** |
| D1 fake tier not a paid tier                                          | PASS                          | PASS     |
| D2 **no substring grant** (stored 99 + `..._large`)                   | **FAIL (10 slots, unlocked)** | **PASS** |
| E1-E4 URL-return grant still works                                    | PASS                          | PASS     |

**Baseline (Fixed tree before edits):** 24 passed / 8 failed  
**After edits (Fixed tree):** 32 passed / 0 failed

## Negative controls

1. **Revert only the grant hand-off** (raw `setItem` block in `claimPromoCode`)  
   → A2, A3, A4, A6, A7, B4 fail exactly as the baseline did. The new assertions
   fail when the ledger path is removed.

2. **Revert only `proStatus` to substring matching** (with the grant path intact)  
   → C1-C4, E3, C9 fail: ladder slots no longer derived, fake tier grants again.
   → 20 passed / 12 failed.

Both controls prove the new assertions are testing the right thing and would
regress if the code were reverted.

## Typecheck & Lint

- `tsc --noEmit` exit 0 in both Fixed and root scratch copies.
- `eslint` on the five touched files: 0 errors (prettier clean).
- Root and Fixed trees are **byte-identical (CR-stripped)** for the five files
  of this round. Four unrelated drift files (`useWeatherView.ts`, `weather.test.ts`,
  `contentSecurityPolicy.test.ts`, `PaymentModal.test.tsx`) are left as-is per
  user decision.

## What is NOT in this round (carried forward)

- E2: 7 `redeem_*` i18n keys dead; `RedeemPromoModal.tsx` imported nowhere.
- E2: tier taglines/perks English-only in `monetization.ts`.
- `?tx=` bypass in `processPaymentReturnParams` (separate P1 item).
- `PaymentModal` top-tier fallback / auto-close already fixed in 365fbd9.
- 10-slot ladder port to root (Group D item 5) — still Fixed-only.

## Commit status

**No commit.** All changes are staged/working-copy only in both trees, as
requested.
