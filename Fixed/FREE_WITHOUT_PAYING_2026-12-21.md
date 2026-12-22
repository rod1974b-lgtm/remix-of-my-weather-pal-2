# Item 6 — "Free Without Paying" loophole, closed 2026-12-21

## What the hole was

The `?tx=` URL bypass and the promo-code ledger are closed (Dec 13–14 rounds). The
remaining side of the loop was the **readers**: every pro reader trusted whatever a raw
`localStorage.setItem` put in the `weather:pro_*` / `weather:adfree` / `weather:monetization:*`
keys, with **no check against the receipt ledger** (`weather:donation_receipts`).

The audit found the grant writers are all receipted (see below), so the hole is a
**reader-side** one:

- `getGrantedTierId()` — resolved the raw `weather:pro_tier_id` / `weather:pro_tier` /
  per-tier flags and honoured them. A hand-written `weather:pro_tier_id =
  "party_pack_root_beer_tier"` (or an old build, or devtools) granted the full entitlement
  with no receipt anywhere.
- `getPaidTier()` — same, for the legacy per-tier `weather:monetization:*` flags.
- `isAdFreeActive()` — `weather:adfree = "true"` (or a `pro_until` in the future) turned ads
  off permanently, no receipt.
- `readProPackage()` (proStatus.ts) — derived ad-free and **lifetime**
  (`weather:pro_lifetime = "true"`) from raw keys.
- `mascots.isMascotUnlocked()` — read `weather:pro_tier` (the tier **NAME**, e.g.
  "Medium Root Beer") and mapped it through level words (`"small"`/`"party_pack"`). The name
  matches **none** of those words, so the check was wrong **both ways**: a genuine supporter
  kept their tier mascots locked, while anyone who wrote `weather:pro_tier = "party_pack"`
  minted the Golden Beaver VIP mascot for free.

### The grant writers are all receipted (audit result)

| Path | Writer | Ledger? |
|---|---|---|
| Provider URL return | `processPaymentReturnParams` → `unlockTierDirectly` | ✅ `recordDonationReceipt` |
| Modal "I Contributed" | `PaymentModal.handleManualConfirmDonation` → `unlockTierDirectly` | ✅ |
| Promo code | `claimPromoCode` → `unlockTierDirectly` (Dec 14 round) | ✅ method `promo_code` |
| Upgrade Slots / in-app | `gallery.tsx` / `GallerySlotsTab` — **only opens `PaymentModal`**, never writes pro keys | n/a |

No component writes pro keys directly (`grep setItem` over components/hooks/routes found none).

## The fix

**One gate in `src/lib/monetization.ts`** — `PRO_TIER_RANK` + `receiptSupportsTier()`:

> A stored tier is honoured only when the receipt ledger supports it — a receipt for
> **that tier or a strictly higher one**. The ledger keeps most-recent-first, so a Medium
> receipt that followed a Party Pack grant means the lifetime entitlement is spent, and the
> lower tier's keys must not keep it alive. The gate only **reads** the ledger; it never
> removes receipts, so a supporter who has both a receipt and the keys keeps the grant.

Then wired into every reader:

- `getGrantedTierId()` — resolves via a private **ungated** `readStoredTierId()`, then returns
  `null` unless the ledger supports the tier.
- `getPaidTier()` — returns `null` for a raw `pro_tier_id`/per-tier-flag claim the ledger does
  not support.
- `isAdFreeActive()` — returns `false` unless a **Medium-or-higher** receipt exists.
- `proStatus.readProPackage()` — `adFree` and `proLifetime` derives are gated
  (`hasReceiptForTier`).
- `mascots.isMascotUnlocked()` — derives the user level from the **gated** `getGrantedTierId()`
  and the shared `PRO_TIER_RANK`, so the VIP mascot opens only for a real Party Pack receipt,
  and a genuine Large/Medium supporter unlocks what they actually bought.

**The verification pass** (`revokeUnsupportedProState()`, run once at app start in
`routes/__root.tsx`):

- Reads the **raw** claim (not the gated answer — that would be a no-op).
- If no receipt supports it: clears the raw grant keys (tier name/id, slots, ad-free flags,
  expiry, lifetime, plan, per-tier flags) and dispatches `weather:pro-revoked`.
- **Never** touches the ledger or the thank-you backgrounds — a legit receipt survives a
  downgrade (proven).
- `useProStatus` and `useGallerySlots` listen for `weather:pro-revoked` and refresh, so an
  already-mounted screen downgrades immediately instead of at next load.

## Files changed (8 source + 3 harness, root == Fixed byte-identical)

`src/lib/monetization.ts` · `src/lib/proStatus.ts` · `src/lib/mascots.ts` ·
`src/lib/monetization.test.ts` · `src/routes/__root.tsx` ·
`src/components/gallery-hooks/useGallerySlots.ts` · `src/lib/proStatus.test.ts` (new) ·
`src/lib/mascots.test.ts` (new)

Harness: `verification/free-without-paying-2026-12-21/` (`run.sh` · `rewrite-out.mjs` ·
`free-without-paying.check.mjs`)

## Verification

**tsc strict --noEmit: 0 errors** — both trees.
**eslint on the 8 changed files: 0** — both trees.
**prettier --check: clean** — both trees.
**Root == Fixed: byte-identical** on all 8 source files (CR-normalised md5) + the harness.

### Behavioural harness (`bash verification/free-without-paying-2026-12-21/run.sh`)

Compiles the **real** modules to plain-Node ESM (tsconfig.harness.json → `/tmp`, `@/` rewrite,
`import.meta.env` stub, minimal react stub) and runs them under Node with an EventTarget window
+ Map-backed localStorage. **26/26**, including the negative controls:

- **Positive**: a real grant mints a receipt; `getGrantedTierId`/`readProPackage`/
  `isAdFreeActive`/`isMascotUnlocked` all agree.
- **Negative (the hole)**: raw party keys with an empty ledger → `getGrantedTierId` null,
  `readProPackage` not unlocked, `isAdFreeActive` false, slots fall to 1, VIP mascot locked.
- **Negative (no up-grading)**: a claim *above* the highest receipt (Party keys under a Large
  receipt) is rejected.
- **Control (proves the gate changed the answer)**: the inlined pre-gate reader still grants a
  raw party write while `getGrantedTierId` reads free.
- **Safe downgrade**: `revokeUnsupportedProState` clears the raw keys, keeps the legit receipt;
  no-op when a higher receipt backs the stored tier.
- **`?tx=` controls still green**: bare `?tx=` and `?tx=`+pending both `no_payment`; a real
  `?paid=true` url_return still unlocks and mints a `url_return` receipt.
- **Promo path still wired**: a claim mints a `promo_code` receipt and grants the entitlement.

### Unit tests added (in `monetization.test.ts`, `proStatus.test.ts`, `mascots.test.ts`)

The `getPaidTier`/`isAdFreeActive` blocks were **converted** into negative controls (a raw key
with no receipt now reads as free) with matching positive controls (receipt present → grants).
New gate block: raw `PRO_TIER_ID` → free; receipt-backed → granted; receipt for a **higher**
tier supports a lower claim; a claim **above** any receipt rejected; `revokeUnsupportedProState`
downgrades + keeps the legit receipt and is a no-op on a backed tier. `proStatus` and `mascots`
each get their own negative/positive pair.

## Notes

- **Uncommitted** (the user does all commits/pushes on Windows; see `git-sandbox-lock` memory).
- The existing `promoCodes.test.ts` stayed green as-is: it grants via `claimPromoCode` → mints
  a receipt, so the gate does not affect it.
- `verification/out` (stale from a previous session, cannot be deleted through the Windows
  mount) is **not** touched; the round compiles to `/tmp` instead.
- The `WeatherView.tsx` radar carve-out between root and Fixed is **intentional** (Dec 20 radar
  round never synced to root) and is unrelated to this round — it was not touched.
