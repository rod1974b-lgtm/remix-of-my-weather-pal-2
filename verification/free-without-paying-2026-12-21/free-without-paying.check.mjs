// verification/free-without-paying-2026-12-21/free-without-paying.check.mjs
//
// Item 6 ("free without paying") behavioural proof. Runs the REAL compiled
// modules (monetization / proStatus / mascots / promoCodes) under plain Node
// with a browser-like global, and asserts:
//
//   POSITIVE  - a legit grant (unlockTierDirectly / promo) mints a ledger
//               receipt AND the pro readers see the entitlement.
//   NEGATIVE  - a pro state with NO matching ledger entry reads as free:
//               the raw keys grant nothing, the downgrade pass clears them,
//               and it never wipes a legit receipt that also exists.
//   CONTROLS  - the ?tx= URL-bypass controls still fail; the legacy (ungated)
//               reader still grants from a raw key (the hole this round closes).
//
// Usage:  node free-without-paying.check.mjs <compiled-out-dir>
// (the out dir is produced by the tsc step in run.sh)
import { existsSync } from "node:fs";

const OUT = process.argv[2];
if (!OUT || !existsSync(OUT)) {
  console.error("usage: node free-without-paying.check.mjs <compiled-out-dir>");
  process.exit(2);
}

// ---- browser-like global ------------------------------------------------------
const backing = new Map();
const localStorageShim = {
  getItem: (k) => (backing.has(k) ? backing.get(k) : null),
  setItem: (k, v) => {
    backing.set(String(k), String(v));
  },
  removeItem: (k) => {
    backing.delete(String(k));
  },
  clear: () => {
    backing.clear();
  },
  key: (i) => [...backing.keys()][i] ?? null,
  get length() {
    return backing.size;
  },
};
const win = new EventTarget(); // dispatchEvent / addEventListener / removeEventListener
win.location = { origin: "http://localhost" };
win.localStorage = localStorageShim;
win.crypto = globalThis.crypto; // Node 22 webcrypto (crypto.subtle.digest)
globalThis.window = win;
globalThis.localStorage = localStorageShim;
globalThis.CustomEvent ??= class CustomEvent extends Event {
  constructor(type, opts = {}) {
    super(type, opts);
    this.detail = opts.detail;
  }
};
globalThis.__mwpEnv = {}; // stands in for Vite's import.meta.env

// ---- import the REAL modules --------------------------------------------------
const M = await import(`${OUT}/lib/monetization.mjs`);
const PS = await import(`${OUT}/lib/proStatus.mjs`);
const MASCOT = await import(`${OUT}/lib/mascots.mjs`);
const PROMO = await import(`${OUT}/lib/promoCodes.mjs`);

// The PRE-GATE reader, inlined. This is what every pro reader looked like
// before this round: the raw key was resolved (or substring-matched) to a tier
// and honoured with NO ledger check. A raw `weather:pro_tier_id` write of a real
// tier id granted slots + ad-free, no purchase and no receipt anywhere. Keeping
// it here as the negative control proves the gate CHANGED the answer, not just
// that everything now reads as free.
function legacyUngatedRead() {
  const raw = localStorageShim.getItem("weather:pro_tier_id");
  const byId = M.resolveTierId(raw); // what getGrantedTierId's ungated half does
  const byName = M.resolveTierId(localStorageShim.getItem("weather:pro_tier"));
  const tier = byId ?? byName;
  if (!tier) return { tier: null, slots: 1, isUnlocked: false, adFree: false };
  const slots = M.slotsForTierId(tier) ?? 1;
  const adFree = localStorageShim.getItem("weather:adfree") === "true";
  return { tier, slots, isUnlocked: slots > 1 || slots === "Unlimited", adFree };
}

// ---- tiny assertion harness ---------------------------------------------------
let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond) {
  if (cond) {
    pass++;
    console.log(`  ok   ${name}`);
  } else {
    fail++;
    failures.push(name);
    console.log(`  FAIL ${name}`);
  }
}
function fresh() {
  backing.clear();
}

// ---- helpers that mirror a real grant / a raw tamper -------------------------
function legitGrant(tierId, method = "self_reported") {
  fresh();
  M.unlockTierDirectly(tierId, { provider: "buymeacoffee", method });
}

console.log("\n== POSITIVE: a real grant mints a receipt and the readers agree ==\n");
legitGrant("party_pack_root_beer_tier");
check("unlockTierDirectly wrote the receipt ledger", M.getDonationReceipts().some(
  (r) => r.tierId === "party_pack_root_beer_tier",
));
check("getGrantedTierId honours the backed tier", M.getGrantedTierId() === "party_pack_root_beer_tier");
check("readProPackage sees the unlocked package", PS.readProPackage().isUnlocked === true);
check("readProPackage reports unlimited slots", PS.readProPackage().effectiveSlots === 999);
check("isAdFreeActive true for a backed lifetime grant", M.isAdFreeActive() === true);
{
  const barrel = MASCOT.MASCOTS.find((m) => m.defaultTier === "party_pack");
  check("Golden Beaver mascot unlocks for a real Party supporter", MASCOT.isMascotUnlocked(barrel) === true);
}

console.log("\n== NEGATIVE: pro keys with NO ledger entry read as free ==\n");
// Simulate a hand-edited key / devtools / old-build write: full party keys, empty ledger.
fresh();
localStorageShim.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
localStorageShim.setItem("weather:adfree", "true");
localStorageShim.setItem("weather:pro_adfree", "true");
localStorageShim.setItem("weather:pro_tier", "Party Pack Root Beer");
check("raw party keys, empty ledger -> getGrantedTierId is null", M.getGrantedTierId() === null);
check("raw party keys, empty ledger -> readProPackage not unlocked", PS.readProPackage().isUnlocked === false);
check("raw party keys, empty ledger -> isAdFreeActive false", M.isAdFreeActive() === false);
check("raw party keys, empty ledger -> effective slots fall to 1", PS.readProPackage().effectiveSlots === 1);
check("raw ad-free flags, empty ledger -> not ad-free", M.isAdFreeActive() === false);
{
  const barrel = MASCOT.MASCOTS.find((m) => m.defaultTier === "party_pack");
  check("raw party keys, empty ledger -> VIP mascot stays locked", MASCOT.isMascotUnlocked(barrel) === false);
}

console.log("\n== NEGATIVE: a receipt ABOVE the claim still downgrades the claim ==\n");
// Ledger says Large; the keys claim Party. The keys cannot stand above the ledger.
fresh();
M.recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
localStorageShim.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
check("claim above the highest receipt is rejected", M.getGrantedTierId() === null);

console.log("\n== NEGATIVE (control): the UNGATED pre-gate reader still grants from a raw key ==\n");
// This is the hole this round closes: a raw write of a GENUINE tier id, with no
// receipt, granted the entitlement. The pre-gate reader honours it; the gated
// reader (getGrantedTierId) must not. If this FAILS the control is
// indistinguishable from the fixed code and the check proves nothing.
const legacyUnlocked = (() => {
  fresh();
  localStorageShim.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
  localStorageShim.setItem("weather:adfree", "true");
  const legacy = legacyUngatedRead(); // the pre-gate answer
  const gated = M.getGrantedTierId(); // the post-gate answer
  return legacy.isUnlocked === true && legacy.slots === "Unlimited" && legacy.adFree === true && gated === null;
})();
check("pre-gate reader grants a raw party write while the gated reader reads free (the hole this round closes)", legacyUnlocked === true);

console.log("\n== THE downgrade: revoke clears raw keys, keeps a legit receipt ==\n");
fresh();
M.recordDonationReceipt("large_root_beer_tier", "paypal", "url_return"); // legit, must survive
localStorageShim.setItem("weather:pro_tier_id", "party_pack_root_beer_tier"); // unsupported claim
localStorageShim.setItem("weather:adfree", "true");
localStorageShim.setItem("weather:pro_slots", "999");
const revoked = M.revokeUnsupportedProState();
check("revoke returns the tier it downgraded", revoked === "party_pack_root_beer_tier");
check("revoke cleared the raw tier id key", localStorageShim.getItem("weather:pro_tier_id") === null);
check("revoke cleared the raw ad-free flag", localStorageShim.getItem("weather:adfree") === null);
check("revoke did NOT wipe the legit receipt", M.getDonationReceipts().some(
  (r) => r.tierId === "large_root_beer_tier",
));
check("revoke is a no-op once the claim is backed", (() => {
  legitGrant("medium_root_beer_tier");
  return M.revokeUnsupportedProState() === null && M.getGrantedTierId() === "medium_root_beer_tier";
})());

console.log("\n== CONTROLS: the ?tx= URL bypass still fails ==\n");
// No pending tier, no paid flag - a bare tx= must not prove payment.
fresh();
{
  const r = M.processPaymentReturnParams("?tx=x&tier=large_root_beer_tier");
  check("bare ?tx= alone -> no_payment", r.success === false && r.error === "no_payment");
}
// Even with a matching pending tier, tx alone is not proof of payment.
fresh();
M.setPendingDonationTier("large_root_beer_tier");
{
  const r = M.processPaymentReturnParams("?tx=x&tier=large_root_beer_tier");
  check("?tx= with pending tier -> still no_payment", r.success === false && r.error === "no_payment");
}
// A real url_return with a matching pending tier still grants (and mints a receipt).
// 2026-12-29: the dwell gate now requires a genuine OPENED checkout, so the
// "legit" case must (a) open it (setPendingDonationTier(tier, true)) and
// (b) backdate the opened_at marker past CHECKOUT_DWELL_MIN_MS (30 s).
const backdateOpened = (tierId) => {
  M.setPendingDonationTier(tierId, true);
  localStorageShim.setItem("weather:pending_donation_opened_at", String(Date.now() - 31_000));
};
fresh();
backdateOpened("large_root_beer_tier");
{
  const r = M.processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
  check("legit ?paid=true url_return still unlocks (dwell satisfied)", r.success === true && r.tierId === "large_root_beer_tier");
  check("url_return minted a ledger receipt", M.getDonationReceipts().some(
    (x) => x.tierId === "large_root_beer_tier" && x.method === "url_return",
  ));
}

console.log("\n== 2026-12-29: the dwell gate closes the 'open then type ?paid=true instantly' exploit ==\n");
// A checkout that was JUST opened (< 30 s) must not unlock — the round-trip is
// too fast to have paid.
fresh();
M.setPendingDonationTier("large_root_beer_tier", true); // opened_at = now, 0 ms old
{
  const r = M.processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
  check("?paid=true opened <30s ago -> no_payment (dwell)", r.success === false && r.error === "no_payment");
}
// A pending tier that was NEVER opened through a pay button (no opened_at marker)
// must not unlock — closing the modal-sync-only path.
fresh();
M.setPendingDonationTier("large_root_beer_tier"); // no opened_at marker
{
  const r = M.processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
  check("?paid=true with no opened checkout -> no_payment", r.success === false && r.error === "no_payment");
}
// An open checkout older than CHECKOUT_MAX_AGE_MS (6 h) is a stale offer.
fresh();
M.setPendingDonationTier("large_root_beer_tier", true);
localStorageShim.setItem("weather:pending_donation_opened_at", String(Date.now() - 7 * 60 * 60 * 1000));
{
  const r = M.processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
  check("?paid=true on a 7 h old checkout -> no_payment (stale)", r.success === false && r.error === "no_payment");
}

console.log("\n== PROMO path still writes the ledger (method promo_code) ==\n");
// Register a synthetic code the same way the code hash is computed, then claim it.
{
  const normalize = (c) => c.trim().toUpperCase().replace(/\s+/g, "");
  const enc = new TextEncoder();
  const digest = await win.crypto.subtle.digest("SHA-256", enc.encode(normalize("HARNESS-PARTY")));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (PROMO.VALID_CODE_HASHES) {
    PROMO.VALID_CODE_HASHES[hex] = {
      plan: "PARTY",
      campaign: "HARNESS",
      tier: "Party Pack Root Beer",
      slots: "Unlimited",
      adFree: "FOREVER",
      redeemBy: "2099-12-24",
    };
  }
  fresh();
  const res = await PROMO.claimPromoCode("HARNESS-PARTY");
  check("promo claim succeeds", res.success === true);
  check("promo claim minted a promo_code receipt", M.getDonationReceipts().some(
    (r) => r.tierId === "party_pack_root_beer_tier" && r.method === "promo_code",
  ));
  check("promo claim grants the entitlement", M.getGrantedTierId() === "party_pack_root_beer_tier");
}

// ---- summary ------------------------------------------------------------------
console.log(`\n${"=".repeat(52)}\n${pass} passed / ${fail} failed`);
if (fail > 0) {
  console.log("failures:");
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
