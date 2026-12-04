// src/lib/monetization.ts
import { logError } from "@/lib/errorHandling";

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
      customBackgrounds: 2,
      aiBackgrounds: 2,
      noAdsForever: false,
      label: "2 Wallpaper Slots (Ads remain active)",
    },
    tagline: "2 slots, ads still on",
    badge: "🍺",
    productId: "tier_small_root_beer",
    perks: {
      backgrounds: "2 Custom Wallpaper Slots",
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
      customBackgrounds: 4,
      aiBackgrounds: 4,
      noAdsForever: false,
      label: "4 Wallpaper Slots + 30 Days Ad-Free",
    },
    tagline: "4 slots, ads off for 30 days",
    badge: "🍺🍺",
    productId: "tier_medium_root_beer",
    perks: {
      backgrounds: "4 Custom Wallpaper Slots",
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
      customBackgrounds: 6,
      aiBackgrounds: 6,
      noAdsForever: false,
      label: "6 Wallpaper Slots + 365 Days Ad-Free",
    },
    tagline: "6 slots, ads off for 365 days",
    badge: "🍺🍺🍺",
    productId: "tier_large_root_beer",
    perks: {
      backgrounds: "6 Custom Wallpaper Slots",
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

export const TIER_PAYMENT_CONFIG: Record<string, TierPaymentConfigItem> = {
  small_root_beer_tier: {
    id: "small_root_beer_tier",
    name: "Small Root Beer",
    amount: 1.0,
    displayPrice: "$1.00",
    slots: 2,
    adFree: false,
    adFreeDays: 0,
    adFreeDesc: "Ads remain active",
    plan: "tier_small",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/e/small-root-beer",
  },
  medium_root_beer_tier: {
    id: "medium_root_beer_tier",
    name: "Medium Root Beer",
    amount: 3.0,
    displayPrice: "$3.00",
    slots: 4,
    adFree: true,
    adFreeDays: 30,
    adFreeDesc: "Ads off for 30 days",
    plan: "tier_medium",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/e/medium-root-beer",
  },
  large_root_beer_tier: {
    id: "large_root_beer_tier",
    name: "Large Root Beer",
    amount: 5.0,
    displayPrice: "$5.00",
    slots: 6,
    adFree: true,
    adFreeDays: 365,
    adFreeDesc: "Ads off for 365 days",
    plan: "tier_large",
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/e/large-root-beer",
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
    bmacExtraUrl: "https://buymeacoffee.com/rod1974b/e/party-pack-root-beer",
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
  GALLERY_AD_BONUS_TIME: "weather:gallery-ad-bonus-time",
} as const;

export function isValidTierId(id: unknown): boolean {
  if (typeof id !== "string") return false;
  return Boolean((TIER_PAYMENT_CONFIG as Record<string, unknown>)[id]);
}

export function getTierById(tierId: string): RootBeerTier | undefined {
  return ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((t) => t.id === tierId);
}

export function resolveTierId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (isValidTierId(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  for (const tier of ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE) {
    if (tier.id.toLowerCase() === lower || tier.productId.toLowerCase() === lower) {
      return tier.id;
    }
  }
  return null;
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
 */
function getAppOrigin(): string {
  if (typeof import.meta !== "undefined" && import.meta.env?.["VITE_APP_URL"]) {
    return String(import.meta.env["VITE_APP_URL"]);
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "https://myweatherpal.app";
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
  const appOrigin = getAppOrigin();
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

export const setPendingDonationTier = (tierId: string): boolean => {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEYS.PENDING_DONATION_TIER, tierId);
    return true;
  } catch {
    return false;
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
    localStorage.removeItem(STORAGE_KEYS.PENDING_DONATION_TIER);
  } catch {}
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

export const getPaidTier = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const directTier = localStorage.getItem(STORAGE_KEYS.PRO_TIER_ID);
    if (directTier && isValidTierId(directTier)) return directTier;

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
};

export const getPaidTierExpiry = (): number | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRO_UNTIL);
    if (!raw) return null;
    const num = Number(raw);
    return isNaN(num) ? null : num;
  } catch {
    return null;
  }
};

export const isAdFreeActive = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(STORAGE_KEYS.ADFREE) === "true") return true;
    if (localStorage.getItem(STORAGE_KEYS.PRO_ADFREE) === "true") return true;
    const expiry = getPaidTierExpiry();
    if (expiry !== null && expiry > Date.now()) return true;
    return false;
  } catch {
    return false;
  }
};

/**
 * Directly unlocks a tier by setting package config in localStorage
 * and dispatching `weather:pro-unlocked`
 */
export function unlockTierDirectly(tierId: string): boolean {
  if (typeof window === "undefined") return false;
  const cfg = TIER_PAYMENT_CONFIG[tierId];
  if (!cfg) return false;

  try {
    localStorage.setItem(STORAGE_KEYS.PRO_TIER, cfg.name);
    localStorage.setItem(STORAGE_KEYS.PRO_TIER_ID, cfg.id);
    localStorage.setItem(
      STORAGE_KEYS.PRO_SLOTS,
      cfg.slots === "Unlimited" ? "unlimited" : String(cfg.slots),
    );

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
      localStorage.removeItem(STORAGE_KEYS.PRO_UNTIL);
    }

    localStorage.setItem(`${STORAGE_KEYS.MONETIZATION_PREFIX}${cfg.id}`, "true");
    saveThankYouBackgroundForever(cfg.id);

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

    const isPaid =
      params.get("paid") === "true" ||
      status === "completed" ||
      status === "success" ||
      params.get("tx") !== null;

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
    if (pendingTier && pendingTier !== tierId) {
      return { success: false, error: "tier_mismatch" };
    }

    const unlocked = unlockTierDirectly(tierId);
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

  if (typeof window === "undefined" || !(window as any).PaymentRequest) {
    onError(
      new Error(
        "Google Pay is not supported in this browser. Please use PayPal or Buy Me a Coffee.",
      ),
    );
    return;
  }

  try {
    setPendingDonationTier(tierId);

    const isDev =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname.endsWith(".lovable.app") ||
        window.location.hostname.includes("preview"));

    const supportedInstruments: PaymentMethodData[] = [
      {
        supportedMethods: "https://google.com/pay",
        data: {
          environment: isDev ? "TEST" : "PRODUCTION",
          apiVersion: 2,
          apiVersionMinor: 0,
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
                  gateway: import.meta.env["VITE_GOOGLE_PAY_GATEWAY"] || "example",
                  gatewayMerchantId:
                    import.meta.env["VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID"] || "rod1974b",
                },
              },
            },
          ],
          merchantInfo: {
            merchantId: import.meta.env["VITE_GOOGLE_PAY_MERCHANT_ID"] || "12345678901234567890",
            merchantName: "My Weather Pal",
          },
        },
      },
    ];

    const paymentDetails: PaymentDetailsInit = {
      total: {
        label: `My Weather Pal - ${cfg.name}`,
        amount: {
          currency: "USD",
          value: cfg.amount.toFixed(2),
        },
      },
      displayItems: [
        {
          label: cfg.name,
          amount: {
            currency: "USD",
            value: cfg.amount.toFixed(2),
          },
        },
      ],
    };

    const request = new PaymentRequest(supportedInstruments, paymentDetails);
    const canMakePayment = await request.canMakePayment();

    if (!canMakePayment) {
      onError(new Error("Google Pay is not ready or configured on this device."));
      return;
    }

    const response = await request.show();
    await response.complete("success");

    unlockTierDirectly(tierId);
    clearPendingDonationTier();
    onSuccess();
  } catch (err: any) {
    clearPendingDonationTier();
    if (err?.name === "AbortError") {
      return;
    }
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

export const isMedianAndroidApp = (): boolean => {
  if (typeof window === "undefined") return false;
  return Boolean((window as any).median || (window as any).gonative);
};

export const purchaseTierViaGooglePlay = (
  productId: string,
  onSuccess: () => void,
  onError: (err: Error) => void,
) => {
  if (typeof window === "undefined") {
    onError(new Error("Not in browser environment"));
    return;
  }
  const median = (window as any).median || (window as any).gonative;
  if (!median?.iap) {
    onError(new Error("In-app purchases are only available in the Android app"));
    return;
  }
  try {
    median.iap.purchase({
      productId,
      callback: (res: any) => {
        if (res?.success) onSuccess();
        else onError(new Error(res?.error || "Purchase failed"));
      },
    });
  } catch (err: any) {
    onError(err instanceof Error ? err : new Error("Failed to trigger in-app purchase"));
  }
};

export const showRewardedAdViaMedian = (onRewarded: () => void, onError: (err: Error) => void) => {
  if (typeof window === "undefined") {
    onError(new Error("Not in browser environment"));
    return;
  }
  const median = (window as any).median || (window as any).gonative;
  if (!median?.admob) {
    onError(new Error("Rewarded ads are only available in the mobile app"));
    return;
  }
  try {
    median.admob.showRewardVideo({
      callback: (res: any) => {
        if (res?.rewarded) onRewarded();
        else onError(new Error("Ad not completed"));
      },
    });
  } catch (err: any) {
    onError(err instanceof Error ? err : new Error("Failed to display rewarded ad"));
  }
};
