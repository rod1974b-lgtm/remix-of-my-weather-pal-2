// src/lib/monetization.ts
import { logError } from "@/lib/errorHandling";
import { getAppOrigin } from "@/lib/constants";

export interface RootBeerTier {
  id: string;
  name: string;
  price: number;
  displayPrice: string;
  durationDays: number | null;
  adFreeForever: boolean;
  bonus: {
    customBackgrounds: number;
    aiBackgrounds: number;
    noAdsForever: boolean;
    label: string;
  };
  tagline: string;
  badge: string;
  productId: string;
  perks?: {
    backgrounds?: string;
    aiGenerations?: string;
    adFree?: string;
    celebration?: string;
  };
}

export interface TierPaymentConfigItem {
  id: string;
  name: string;
  amount: number;
  displayPrice: string;
  slots: number | "Unlimited";
  adFree: boolean;
  adFreeDays: number | null;
  adFreeDesc: string;
  plan: string;
  bmacExtraUrl: string;
}

export const ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE: RootBeerTier[] = [
  {
    id: "small_root_beer_tier",
    name: "Small Root Beer",
    price: 1.0,
    displayPrice: "$1.00",
    durationDays: null,
    adFreeForever: false,
    bonus: {
      customBackgrounds: 3,
      aiBackgrounds: 2,
      noAdsForever: false,
      label: "3 Wallpaper Slots (Ads remain active)",
    },
    tagline: "3 slots, ads still on",
    badge: "🍺",
    productId: "tier_small_root_beer",
    perks: {
      backgrounds: "3 Custom Wallpaper Slots",
      aiGenerations: "2 AI Generations",
      adFree: "Ads remain active",
      celebration: "Small Root Beer Badge",
    },
  },
  {
    id: "medium_root_beer_tier",
    name: "Medium Root Beer",
    price: 3.0,
    displayPrice: "$3.00",
    durationDays: 30,
    adFreeForever: false,
    bonus: {
      customBackgrounds: 6,
      aiBackgrounds: 4,
      noAdsForever: false,
      label: "6 Wallpaper Slots + 30 Days Ad-Free",
    },
    tagline: "6 slots, ads off for 30 days",
    badge: "🍺🍺",
    productId: "tier_medium_root_beer",
    perks: {
      backgrounds: "6 Custom Wallpaper Slots",
      aiGenerations: "4 AI Generations",
      adFree: "Ad-free for 30 days",
      celebration: "Medium Root Beer Badge",
    },
  },
  {
    id: "large_root_beer_tier",
    name: "Large Root Beer",
    price: 5.0,
    displayPrice: "$5.00",
    durationDays: 365,
    adFreeForever: false,
    bonus: {
      customBackgrounds: 10,
      aiBackgrounds: 6,
      noAdsForever: false,
      label: "10 Wallpaper Slots + 365 Days Ad-Free",
    },
    tagline: "10 slots, ads off for 365 days",
    badge: "🍺🍺🍺",
    productId: "tier_large_root_beer",
    perks: {
      backgrounds: "10 Custom Wallpaper Slots",
      aiGenerations: "6 AI Generations",
      adFree: "Ad-free for 365 days",
      celebration: "Large Root Beer Badge",
    },
  },
  {
    id: "party_pack_root_beer_tier",
    name: "Party Pack Root Beer",
    price: 10.0,
    displayPrice: "$10.00",
    durationDays: null,
    adFreeForever: true,
    bonus: {
      customBackgrounds: 999999,
      aiBackgrounds: 999999,
      noAdsForever: true,
      label: "Unlimited Wallpaper Slots + Ad-Free Forever",
    },
    tagline: "Unlimited slots, ads off forever",
    badge: "🎉🍺",
    productId: "tier_party_pack_root_beer",
    perks: {
      backgrounds: "Unlimited Wallpaper Slots",
      aiGenerations: "Unlimited AI Generations",
      adFree: "Ad-free forever",
      celebration: "Party Pack Supporter Badge",
    },
  },
];

export const ROOT_BEER_TIERS = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE;

/**
 * i18n key suffix for a tier id: "small_root_beer_tier" -> "small".
 *
 * E2 remainder (2026-12-15): tier names, taglines, bonus labels, perk lines and
 * ad-free descriptions used to be plain English data rendered directly, so 28
 * on-screen strings stayed English in all 13 non-English locales. They are now
 * looked up as `tier_name_small`, `tier_tagline_party_pack`, etc. This helper is
 * the single place that maps an id to that suffix, so a component cannot invent a
 * slightly different key and miss the translation.
 *
 * Returns null for an unknown id — callers must then fall back to the English
 * data field rather than guessing a tier.
 */
export function tierKeySuffix(
  tierId: string | null | undefined,
): "small" | "medium" | "large" | "party_pack" | null {
  switch (tierId) {
    case "small_root_beer_tier":
      return "small";
    case "medium_root_beer_tier":
      return "medium";
    case "large_root_beer_tier":
      return "large";
    case "party_pack_root_beer_tier":
      return "party_pack";
    default:
      return null;
  }
}

export const TIER_PAYMENT_CONFIG: Record<string, TierPaymentConfigItem> = {
  small_root_beer_tier: {
    id: "small_root_beer_tier",
    name: "Small Root Beer",
    amount: 1.0,
    displayPrice: "$1.00",
    slots: 3,
    adFree: false,
    adFreeDays: 0,
    adFreeDesc: "Ads remain active",
    plan: "tier_small",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/?extra=small-root-beer",
  },
  medium_root_beer_tier: {
    id: "medium_root_beer_tier",
    name: "Medium Root Beer",
    amount: 3.0,
    displayPrice: "$3.00",
    slots: 6,
    adFree: true,
    adFreeDays: 30,
    adFreeDesc: "Ads off for 30 days",
    plan: "tier_medium",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/?extra=medium-root-beer",
  },
  large_root_beer_tier: {
    id: "large_root_beer_tier",
    name: "Large Root Beer",
    amount: 5.0,
    displayPrice: "$5.00",
    slots: 10,
    adFree: true,
    adFreeDays: 365,
    adFreeDesc: "Ads off for 365 days",
    plan: "tier_large",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/?extra=large-root-beer",
  },
  party_pack_root_beer_tier: {
    id: "party_pack_root_beer_tier",
    name: "Party Pack Root Beer",
    amount: 10.0,
    displayPrice: "$10.00",
    slots: "Unlimited",
    adFree: true,
    adFreeDays: null,
    adFreeDesc: "Ads off forever",
    plan: "tier_party_pack",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/?extra=party-pack-root-beer",
  },
};

export const TIER_ORDER: string[] = [
  "small_root_beer_tier",
  "medium_root_beer_tier",
  "large_root_beer_tier",
  "party_pack_root_beer_tier",
];

export const STORAGE_KEYS = {
  PRO_TIER: "weather:pro_tier",
  PRO_SLOTS: "weather:pro_slots",
  PRO_ADFREE: "weather:pro_adfree",
  PRO_TIER_ID: "weather:pro_tier_id",
  PRO_UNTIL: "weather:pro_until",
  ADFREE: "weather:adfree",
  THANKYOU_BG_PREFIX: "weather:thankyou_bg:",
  MONETIZATION_PREFIX: "weather:monetization:",
  PENDING_DONATION_TIER: "weather:pending_donation_tier",
  /** E1: local, tamper-evident-ish ledger of every granted tier (see recordDonationReceipt). */
  DONATION_RECEIPTS: "weather:donation_receipts",
  PENDING_DONATION_OPENED_AT: "weather:pending_donation_opened_at",
  GALLERY_AD_BONUS_TIME: "weather:gallery-ad-bonus-time",
  /**
   * Per-slot 24h ad grants. JSON map { "1": epochMs, "2": epochMs } — slot indexes
   * (0-based) to the time the rewarded ad for that slot was completed. Slots 2 and
   * 3 (indexes 1 and 2) each have their OWN timer: watching one ad unlocks that
   * one slot for 24 hours, not both.
   */
  GALLERY_AD_SLOT_BONUS: "weather:gallery-ad-slot-bonus",
} as const;

/** Slot indexes (0-based) unlockable by a rewarded ad for 24 hours. */
export const AD_UNLOCKABLE_SLOT_INDEXES = [1, 2] as const;

/** The 10-slot ladder the Gallery advertises (see slotLayout.ts MAX_SLOTS). */
export const TIER_SLOT_LADDER = { small: 3, medium: 6, large: 10 } as const;

/**
 * THE slot authority: tier id -> slot count, derived from TIER_SLOT_LADDER.
 *
 * WHY THIS IS A FUNCTION AND NOT A READ. Slot counts used to be written to
 * `weather:pro_slots` and then recomputed by `proStatus.ts` from whether the tier
 * name happened to contain "small"/"medium"/"large". That is two sources of truth,
 * and the second one won while the first was still being written - so a stored value
 * was decoration, and a string like `weather:pro_tier_id = "not_a_real_tier_large"`
 * granted 10 slots to somebody who never bought anything. Everything that needs a
 * slot count now asks this function, and it only ever answers for a tier id that
 * actually exists in TIER_PAYMENT_CONFIG. Party Pack is unlimited by definition, so
 * it is not in the ladder.
 *
 * Returns null for anything unresolvable - callers must treat null as "no paid
 * entitlement", not as a default tier.
 */
export function slotsForTierId(tierId: string | null | undefined): number | "Unlimited" | null {
  const id = resolveTierId(tierId ?? undefined);
  if (!id) return null;
  if (id === "small_root_beer_tier") return TIER_SLOT_LADDER.small;
  if (id === "medium_root_beer_tier") return TIER_SLOT_LADDER.medium;
  if (id === "large_root_beer_tier") return TIER_SLOT_LADDER.large;
  if (id === "party_pack_root_beer_tier") return "Unlimited";
  return null;
}

/**
 * THE UNGATED read of the raw pro keys, resolved to a real tier id.
 *
 * Reads, in order: the id written at grant time, the tier NAME (so installs that
 * predate `weather:pro_tier_id` still resolve - "Small Root Beer" matches
 * `small_root_beer_tier`), then the per-tier `weather:monetization:*` flags.
 *
 * Private on purpose: this is the pre-gate answer - what the keys CLAIM. The
 * public reader (getGrantedTierId) applies the receipt gate on top of it, and
 * the downgrade pass (revokeUnsupportedProState) reads through it so the two
 * never loop into each other.
 *
 * The old reader accepted a tier name as proof of entitlement without ever
 * resolving it. Now a name that does not match a real tier resolves to null, which
 * is what makes "any string containing 'large' gets 10 slots" impossible.
 */
function readStoredTierId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const storedId = localStorage.getItem(STORAGE_KEYS.PRO_TIER_ID);
    const byId = resolveTierId(storedId);
    if (byId) return byId;
    const byName = resolveTierId(localStorage.getItem(STORAGE_KEYS.PRO_TIER));
    if (byName) return byName;
    // Per-tier `weather:monetization:*` flags, newest tier first. Inlined here
    // (not delegated to the GATED getPaidTier) so the raw claim is readable even
    // when the ledger does not support it - that is exactly the case the
    // downgrade pass must see in order to act.
    for (let i = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.length - 1; i >= 0; i--) {
      const tier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE[i]!;
      if (localStorage.getItem(`${STORAGE_KEYS.MONETIZATION_PREFIX}${tier.id}`) === "true") {
        return tier.id;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Which tier this device actually holds, resolved to a real tier id.
 *
 * 2026-12-21 (item 6, "free without paying"): the raw keys only ANSWER WHAT
 * THE DEVICE CLAIMS - entitlement comes from the receipt ledger. A stored tier
 * with no ledger entry (or only lower ones) reads as "no tier": the reader
 * gate makes that so here, and the verification pass
 * (revokeUnsupportedProState, run at app start) downgrades the stored keys
 * themselves. The ledger and the thank-you backgrounds are never touched by
 * either - a receipt for ANY real tier is kept even when the keys of the
 * tier it belongs to are revoked.
 */
export function getGrantedTierId(): string | null {
  const stored = readStoredTierId();
  if (!stored) return null;
  if (!receiptSupportsTier(stored)) return null;
  return stored;
}

/**
 * The 2026-12-21 receipt gate (item 6, "free without paying").
 *
 * Every grant path (unlockTierDirectly - which the URL return, the modal's
 * "I Contributed" button and the promo redemption all funnel through) writes a
 * receipt to the local ledger. The READERS of the pro keys, however, trusted
 * whatever a raw `localStorage.setItem` put in `weather:pro_tier`,
 * `weather:pro_tier_id`, the per-tier flags, the ad-free flags or
 * `weather:pro_lifetime`: a hand-written key granted the full entitlement
 * with no receipt anywhere. The URL bypass and the promo ledger are closed;
 * this closes the last side of the loop - the raw keys.
 *
 * A stored tier is honoured only when the receipt ledger supports it: a
 * receipt supports a tier when it is for that tier or a strictly HIGHER one.
 * The ledger keeps the most recent grants first, so a Medium receipt that
 * followed a Party Pack grant means the lifetime entitlement is spent, and
 * the stored keys of the lower tier must not keep it alive.
 *
 * The gate only READS the ledger. It never removes receipts, so a supporter
 * who has both a receipt and the keys keeps the grant; a raw key write
 * cannot invent entitlement out of nothing. The rank table is the single
 * source of the tier order the gate and the readers agree on.
 */
export const PRO_TIER_RANK: Record<string, number> = {
  small_root_beer_tier: 1,
  medium_root_beer_tier: 2,
  large_root_beer_tier: 3,
  party_pack_root_beer_tier: 4,
};

/**
 * Does the receipt ledger support this tier (a receipt for it or a higher one)?
 * `receipts` defaults to the live ledger; callers that already hold a parsed
 * list can pass it to avoid a second read.
 */
export function receiptSupportsTier(
  tierId: string | null | undefined,
  receipts: DonationReceipt[] = getDonationReceipts(),
): boolean {
  const required = tierId ? PRO_TIER_RANK[tierId] : undefined;
  if (required === undefined) return false;
  return receipts.some((r) => (PRO_TIER_RANK[r.tierId] ?? 0) >= required);
}

/** Cheap predicate: does ANY receipt exist that supports this tier? */
export function hasReceiptForTier(tierId: string | null | undefined): boolean {
  return receiptSupportsTier(tierId);
}

/**
 * THE downgrade. A pro state with no matching ledger entry is free: every raw
 * grant key is cleared (tier name + id, the per-tier flags, the ad-free
 * booleans, the expiry, the lifetime flag, the decorative slots string), the
 * receipt ledger itself is left untouched - a receipt that exists for some
 * tier still stands, and the thank-you backgrounds are preserved - and one
 * event is dispatched so the already-mounted readers refresh instead of
 * showing the grant until the next page load.
 *
 * Returns the tier that was revoked, or null when there was nothing to revoke
 * (which is the state a raw key write in a clean profile leaves behind).
 */
export function revokeUnsupportedProState(): string | null {
  if (typeof window === "undefined") return null;
  try {
    // The RAW claim, not the gated answer: getGrantedTierId() returns null exactly
    // when the claim is unsupported, which would make this pass a no-op.
    const stored = readStoredTierId();
    if (!stored || receiptSupportsTier(stored)) return null;

    const keys = [
      STORAGE_KEYS.PRO_TIER,
      STORAGE_KEYS.PRO_TIER_ID,
      STORAGE_KEYS.PRO_SLOTS,
      STORAGE_KEYS.PRO_ADFREE,
      STORAGE_KEYS.ADFREE,
      STORAGE_KEYS.PRO_UNTIL,
      "weather:pro_lifetime",
      "weather:pro_plan",
    ];
    for (const tier of ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE) {
      keys.push(`${STORAGE_KEYS.MONETIZATION_PREFIX}${tier.id}`);
    }
    for (const key of keys) {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(
      new CustomEvent("weather:pro-revoked", {
        detail: { tierId: stored, at: Date.now() },
      }),
    );
    return stored;
  } catch (err) {
    logError("monetization:revokeUnsupportedProState", err);
    return null;
  }
}

/** Slot count for whatever tier this device holds. Null means no paid entitlement. */
export function getGrantedSlotCount(): number | "Unlimited" | null {
  return slotsForTierId(getGrantedTierId());
}

/** Read the per-slot ad-grant map. Returns only grants still inside their 24 hours. */
export function getActiveAdSlotGrants(): Record<number, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GALLERY_AD_SLOT_BONUS);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const now = Date.now();
    const out: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || typeof v !== "number" || !Number.isFinite(v)) {
        continue;
      }
      if (now - v < 24 * 60 * 60 * 1000) out[idx] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/** Record a completed rewarded ad for one slot (0-based index). Returns the map written. */
export function grantAdSlotBonus(slotIndex: number): Record<number, number> {
  const current = getActiveAdSlotGrants();
  if (typeof window === "undefined") return current;
  if (!AD_UNLOCKABLE_SLOT_INDEXES.includes(slotIndex as 1 | 2)) return current;
  current[slotIndex] = Date.now();
  try {
    localStorage.setItem(STORAGE_KEYS.GALLERY_AD_SLOT_BONUS, JSON.stringify(current));
    window.dispatchEvent(
      new CustomEvent("weather:ad-slot-bonus", {
        detail: { slotIndex, timestamp: Date.now() },
      }),
    );
  } catch {
    /* storage full or blocked: the in-memory map still covers this session */
  }
  return current;
}

/** Has this specific slot (0-based index) been unlocked by a rewarded ad within 24 hours? */
export function isAdSlotUnlocked(slotIndex: number): boolean {
  return slotIndex in getActiveAdSlotGrants();
}

export function isValidTierId(id: unknown): boolean {
  if (typeof id !== "string") return false;
  return Boolean((TIER_PAYMENT_CONFIG as Record<string, unknown>)[id]);
}

export function getTierById(tierId: string): RootBeerTier | undefined {
  return ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((t) => t.id === tierId);
}

/**
 * Turn whatever a payment provider put in the return URL into a real tier id.
 *
 * Accepts, in order: an exact tier id, the productId, and — since the 2026-12-13
 * checkout URLs use `?extra=small-root-beer` — hyphenated/underscored slugs and
 * PayPal's `item_number=tier_small`. Slugs are matched on their alphanumeric
 * content only, so `small-root-beer`, `small_root_beer` and `smallrootbeer` all
 * resolve. Anything that does not match returns null: a return URL can never
 * invent a tier that is not in TIER_PAYMENT_CONFIG.
 */
export function resolveTierId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (isValidTierId(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  // "small-root-beer" / "tier_small" / "tier_large_root_beer" -> "smallrootbeer" / "tiersmall"
  const squashed = lower.replace(/[^a-z0-9]/g, "");
  for (const tier of ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE) {
    if (tier.id.toLowerCase() === lower || tier.productId.toLowerCase() === lower) {
      return tier.id;
    }
    const idSquashed = tier.id.toLowerCase().replace(/[^a-z0-9]/g, "");
    const productSquashed = tier.productId.toLowerCase().replace(/[^a-z0-9]/g, "");
    // A slug must equal one of them outright, or be a unique prefix of exactly one
    // ("tier_small" is a prefix of "tiersmall" but of nothing else). Prefix matching
    // is only accepted when it is unambiguous, so "tier" alone cannot pick a tier.
    if (squashed === idSquashed || squashed === productSquashed) {
      return tier.id;
    }
  }
  const prefixMatches = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.filter((tier) => {
    const idSquashed = tier.id.toLowerCase().replace(/[^a-z0-9]/g, "");
    const productSquashed = tier.productId.toLowerCase().replace(/[^a-z0-9]/g, "");
    return (
      squashed.length >= 4 &&
      (idSquashed.startsWith(squashed) || productSquashed.startsWith(squashed))
    );
  });
  if (prefixMatches.length !== 1) return null;
  const onlyMatch = prefixMatches[0];
  return onlyMatch ? onlyMatch.id : null;
}

export type DonationProvider = "googlepay" | "buymeacoffee" | "paypal" | "stripe" | "kofi";

export const DONATION_CONFIG = {
  payPalBusinessEmail: "rod1974b@gmail.com",
  payPalRecipient: "rod1974b",
  buyMeACoffeePage: "https://buymeacoffee.com/rod1974b",
};

/**
 * Returns origin or fallback production origin
 * Uses VITE_APP_URL env var (set in .env.local or hosting platform)
 * Falls back to window.location.origin in browser, then hardcoded production URL
 * Delegates to getAppOrigin from constants.ts for centralized logic
 */
const getAppOriginLocal = getAppOrigin;

/**
 * Returns true when Google Pay env vars appear to be set to real values.
 * The placeholder strings "your_google_pay_merchant_id_here" and "example"
 * indicate a configuration that will NOT work — Google Pay then falls through
 * to the explicit Buy Me A Coffee / PayPal buttons below.
 *
 * Usage: check this BEFORE rendering a Google Pay button so the UI can
 * disable/hide it or show a tooltip explaining the need to configure env.
 */
export function isGooglePayConfigured(
  merchantId?: string,
  gateway?: string,
  gatewayMerchantId?: string,
): boolean {
  return (
    Boolean(merchantId && merchantId !== "your_google_pay_merchant_id_here") &&
    Boolean(gateway && gateway !== "example") &&
    Boolean(gatewayMerchantId && gatewayMerchantId !== "your_gateway_merchant_id_here")
  );
}

/**
 * Constructs Buy Me A Coffee URL for the tier with ?tier={tierId} attached
 */
export function getBuyMeACoffeeUrl(tierId: string): string {
  const cfg = TIER_PAYMENT_CONFIG[tierId];
  if (!cfg) return DONATION_CONFIG.buyMeACoffeePage;
  const baseUrl = cfg.bmacExtraUrl || DONATION_CONFIG.buyMeACoffeePage;
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}tier=${encodeURIComponent(tierId)}`;
}

/**
 * Constructs PayPal Standard payment URL with amount, custom=tierId, and return URL ?tier=tierId&paid=true
 */
export function getPayPalUrl(tierId: string): string {
  const cfg = TIER_PAYMENT_CONFIG[tierId];
  if (!cfg) {
    return `https://www.paypal.com/paypalme/${DONATION_CONFIG.payPalRecipient}/10`;
  }
  const appOrigin = getAppOriginLocal();
  const returnUrl = `${appOrigin}/?tier=${encodeURIComponent(tierId)}&paid=true`;
  const cancelUrl = `${appOrigin}/?tier=${encodeURIComponent(tierId)}&cancelled=true`;

  const params = new URLSearchParams({
    cmd: "_xclick",
    business: DONATION_CONFIG.payPalBusinessEmail,
    item_name: `My Weather Pal - ${cfg.name}`,
    item_number: cfg.plan,
    amount: cfg.amount.toFixed(2),
    currency_code: "USD",
    no_shipping: "1",
    no_note: "1",
    custom: tierId,
    return: returnUrl,
    cancel_return: cancelUrl,
    rm: "2",
  });

  return `https://www.paypal.com/cgi-bin/webscr?${params.toString()}`;
}

export const getDonationUrl = (tierId: string, provider: DonationProvider): string => {
  if (provider === "buymeacoffee") {
    return getBuyMeACoffeeUrl(tierId);
  }
  if (provider === "paypal") {
    return getPayPalUrl(tierId);
  }
  return getBuyMeACoffeeUrl(tierId);
};

/**
 * 2026-12-29 (payment-verification hardening).
 *
 * A client-side-only guard, because this app has no backend to verify
 * payments with (see recordDonationReceipt's note — BMAC has no
 * verification API, and the app's deploy pipeline cannot currently host
 * a webhook). It closes the "free root beer" exploit where a supporter
 * opens a checkout and, within the same second, types
 * `/?tier=...&paid=true` into the address bar and gets the tier —
 * `paid=true` is our own marker, not proof that money moved.
 *
 * A REAL payment round-trip takes minutes: PayPal redirects the user to
 * paypal.com and back, Buy Me a Coffee's tab is used for minutes of
 * checkout. So a URL return is only honoured when
 *
 *   1. a REAL checkout was genuinely opened for the pending tier — the
 *      `weather:pending_donation_opened_at` marker is only written by
 *      setPendingDonationTier(tier, true), which the pay buttons and GPay
 *      call at click time; merely opening the modal (tier-sync effect)
 *      writes the tier WITHOUT the opened marker, so a modal-only pending
 *      tier can no longer back a URL return;
 *   2. at least CHECKOUT_DWELL_MIN_MS (30 s) has elapsed since that open —
 *      the "open then type it instantly" exploit — and
 *   3. at most CHECKOUT_MAX_AGE_MS (6 h), matching PayPal's own session
 *      expiry — a stale offer is dropped.
 *
 * The same dwell window gates the modal's "I Contributed" self-report
 * button (see components/PaymentModal.tsx), which additionally requires
 * the ticked confirmation checkbox.
 *
 * Neither guard is a server-side verification: a determined user with
 * devtools can still forge localStorage. They raise the cost of the
 * casual exploit from two seconds to "wait 30 s with a real open
 * checkout marker", which is the bar this project needs until a webhook
 * backend exists.
 */
export const CHECKOUT_DWELL_MIN_MS = 30_000;
/** Max lifetime of an open checkout: 6 h, matching PayPal's own session expiry. */
export const CHECKOUT_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * Is the recorded checkout inside the payable window? Reads the
 * `weather:pending_donation_opened_at` marker that setPendingDonationTier(tier, true)
 * writes when a REAL checkout is opened (the pay buttons and GPay do this;
 * merely opening the modal does not — its tier-sync effect writes the tier
 * WITHOUT the opened marker).
 *
 * Semantics: no marker at all => the pending tier came from the modal sync,
 * not from an opened checkout, so the URL return is rejected (false). A
 * marker less than 30 s old is the "typed it in instantly" exploit (false).
 * A marker older than 6 h is a stale offer (false).
 */
export const checkoutDwellOk = (): boolean => {
  const openedAt = getPendingDonationOpenedAt();
  if (openedAt === null) return false;
  const elapsed = Date.now() - openedAt;
  if (elapsed < CHECKOUT_DWELL_MIN_MS) return false;
  if (elapsed > CHECKOUT_MAX_AGE_MS) return false;
  return true;
};

/**
 * Remembers which tier the user was about to pay for, so a return URL can be
 * checked against it. `checkoutOpened` additionally records WHEN a real
 * checkout tab was opened, which is what lets the "I Contributed" prompt be
 * restored after the page reloads without letting a plain focus event create
 * one (see components/PaymentModal.tsx).
 */
export const setPendingDonationTier = (tierId: string, checkoutOpened = false): boolean => {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEYS.PENDING_DONATION_TIER, tierId);
    if (checkoutOpened) {
      localStorage.setItem(STORAGE_KEYS.PENDING_DONATION_OPENED_AT, String(Date.now()));
    }
    return true;
  } catch {
    return false;
  }
};

/** Epoch ms of the last real checkout open for the pending tier, or null. */
export const getPendingDonationOpenedAt = (): number | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_DONATION_OPENED_AT);
    if (!raw) return null;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0 || ts > Date.now()) return null;
    return ts;
  } catch {
    return null;
  }
};

export const getPendingDonationTier = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_KEYS.PENDING_DONATION_TIER);
  } catch {
    return null;
  }
};

export const clearPendingDonationTier = () => {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEYS.PENDING_DONATION_OPENED_AT);
    localStorage.removeItem(STORAGE_KEYS.PENDING_DONATION_TIER);
  } catch {
    /* intentionally ignored */
  }
};

export const isThankYouBackgroundUnlocked = (tierId: string): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(`${STORAGE_KEYS.THANKYOU_BG_PREFIX}${tierId}`) === "true";
  } catch {
    return false;
  }
};

export const getAllUnlockedThankYouBackgrounds = (): string[] => {
  if (typeof window === "undefined") return [];
  try {
    return ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.filter((tier) =>
      isThankYouBackgroundUnlocked(tier.id),
    ).map((tier) => tier.id);
  } catch {
    return [];
  }
};

/**
 * Which tier the raw keys claim to be paid. GATED by the 2026-12-21 receipt
 * check: a `weather:pro_tier_id` / per-tier `weather:monetization:*` claim with
 * no matching ledger entry is answered as "no tier", so it cannot feed a
 * slot count or an entitlement. (The ungated claim is still reachable through
 * readStoredTierId(), which the downgrade pass and the support tooling use.)
 */
export const getPaidTier = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const directTier = localStorage.getItem(STORAGE_KEYS.PRO_TIER_ID);
    if (directTier && isValidTierId(directTier)) {
      return receiptSupportsTier(directTier) ? directTier : null;
    }

    for (let i = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.length - 1; i >= 0; i--) {
      const tier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE[i]!;
      if (localStorage.getItem(`${STORAGE_KEYS.MONETIZATION_PREFIX}${tier.id}`) === "true") {
        return receiptSupportsTier(tier.id) ? tier.id : null;
      }
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Parse the `weather:pro_until` value into an absolute timestamp.
 *
 * P2 fix. Two different writers put two different formats in this one key:
 *   unlockTierDirectly() writes epoch milliseconds  (String(Date.now() + 30d))
 *   claimPromoCode()      wrote a bare calendar date (until.toISOString().slice(0,10))
 * This reader used `Number(raw)`, which is NaN for a date string -> null -> the
 * expiry branch in isAdFreeActive() never ran, so a 30-day Medium tier stayed
 * ad-free forever. Proven: 31 days after a promo-claimed Medium, isAdFreeActive()
 * returned true.
 *
 * Both formats are accepted now, and any unparseable value is treated as "no
 * expiry information" rather than as an error - which is the safe direction only
 * because isAdFreeActive() no longer treats a missing expiry as "ads off".
 */
export const parseUntilValue = (raw: string | null): number | null => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Epoch milliseconds, as written by unlockTierDirectly().
  if (/^\d+$/.test(trimmed)) {
    const ms = Number(trimmed);
    return Number.isSafeInteger(ms) ? ms : null;
  }

  // ISO calendar date or date-time, as written by claimPromoCode().
  // A bare "YYYY-MM-DD" is read as UTC midnight; callers that mean "through the
  // end of that day" use toEndOfDayUtc() below so a code does not die 07:00 too
  // early for an Asia/Bangkok user.
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
};

/** End of the given UTC calendar day, as an absolute timestamp. */
export const toEndOfDayUtc = (calendarDate: string): number => {
  const parsed = Date.parse(calendarDate);
  if (Number.isNaN(parsed)) return NaN;
  return parsed + 24 * 60 * 60 * 1000 - 1;
};

export const getPaidTierExpiry = (): number | null => {
  if (typeof window === "undefined") return null;
  try {
    return parseUntilValue(localStorage.getItem(STORAGE_KEYS.PRO_UNTIL));
  } catch {
    return null;
  }
};

/**
 * Is the paid ad-free period still running?
 *
 * P2 fix. The boolean flags `weather:adfree` / `weather:pro_adfree` used to be
 * checked FIRST and returned true unconditionally, so even after pro_until had
 * passed the user kept an ad-free app: writing the flag was effectively a
 * permanent grant. The expiry is now the authority whenever it exists, and the
 * flags only matter when there is no expiry at all (which means lifetime).
 *
 * Expired entitlements are also cleaned out of storage, so a later read - and
 * proStatus.ts, which reads the same keys - cannot still see the old grant.
 */
export const isAdFreeActive = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    // 2026-12-21 (item 6): ad-free is a benefit of a real tier grant, not of the
    // raw flags. A `weather:adfree` / `weather:pro_until` pair with no ledger
    // entry - or only a Small one, which is ad-supported - must not turn ads off
    // for free. The gate only READS the ledger; it revokes nothing here (the
    // expiry branch below still clears an EXPIRED grant's flags as before).
    const adFreeBacked = getDonationReceipts().some((r) => (PRO_TIER_RANK[r.tierId] ?? 0) >= 2);
    if (!adFreeBacked) return false;

    const expiry = getPaidTierExpiry();

    if (expiry !== null) {
      if (expiry > Date.now()) return true;
      // Past its end date: revoke the stored flags so no other reader can honour
      // an expired grant.
      localStorage.setItem(STORAGE_KEYS.ADFREE, "false");
      localStorage.setItem(STORAGE_KEYS.PRO_ADFREE, "false");
      localStorage.removeItem(STORAGE_KEYS.PRO_UNTIL);
      return false;
    }

    // No expiry recorded at all -> the grant was lifetime (Party Pack clears
    // PRO_UNTIL on purpose).
    return (
      localStorage.getItem(STORAGE_KEYS.ADFREE) === "true" ||
      localStorage.getItem(STORAGE_KEYS.PRO_ADFREE) === "true"
    );
  } catch {
    return false;
  }
};

/**
 * Directly unlocks a tier by setting package config in localStorage
 * and dispatching `weather:pro-unlocked`
 */
export function unlockTierDirectly(
  tierId: string,
  grant: GrantContext = { provider: "unknown", method: "self_reported" },
): boolean {
  if (typeof window === "undefined") return false;
  const cfg = TIER_PAYMENT_CONFIG[tierId];
  if (!cfg) return false;

  try {
    // THE grant path. URL returns, the modal's "I Contributed" button and promo
    // redemptions all run through this function, so the tier, the ad-free period
    // and the receipt are written one way for every grant.
    //
    // 2026-12-14 promo round: promoCodes.ts used to have its own setItem block and
    // never came here, so a promo unlock recorded no receipt at all. It calls this
    // function now.
    localStorage.setItem(STORAGE_KEYS.PRO_TIER, cfg.name);
    localStorage.setItem(STORAGE_KEYS.PRO_TIER_ID, cfg.id);
    // Written from the ladder, not from whatever the caller's record said, and read
    // back through slotsForTierId() - see "the slot authority" above.
    localStorage.setItem(STORAGE_KEYS.PRO_SLOTS, String(slotsForTierId(cfg.id) ?? cfg.slots));
    // Stale lifetime flag from a previous Party Pack grant would otherwise keep a
    // Medium/Small package looking ad-free forever.
    localStorage.removeItem("weather:pro_lifetime");

    if (cfg.id === "small_root_beer_tier") {
      localStorage.setItem(STORAGE_KEYS.PRO_ADFREE, "false");
      localStorage.setItem(STORAGE_KEYS.ADFREE, "false");
      localStorage.removeItem(STORAGE_KEYS.PRO_UNTIL);
    } else if (cfg.id === "medium_root_beer_tier") {
      const expiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem(STORAGE_KEYS.PRO_ADFREE, "true");
      localStorage.setItem(STORAGE_KEYS.ADFREE, "true");
      localStorage.setItem(STORAGE_KEYS.PRO_UNTIL, String(expiry));
    } else if (cfg.id === "large_root_beer_tier") {
      const expiry = Date.now() + 365 * 24 * 60 * 60 * 1000;
      localStorage.setItem(STORAGE_KEYS.PRO_ADFREE, "true");
      localStorage.setItem(STORAGE_KEYS.ADFREE, "true");
      localStorage.setItem(STORAGE_KEYS.PRO_UNTIL, String(expiry));
    } else if (cfg.id === "party_pack_root_beer_tier") {
      localStorage.setItem(STORAGE_KEYS.PRO_ADFREE, "true");
      localStorage.setItem(STORAGE_KEYS.ADFREE, "true");
      localStorage.setItem("weather:pro_lifetime", "true");
      localStorage.removeItem(STORAGE_KEYS.PRO_UNTIL);
    }

    localStorage.setItem(`${STORAGE_KEYS.MONETIZATION_PREFIX}${cfg.id}`, "true");
    saveThankYouBackgroundForever(cfg.id);

    // E1: every granted tier is written to the local receipt ledger, together
    // with how it was granted. `method` is the important field - "url_return"
    // means the provider's own redirect carried the paid flag, "self_reported"
    // means the user pressed the confirm button in the modal, and "promo_code"
    // means a voucher was redeemed (claimPromoCode in promoCodes.ts).
    recordDonationReceipt(cfg.id, grant.provider ?? "unknown", grant.method ?? "self_reported");

    window.dispatchEvent(
      new CustomEvent("weather:pro-unlocked", {
        detail: {
          tierId: cfg.id,
          tierName: cfg.name,
          slots: cfg.slots,
          adFree: cfg.adFree,
          unlockedAt: Date.now(),
        },
      }),
    );

    return true;
  } catch (err) {
    logError("monetization:unlockTierDirectly", err);
    return false;
  }
}

/**
 * E1 (2026-12-13) — local receipt ledger.
 *
 * WHY. Buy Me a Coffee has no payment-verification API, so this app cannot
 * confirm a contribution from the provider side; the grant has always come
 * either from `?paid=true` on the return URL or from the user pressing
 * "I Contributed". The user's choice for this round was to keep that honour
 * system but make it honest and auditable: every grant is now recorded with
 * the tier, the provider used, how it was granted, and when. That means a
 * supporter can be checked against their BMAC/PayPal history, and a support
 * request has something concrete to quote. It also feeds the modal's
 * "awaiting confirmation" line.
 *
 * This is a LOCAL record only. It is not proof of payment and is never sent
 * anywhere. Promo codes are still verified by hash (see promoCodes.ts), but since
 * 2026-12-14 the grant itself goes through unlockTierDirectly, so a redemption
 * appears in this ledger with method "promo_code" like any other grant.
 */
export const DONATION_PROVIDERS = [
  "buymeacoffee",
  "paypal",
  "googlepay",
  "googleplay",
  "promo",
  "unknown",
] as const;

export type DonationProviderName = (typeof DONATION_PROVIDERS)[number];

export const DONATION_METHODS = ["url_return", "self_reported", "promo_code"] as const;
export type DonationMethod = (typeof DONATION_METHODS)[number];

/**
 * How a grant was made. Passed by whoever calls `unlockTierDirectly`; the
 * default is deliberately the least trustworthy value so a caller that forgets
 * to say cannot record itself as verified.
 */
export interface GrantContext {
  provider?: DonationProviderName;
  method?: DonationMethod;
}

export interface DonationReceipt {
  tierId: string;
  provider: DonationProviderName;
  method: DonationMethod;
  /** epoch milliseconds */
  at: number;
}

const MAX_RECEIPTS = 20;

function isValidDonationReceipt(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  // Partial<DonationReceipt> rather than Record<string, unknown>: with
  // noPropertyAccessFromIndexSignature the dotted reads below would be errors.
  const r = value as Partial<DonationReceipt>;
  if (!isValidTierId(r.tierId)) return false;
  if (typeof r.provider !== "string" || !DONATION_PROVIDERS.includes(r.provider)) {
    return false;
  }
  if (typeof r.method !== "string" || !DONATION_METHODS.includes(r.method)) {
    return false;
  }
  // Must be a plausible epoch: after 2020-01-01, and not in the future.
  const at = r.at;
  return (
    typeof at === "number" &&
    Number.isFinite(at) &&
    at > 1_577_836_800_000 &&
    at <= Date.now() + 60_000
  );
}

/** Read the stored receipts, newest first. Malformed entries are dropped, never thrown. */
export function getDonationReceipts(): DonationReceipt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DONATION_RECEIPTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidDonationReceipt)
      .slice(0, MAX_RECEIPTS)
      .sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

/** Append one receipt. Returns false if it could not be written. Never throws. */
export function recordDonationReceipt(
  tierId: string,
  provider: DonationProviderName,
  method: DonationMethod,
): boolean {
  if (typeof window === "undefined") return false;
  if (!isValidTierId(tierId)) return false;
  try {
    const receipts = getDonationReceipts();
    receipts.unshift({ tierId, provider, method, at: Date.now() });
    localStorage.setItem(
      STORAGE_KEYS.DONATION_RECEIPTS,
      JSON.stringify(receipts.slice(0, MAX_RECEIPTS)),
    );
    return true;
  } catch {
    return false;
  }
}

export const saveThankYouBackgroundForever = (tierId: string): boolean => {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(`${STORAGE_KEYS.THANKYOU_BG_PREFIX}${tierId}`, "true");
    return true;
  } catch {
    return false;
  }
};

export interface ProcessPaymentReturnResult {
  success: boolean;
  tierId?: string;
  error?: "tier_mismatch" | "cancelled" | "invalid_tier" | "no_payment";
}

/**
 * Reads tier from URL, verifies against pending tier, and directly unlocks
 */
export const processPaymentReturnParams = (
  searchParams: URLSearchParams | string,
): ProcessPaymentReturnResult => {
  try {
    const params =
      typeof searchParams === "string" ? new URLSearchParams(searchParams) : searchParams;

    const status = (
      params.get("status") ||
      params.get("payment_status") ||
      params.get("result") ||
      ""
    ).toLowerCase();

    if (params.get("cancelled") === "true" || status === "cancelled") {
      clearPendingDonationTier();
      return { success: false, error: "cancelled" };
    }

    const isPaid = params.get("paid") === "true" || status === "completed" || status === "success";

    if (!isPaid) {
      return { success: false, error: "no_payment" };
    }

    const rawTier =
      params.get("tier") ||
      params.get("item_number") ||
      params.get("custom") ||
      params.get("extra") ||
      "";

    const tierId = resolveTierId(rawTier);
    if (!tierId) {
      return { success: false, error: "invalid_tier" };
    }

    const pendingTier = getPendingDonationTier();
    if (!pendingTier) {
      // Requirement 1(a): a pending donation tier MUST exist from checkout time
      return { success: false, error: "no_payment" };
    }
    if (pendingTier !== tierId) {
      return { success: false, error: "tier_mismatch" };
    }

    // 2026-12-29: the dwell gate that used to be absent (the "free root
    // beer" hole — an opened checkout plus a hand-typed `?paid=true`
    // granted the tier with no payment at all). A genuine payment
    // round-trip takes minutes, so the matching checkout must have been
    // opened at least CHECKOUT_DWELL_MIN_MS ago (and must be less than
    // CHECKOUT_MAX_AGE_MS old, and must have been opened through a real
    // pay-button click, not just the modal's tier sync).
    if (!checkoutDwellOk()) {
      clearPendingDonationTier();
      return { success: false, error: "no_payment" };
    }

    // E1: which provider's redirect is this? PayPal is the only one that
    // appends its own params (payment_status / item_number / custom / tx).
    // Buy Me a Coffee appends nothing, so a bare ?paid=true / ?tier= is
    // recorded as "unknown" rather than being credited to a provider.
    const provider: DonationProviderName =
      params.has("payment_status") ||
      params.has("item_number") ||
      params.has("custom") ||
      params.has("tx")
        ? "paypal"
        : "unknown";

    const unlocked = unlockTierDirectly(tierId, {
      provider,
      method: "url_return",
    });
    clearPendingDonationTier();

    if (unlocked) {
      return { success: true, tierId };
    }

    return { success: false };
  } catch (err) {
    logError("monetization:processPaymentReturnParams", err);
    return { success: false };
  }
};

/**
 * Initiates Google Pay payment request dynamically passing the tier's amount and tierId
 * Uses VITE_GOOGLE_PAY_* environment variables for merchant configuration
 * Falls back to Buy Me a Coffee if Google Pay is not configured or fails
 */
export async function purchaseViaGooglePay(
  tierId: string,
  onSuccess: () => void,
  onError: (err: Error) => void,
): Promise<void> {
  const cfg = TIER_PAYMENT_CONFIG[tierId];
  if (!cfg) {
    onError(new Error("Invalid tier selected"));
    return;
  }

  try {
    // Marks the checkout as genuinely opened: this is the ONLY thing that makes
    // the modal's confirm prompt appear, and it is what a reload can restore.
    setPendingDonationTier(tierId, true);

    // Check if we have real Google Pay credentials (not placeholder values)
    const merchantId = import.meta.env?.["VITE_GOOGLE_PAY_MERCHANT_ID"];
    const gateway = import.meta.env?.["VITE_GOOGLE_PAY_GATEWAY"];
    const gatewayMerchantId = import.meta.env?.["VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID"];

    if (
      !isGooglePayConfigured(merchantId, gateway, gatewayMerchantId) ||
      typeof window === "undefined" ||
      !("PaymentRequest" in window)
    ) {
      // 2026-12-18: the GPay button used to SILENTLY open Buy Me a Coffee when
      // the VITE_GOOGLE_PAY_* env vars were still placeholders — a button
      // labelled "Google Pay" that opened a different provider. It now reports
      // the problem instead; the modal shows a translated message pointing at
      // the explicit Buy Me a Coffee / PayPal buttons below.
      clearPendingDonationTier();
      onError(new Error("gpay_not_configured"));
      return;
    }

    try {
      // Real Google Pay payment flow using the browser's PaymentRequest API.
      // The method name is the one the Google Pay Web spec defines:
      // https://google.com/pay  (the previous string had a typo and could never
      // match a payment method).
      const paymentRequest = new PaymentRequest(
        [
          {
            supportedMethods: "https://google.com/pay",
            data: {
              apiVersion: 2,
              apiVersionMinor: 0,
              merchantId: merchantId,
              allowedPaymentMethods: [
                {
                  type: "CARD",
                  parameters: {
                    allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"],
                    allowedCardNetworks: ["AMEX", "DISCOVER", "MASTERCARD", "VISA"],
                  },
                  tokenizationSpecification: {
                    type: "PAYMENT_GATEWAY",
                    parameters: {
                      gateway: gateway,
                      gatewayMerchantId: gatewayMerchantId,
                    },
                  },
                },
              ],
              merchantInfo: { merchantId: merchantId },
              transactionInfo: {
                totalPrice: cfg.amount.toFixed(2),
                totalPriceStatus: "FINAL",
                currencyCode: "USD",
              },
            },
          },
        ],
        {
          total: {
            label: `My Weather Pal - ${cfg.name}`,
            amount: { value: cfg.amount.toFixed(2), currency: "USD" },
          },
        },
      );

      const response = await paymentRequest.show();
      await response.complete("success");
      // Success path handled by caller's onSuccess via unlockTierDirectly from
      // PaymentModal after the explicit confirmation tick.
      onSuccess();
    } catch (err) {
      // User cancelled the sheet or the browser refused the request.
      clearPendingDonationTier();
      onError(toError(err, "gpay_cancelled"));
    }
  } catch (err) {
    clearPendingDonationTier();
    onError(err instanceof Error ? err : new Error(String(err)));
  }
}

export function triggerAdSlotBonus(): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  localStorage.setItem(STORAGE_KEYS.GALLERY_AD_BONUS_TIME, String(now));
  window.dispatchEvent(new CustomEvent("weather:ad-slot-bonus", { detail: { timestamp: now } }));
}

export function hasActiveAdSlotBonus(): boolean {
  if (typeof window === "undefined") return false;
  const raw = localStorage.getItem(STORAGE_KEYS.GALLERY_AD_BONUS_TIME);
  if (!raw) return false;
  const ts = Number(raw);
  if (isNaN(ts)) return false;
  return Date.now() - ts < 24 * 60 * 60 * 1000;
}

/**
 * Shape of the native-app bridges injected into `window` by Median / GoNative.
 * Typed here so the code does not need `window as any`.
 */
interface MedianPurchaseResult {
  success?: boolean;
  error?: string;
}
interface MedianAdResult {
  rewarded?: boolean;
}
interface MedianBridge {
  iap?: {
    purchase: (opts: { productId: string; callback: (res: MedianPurchaseResult) => void }) => void;
  };
  admob?: {
    showRewardVideo: (opts: { callback: (res: MedianAdResult) => void }) => void;
  };
}
interface BridgedWindow extends Window {
  median?: MedianBridge;
  gonative?: MedianBridge;
}

/** Return the injected native bridge, or undefined when running in a plain browser. */
function getMedianBridge(): MedianBridge | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as BridgedWindow;
  return w.median ?? w.gonative;
}

/** Normalise anything thrown into an Error. */
function toError(err: unknown, fallback: string): Error {
  return err instanceof Error ? err : new Error(fallback);
}

export const isMedianAndroidApp = (): boolean => getMedianBridge() !== undefined;

export const purchaseTierViaGooglePlay = (
  productId: string,
  onSuccess: () => void,
  onError: (err: Error) => void,
) => {
  const median = getMedianBridge();
  if (!median?.iap) {
    onError(new Error("In-app purchases are only available in the Android app"));
    return;
  }
  try {
    median.iap.purchase({
      productId,
      callback: (res: MedianPurchaseResult) => {
        if (res?.success) onSuccess();
        else onError(new Error(res?.error || "Purchase failed"));
      },
    });
  } catch (err) {
    onError(toError(err, "Failed to trigger in-app purchase"));
  }
};

export const showRewardedAdViaMedian = (onRewarded: () => void, onError: (err: Error) => void) => {
  const median = getMedianBridge();
  if (!median?.admob) {
    onError(new Error("Rewarded ads are only available in the mobile app"));
    return;
  }
  try {
    median.admob.showRewardVideo({
      callback: (res: MedianAdResult) => {
        if (res?.rewarded) onRewarded();
        else onError(new Error("Ad not completed"));
      },
    });
  } catch (err) {
    onError(toError(err, "Failed to display rewarded ad"));
  }
};
