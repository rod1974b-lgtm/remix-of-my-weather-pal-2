// src/lib/promoCodes.ts
// Offline Hash-list verifier - NO SECRET, NO BACKEND, NO ENV NEEDED.
//
// Verification lives here (hash table + expiry + already-used guard). The GRANT does
// not: a successful claim hands off to `unlockTierDirectly` in monetization.ts, the
// one function that writes a tier package and its receipt. See claimPromoCode below.
import { unlockTierDirectly } from "@/lib/monetization";

export interface PromoValidationResult {
  valid: boolean;
  message?: string;
  isLifetime?: boolean;
  formattedDate?: string;
  plan?: string;
  campaign?: string;
  tier?: string;
  slots?: string | number;
  adFree?: string;
  redeemBy?: string;
}

export async function computeCodeHash(code: string): Promise<string> {
  const enc = new TextEncoder();
  const buf = await window.crypto.subtle.digest("SHA-256", enc.encode(code.trim().toUpperCase()));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function isCodeAlreadyClaimed(codeHash: string): boolean {
  try {
    return localStorage.getItem(`weather:claimed_code:${codeHash}`) === "true";
  } catch {
    return false;
  }
}

/**
 * Map a promo tier name to its tier id.
 *
 * P2 fix: this used to fall through to `party_pack_root_beer_tier` for ANY string
 * it did not recognise — unlimited slots plus a lifetime grant. A typo in a code
 * entry, or a tier name added to the hash table without adding a line here, handed
 * out the most expensive tier. An unknown tier now returns null and the caller
 * refuses the redemption.
 */
function tierIdForTier(tier?: string): string | null {
  if (!tier) return null;
  const normalised = tier.trim().toLowerCase();
  if (normalised === "small root beer") return "small_root_beer_tier";
  if (normalised === "medium root beer") return "medium_root_beer_tier";
  if (normalised === "large root beer") return "large_root_beer_tier";
  if (normalised === "party pack root beer") return "party_pack_root_beer_tier";
  return null;
}

/**
 * Normalise a code the same way in every place it is hashed.
 *
 * P2 fix: verifyPromoCode() hashed `code.trim().toUpperCase().replace(/\s+/g,"")`
 * but claimPromoCode() hashed `rawCode.trim().toUpperCase()` WITHOUT the whitespace
 * strip, so "WPL LARGE ABC" and "WPLLARGEABC" produced different claimed-code keys.
 * The first check said 'not yet used', the claim recorded a different key, and the
 * same code could be redeemed again. One function, used by both paths.
 */
export function normalizePromoCode(rawCode: string): string {
  return String(rawCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

/**
 * Last instant of a `YYYY-MM-DD` calendar date **in the user's own timezone**.
 *
 * P2 fix: the expiry check used `entry.redeemBy + "T23:59:59Z"`, i.e. midnight UTC.
 * For an Asia/Bangkok user (UTC+7) a "redeemBy: 2026-12-24" code stopped working at
 * 06:59 on 25 December — they had the whole of the 24th but none of the 25th, and a
 * New York user got none of their 24th evening. The date is a calendar deadline, so
 * it should mean the end of *their* day.
 *
 * The Y/M/D is taken from the STRING itself, not from `Date.parse(...)` viewed in
 * the local zone. Reading the instant back is wrong: `Date.parse("2026-12-24")` is
 * UTC midnight, which in New York renders as the evening of 23 December, so an
 * Intl round-trip would silently move a western user's deadline a whole day earlier.
 * Parsing the literal is unambiguous.
 */
const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export function endOfDayLocal(calendarDate: string): number {
  const m = CALENDAR_DATE_RE.exec(String(calendarDate ?? "").trim());
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const localEnd = new Date(year, month - 1, day, 23, 59, 59, 999);
      const ms = localEnd.getTime();
      if (!Number.isNaN(ms)) return ms;
    }
  }
  // Anything else (a full ISO timestamp, or an unexpected format): take the instant
  // and give it the rest of that UTC day, which is no worse than the old behaviour.
  const base = Date.parse(String(calendarDate ?? ""));
  return Number.isNaN(base) ? NaN : base + 24 * 60 * 60 * 1000 - 1;
}

/**
 * The voucher table. A code is valid if its normalised form hashes to a key here and
 * `redeemBy` has not passed.
 *
 * NOTE on `slots` (2026-12-14): this field is DESCRIPTIVE only - it is what the
 * print run for that batch said. It does not decide the entitlement. Slots come from
 * the tier ladder in monetization.ts (`slotsForTierId`), so a Small voucher whose
 * card says "2" now grants the same 3 slots as a Small purchase, and a Large voucher
 * grants 10 rather than 6. That is deliberate: the pay screen sells 3/6/10, and
 * giving a voucher holder less than a paying supporter for the same tier was a second
 * source of truth, not a cheaper package.
 */
export const VALID_CODE_HASHES: Record<
  string,
  {
    plan: string;
    campaign: string;
    tier: string;
    /** Descriptive. The grant uses TIER_SLOT_LADDER - see slotsForTierId(). */
    slots: string | number;
    adFree: string;
    redeemBy: string;
  }
> = {
  // ===== PARTY PACK - KEEP AS IS - ALREADY WORKING =====
  "219349f74b014c3c39a19e4e708f1f8b246d2bd422eec843b1463de496739976": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  "45606187aef68e7d0820fce1374b0969159557cd1802b8290536b32dea4f4e27": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  f651faa2de74277093cccfcd8fa2978a17cc50e2517e69ab1c0f0a0bbfb5a22b: {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  "287268b03c4ecbc30eb8f01e54a21a80c80cc32ad6e50b6697bc190136d408fa": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  ac3a96f7a9f2e841e8fabcad62c0383eae06674aba509aa98fcaed72a4322b60: {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  "44cb369a2c9bc71a9731015e89f4d3a974bc3a96ff958575feb303c3345d9455": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  b53d3c067be183d05f9d859bde11fa928f2088f86bce97c0f029e6f15d4f7267: {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  "3516345c58afb7be2a8960d601ce1444afd14a76e670bcdf9403e0ec60f86753": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  "1f5084ad19205406bc814358aae1025e25e2645b5d4d2ad07b53a472870fe18b": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },
  ada517a04dcfb9db178905648c8ff0973fd900094d52551c04873eee2f0eedc3: {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2026-12-24",
  },

  // ===== SMALL ROOT BEER - $1.00 / 2 slots / 0 days ad-free =====
  "57216b7c780277541405ede967dae8624643b81c41ba13e308faffd7de391baf": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "4024bb5c8bd389f68532bf6cb83b67a75c5943599aac254a4f50c55768e3b4fd": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "8ee571a044a97b48eedaa25ef9df2740e209a8ba81e38221b68dff3cba165024": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "85041e04b5a587dfbf90bbe65315a7bfe01f0cbc4334cae54cac4c6867f269c8": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  a4ba6804322ac2318f8ca07e50a2081014c0a970f26e8768253e47f4f9d03582: {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "4af5041537f45bb413be5d80372fc370cbab8443d432a799acc603f58258fcbd": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "54f87709fd8979033c3ec1601bf58619771cb2ca26047922dbf4660343d9335a": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "47bd6a13105b6c143da35e799be859a163e81a254945972ee5f8b9f697506cc8": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "5f26b2c6a9f3fdcb551413826b549082a43aa92578adbd28334128ac22cb740b": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },
  "6e017819139acdcafa615bc70dcdd813ef17c7a5547d9b2988a6b7953997f3cf": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2026-12-24",
  },

  // ===== MEDIUM ROOT BEER - $3.00 / 4 slots / 30 days ad-free =====
  "0ad37f79941a035a3942f7675254a5dfa0d6f95b1f2d3f93388c03a7193fc90d": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  c2c4bf759057773b49a00092249c2700f920f120916311264320cfce9bfc6f3e: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  fe6508fc12162f18c38ff5d62790cc42889bba98ebb2c11668a458bf60174eff: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  "214803b0a3a771f796cece45348dd77d845f1cf61172167a23f3e1c17bcbd4a3": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  dd1e35dbfbe822ec40615d30f3f6679e66da35b72861a644caff94c1b51e895c: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  c9df71d4af034333e8c9ddcb59a6f45b97d5d9655a55d45bfbab69854c8348b5: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  "5170714359e1dfe4aea294a0dee4aee65dfda5ec04e6464c8ba4119dce9c1e59": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  efc53ca7765f274924759d462eccbea57d8333c521cc58fec6af03c618972c2a: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  "1da0f64a9336081938e2a17420a11211ccacf3742d046ef1f1a75435c5e9eea3": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },
  f44e393571e037f099de40b4a9e6861b74099f84a9c672d766ba142b889d90fa: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2026-12-24",
  },

  // ===== LARGE ROOT BEER - $5.00 / 6 slots / 365 days ad-free =====
  "84468fa9cad6652c33737deeda265b1900d8f287ff92b14e8c7c212c20f6613a": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  "9b5b1dce49f7e7cceb90efed21c7c127ae2b9780af5804cec67803b8fdf7156d": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  c1e9ba6bb42414e7788f57b73c72c1d68b04062a8d548defd224e473c2d72bbd: {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  b2207c074ed777081aa4302fa401d980c270b9c35777ea8ee498346164f96977: {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  "5b3c90f7f86e82d1f71bd484d2e1aad5e2a12f377f3e87b5b1c5ca4c42ed00ff": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  bfa829906107868421243cab8cee702bcd5096f1357a3f6b50833c6e8706f78b: {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  "65d0636139b3970b47b5ef54ccd6567fee90389e43f6d8ac0459041641825065": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  "7ff912fc388a57f9ffa0ec89cab32cfb8352e4a9c33cdf775f827d713c78bc8d": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  "0aad0ba92dbe601829559570fba428acae0ecb0f5a5108e4c36cad47736cde6b": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  d5c6ffdc083bd8bfc7b6ad0d18deb9415e65cc143bdb1d3fde85c144f5632219: {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2026-12-24",
  },
  // ===== GENERATED 2026-12-31T12:06:49.957Z - SMALL x10, MEDIUM x10, LARGE x10, PARTY x10 - redeemBy 2027-12-31 =====
  "fa9fe73ba95d8a9864c6a2e656ae9ed25295c8b22e29a5e1412e26b243ae2696": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "c3d89d7d95b91785b3022a9d3479b2e37bbe13a20b496609806ce035d609b8fb": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "2ee0ea4fa2985ab1716d1a90af3ae2f4395e10a36f3a1028ab8c6b24b8ae2cd3": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "636f745c26de962471bd58534ef4fa7ad14bc9e3bf3d6306637f7395901d6963": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "0ec4c3fb74119a9347a8b77733713a745b51e8babebf18ab0953e53ed691b665": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "887404a5f6647f245abeb791796209220429fbe70636671d9019cb561b94c3fd": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "68ad951e6891f6dbf9fea835faa8db1f6cd15fd1fbd8c27f7a948a88cc3d1b8d": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "e6e5fa9348d4091263a912efea5436666a0d17ab9a45a69a8ec6f877953c946c": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "110c9e6bc6823e4f416d93773053092cd9f0017b0897d65c7efb9a24fd764307": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "11862c3546a34b1218fedb42e5c6094e3a8a061fe8e6dbdedb6d1cd8c5b388fd": {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "3",
    adFree: "0 days",
    redeemBy: "2027-12-31",
  },
  "be1c8fa197aa82eb2eac3d5440c01efdf1965c8476a8fd9dd0e1af5c67e7cce8": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "561435e9ddbd7e87aa94d6b53be6de3ecace2f27c1f17d893790b7359eb564ed": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "3abadfede310f1c9b45aeaa33e5391cdf0ae71b786e7371379ee0e9bbd3b4e82": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "f88e3af9f282d4a45c7e020547920ed4d300bd9bd2ce43e114775dcb578c1ff7": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "c8b61df72df764e54d29f3bedb6ea98549d39d5d8fcfdab6da715a4ba746a31d": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "02a6c1535852a68b8e033a754a7a6019237a5fe429fc41f5bdf47f27b4d5a8a7": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "b905a7b796d83afed7871f60029b28b52f2bb2eba8dfe7cef307b9fc844abe85": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "6f06b0d00a551fdb19d3fd28c3d33e7c66a18f74aa8d3eaf7bbff09b46a69c24": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "1e72c6185eb794fb832f4af179169e38f12785b8c9869061c3835082da1ca3fe": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "81b9a60f1adc58f1585b5feb3eb203dfc7cad67ad0c2edfa4d4df3c41785a7b2": {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "6",
    adFree: "30 days",
    redeemBy: "2027-12-31",
  },
  "25a92a794b0bd9250b37f04d4aec490e4d23baeb6c5729c3066debaa203621f1": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "d12582e4126d8277fd6722cb1d639df11ae59aa1a056fcfdc0d26f68ae3dd881": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "7d2cba6b02ffbafc27df79d916203df42463a7a8a874c60483a4df2ca9fe13c1": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "167accc875fb61bde95eba7dac20ab2783fd88bb92cde3249516a6b75fb95b4e": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "dee91692bc8c4cbb9d76ea17937edec05d93b74807afc837b3e92caf8ff23b5a": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "7e9412285dd272f3591e215044d9ef58700783fe4bb054106dc0dcf2ae208b47": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "f2e5cda8b52dbc488915b9e82e632e9f1b4668fa0dcd6b3267d9add728d4045f": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "e63f362bdd4e922e78a12d4c9cd2b386fcbe0a7572f65408ba70f5fc96e06dfe": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "1fcf60f513a09b587aa102568c9357a417a2ce1b4ccab8551a8cb28bbc451be9": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "b537b73d0e77b1c12f64f6364265df34c3a0756e854d78fec0088018b18d4efb": {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "10",
    adFree: "365 days",
    redeemBy: "2027-12-31",
  },
  "41fae7a4eeb1674baaacaf0d86dcb585415e13e4f393e5d089e89718f733798f": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "422736c655e23fd5fd30a23c14e1928f5cf12a110577c067122d5f1bbb04dd12": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "30657b3fa55f3c4b9673ab661f0fc10bf657c2f715cf7df5dce05627c47a21b2": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "b4f7d2338857c3a876aa7b2be2623f02baacb89de55fc60aad18148c51a10e76": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "d7e3518e387b663111a497d4c7b002567f555e4e0cef62a1ea420305ba1663bd": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "255d910d0a00cdbf24f077e752bc04ee72b60bd20ac39203cf8d00b1b1484bdb": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "cff8f7cf55322dcc082a4130d975d14cf744c580cefc6b2c8dce70e1c03ace9d": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "147bcd0e73c3f3bac560355d84ad966204221b1cef15fb59bb34af417f3eeb26": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "9edabff22b7d0dbcae165a71a6ae3748c06aaed616a31110ed69728579d3e0ee": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
  "67795fbf9628c75cbd9523671b3ac7dc8f356f8d48612e0e022c3965274290a9": {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2027-12-31",
  },
};

export async function verifyPromoCode(
  rawCode: string,
  expectedTier?: string,
): Promise<PromoValidationResult> {
  const code = normalizePromoCode(rawCode);
  const hash = await computeCodeHash(code);

  if (isCodeAlreadyClaimed(hash)) {
    return { valid: false, message: "This code has already been used." };
  }

  const entry = VALID_CODE_HASHES[hash];
  if (!entry) {
    return { valid: false, message: "Invalid promo code." };
  }

  if (Date.now() > endOfDayLocal(entry.redeemBy)) {
    return { valid: false, message: "Giveaway / Party Pack has ended" };
  }

  if (expectedTier && entry.tier !== expectedTier) {
    return {
      valid: false,
      message: `This code is for ${entry.tier}, not ${expectedTier}.`,
    };
  }

  return {
    valid: true,
    isLifetime: entry.plan === "PARTY" || entry.plan === "LI",
    formattedDate: entry.redeemBy,
    plan: entry.plan,
    campaign: entry.campaign,
    tier: entry.tier,
    slots: entry.slots,
    adFree: entry.adFree,
    redeemBy: entry.redeemBy,
  };
}

/**
 * Explicit return shape for claimPromoCode. `tierId` is only present on the
 * successful path, and spelling it out here means callers can read `res.tierId`
 * without an `as any` cast.
 */
export type ClaimPromoCodeResult =
  | { success: false; message: string; tierId?: undefined }
  | { success: true; message: string; tierId: string };

export async function claimPromoCode(
  rawCode: string,
  expectedTier?: string,
): Promise<ClaimPromoCodeResult> {
  const check = await verifyPromoCode(rawCode, expectedTier);
  if (!check.valid) return { success: false, message: check.message || "Invalid promo code." };

  // Must be the SAME normalisation verifyPromoCode() used, or the "already used"
  // guard below records a different key than the one the check looked up.
  const codeHash = await computeCodeHash(normalizePromoCode(rawCode));
  if (isCodeAlreadyClaimed(codeHash)) {
    return { success: false, message: "This code has already been used." };
  }

  // Hoisted into a local so the guard below NARROWS it. `PromoValidationResult.tier`
  // is optional, and TypeScript cannot infer "tier was valid" from the fact that
  // tierIdForTier() returned a tier id - so writing check.tier straight into
  // localStorage is a `string | undefined` error. The guard is also the honest one:
  // a code that validated without a tier name must not be claimed at all.
  const tierName = check.tier;
  const tierId = tierIdForTier(tierName);
  if (!tierId || !tierName) {
    // Unrecognised tier name in the hash table. Previously this fell through to the
    // Party Pack tier — unlimited slots and a lifetime ad-free grant.
    return {
      success: false,
      message: "This code's tier is not recognised. Contact the organiser.",
    };
  }

  // Verification passed and the tier resolves to a real package. The grant itself is
  // handed to monetization.unlockTierDirectly - the SAME path a provider's URL return
  // and the modal's "I Contributed" button take - so that:
  //   * tier, slots and the ad-free period come from TIER_PAYMENT_CONFIG / the slot
  //     ladder, not from fields in this code record,
  //   * `weather:donation_receipts` records the unlock with method "promo_code",
  //   * `weather:pro-unlocked` is dispatched by exactly one writer,
  //   * the thank-you background is saved, as it always was for a paid tier.
  //
  // 2026-12-14 promo round: this block used to write weather:pro_* by hand and never
  // called the grant path, so a promo unlock left NO receipt anywhere. Proven against
  // the compiled modules before the change: ledger after a redeem = [].
  const granted = unlockTierDirectly(tierId, {
    provider: "promo",
    method: "promo_code",
  });
  if (!granted) {
    // The package could not be written (storage blocked, or the tier id is not in
    // TIER_PAYMENT_CONFIG). The voucher is deliberately NOT marked used: a code that
    // delivered nothing must stay redeemable, and the supporter must not be told it
    // was spent. This also means a failed grant never mints a receipt.
    return {
      success: false,
      message: "Could not apply this code on this device. It has NOT been used - try again.",
    };
  }

  // The campaign label is promo bookkeeping and nothing else reads it, so it stays
  // here rather than being smuggled into the generic grant path.
  try {
    localStorage.setItem("weather:pro_plan", check.plan || "PARTY");
    localStorage.setItem(`weather:claimed_code:${codeHash}`, "true");
  } catch {
    /* storage blocked: the grant is already in place; the claim guard degrades to
       "this session", which is the same failure mode as every other key here */
  }

  return {
    success: true,
    message: `${tierName} unlocked. This code is now deactivated.`,
    tierId,
  };
}

export async function redeemPromoCode(inputCode: string, expectedTier?: string) {
  const res = await claimPromoCode(inputCode, expectedTier);
  return {
    success: res.success,
    message: res.message,
    tierId: res.tierId || tierIdForTier(expectedTier),
  };
}
