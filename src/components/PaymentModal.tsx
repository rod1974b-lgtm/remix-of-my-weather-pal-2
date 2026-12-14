// src/components/PaymentModal.tsx
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import {
  ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE,
  TIER_PAYMENT_CONFIG,
  TIER_ORDER,
  getDonationUrl,
  isMedianAndroidApp,
  purchaseViaGooglePay,
  unlockTierDirectly,
  setPendingDonationTier,
  getPendingDonationTier,
  getPendingDonationOpenedAt,
  clearPendingDonationTier,
  getDonationReceipts,
  type RootBeerTier,
  type DonationProvider,
  type DonationProviderName,
  type DonationReceipt,
} from "@/lib/monetization";
import { redeemPromoCode } from "@/lib/promoCodes";

interface PaymentModalProps {
  tierId: string;
  onClose: () => void;
  onSuccess?: (tierId: string) => void;
}

/** How long after a checkout was opened the modal may still offer the confirm step. */
const CHECKOUT_RESTORE_WINDOW_MS = 2 * 60 * 60 * 1000;

export function PaymentModal({ tierId: initialTierId, onClose, onSuccess }: PaymentModalProps) {
  const { t, i18n } = useTranslation();
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const tierSelectorRef = useRef<HTMLButtonElement>(null);

  // Active selected tier in modal (initialized from prop, defaults to party_pack_root_beer_tier)
  const [selectedTierId, setSelectedTierId] = useState<string>(
    initialTierId && TIER_PAYMENT_CONFIG[initialTierId]
      ? initialTierId
      : "party_pack_root_beer_tier",
  );

  const [hasOpenedCheckout, setHasOpenedCheckout] = useState(false);
  // E1: the user has to state, explicitly, that the payment went through.
  // Unlocking is refused while this is false (see handleManualConfirmDonation).
  const [checkoutAcknowledged, setCheckoutAcknowledged] = useState(false);
  // Which provider the user actually clicked, for the receipt. Kept separate
  // from `selectedProvider` (a display label for the notice text).
  const [grantProvider, setGrantProvider] = useState<DonationProviderName>("unknown");
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [gpayLoading, setGpayLoading] = useState(false);
  const [receiptNote, setReceiptNote] = useState<DonationReceipt | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Promo Code Redemption State
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoSuccess, setPromoSuccess] = useState<string | null>(null);

  const tier: RootBeerTier | undefined = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find(
    (t) => t.id === selectedTierId,
  );
  const config = TIER_PAYMENT_CONFIG[selectedTierId];

  const isAndroidMedian = typeof window !== "undefined" && isMedianAndroidApp();

  // Keep pending donation tier synced to selected tier
  useEffect(() => {
    setPendingDonationTier(selectedTierId);
  }, [selectedTierId]);

  // E1 (2026-12-13) — this used to be a `window` focus listener: it fired on
  // every alt-tab back, paid or not, and its only effect was to reveal the
  // "I Contributed — Unlock My Perks Now!" button. In other words, clicking
  // away from the tab was enough to be offered a free unlock.
  //
  // It is now evaluated ONCE, on mount, and only honours a checkout this code
  // genuinely opened (setPendingDonationTier(tierId, true), written at click
  // time) that is still inside a 2-hour window. The legitimate case still
  // works: Buy Me a Coffee reloads this page, so a fresh mount is exactly what
  // the supporter comes back to — and the tier they were mid-checkout for is
  // restored along with it.
  // Read the marker DURING the first render, before any effect below can
  // overwrite it: `setPendingDonationTier(selectedTierId)` (the sync effect)
  // runs first and would otherwise replace the tier the reload left behind with
  // this modal's own default, making the restore fire on any stale marker.
  const [restoredCheckout] = useState(() => {
    const tier = getPendingDonationTier();
    const openedAt = getPendingDonationOpenedAt();
    if (!tier || openedAt === null) return null;
    if (Date.now() - openedAt > CHECKOUT_RESTORE_WINDOW_MS) return null;
    return { tier, openedAt };
  });

  useEffect(() => {
    if (!restoredCheckout) return;
    if (restoredCheckout.tier !== selectedTierId) setSelectedTierId(restoredCheckout.tier);
    setHasOpenedCheckout(true);
    // Runs once per mount on purpose: a focus event must not re-arm this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoredCheckout]);

  // Surface the most recent locally recorded grant, so the supporter can see
  // that their confirmation was written down (and quote it to support).
  useEffect(() => {
    const [latest] = getDonationReceipts();
    if (latest) setReceiptNote(latest);
  }, [hasOpenedCheckout]);

  // Focus close button on open
  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const handleOpenWebPayment = useCallback(
    (provider: DonationProvider, label: string) => {
      if (!tier) return;
      try {
        // checkoutOpened = true is what makes a later mount recognise that a
        // real checkout happened, rather than a stray focus event.
        setPendingDonationTier(tier.id, true);
        const url = getDonationUrl(tier.id, provider);
        setSelectedProvider(label);
        setGrantProvider(
          provider === "buymeacoffee"
            ? "buymeacoffee"
            : provider === "paypal"
              ? "paypal"
              : "unknown",
        );
        setHasOpenedCheckout(true);
        setCheckoutAcknowledged(false);
        setErrorMessage(null);

        const popup = window.open(url, "_blank", "noopener,noreferrer");
        if (!popup || popup.closed || typeof popup.closed === "undefined") {
          window.location.href = url;
        }
      } catch {
        setErrorMessage(t("pay_error_link", "Could not open payment link. Please try again."));
      }
    },
    [tier, t],
  );

  const handleGooglePay = async () => {
    if (!tier) return;
    setGpayLoading(true);
    setGrantProvider("googlepay");
    setErrorMessage(null);

    await purchaseViaGooglePay(
      tier.id,
      () => {
        setGpayLoading(false);
        if (onSuccess) {
          onSuccess(tier.id);
        } else {
          onClose();
        }
      },
      (err) => {
        setGpayLoading(false);
        setErrorMessage(
          err?.message ||
            t(
              "pay_modal_error_google_play",
              "Payment could not be completed. You can also support via Buy Me a Coffee or PayPal below.",
            ),
        );
      },
    );
  };

  const handleManualConfirmDonation = () => {
    if (!tier) return;
    if (!checkoutAcknowledged) {
      // No unlock without the explicit statement. This is the whole point of
      // the checkbox: the button alone used to be enough.
      setErrorMessage(
        t(
          "pay_modal_ack_required",
          "Please tick the box confirming you completed the payment before unlocking.",
        ),
      );
      return;
    }
    unlockTierDirectly(tier.id, { provider: grantProvider, method: "self_reported" });
    clearPendingDonationTier();
    if (onSuccess) {
      onSuccess(tier.id);
    } else {
      onClose();
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    setRedeemLoading(true);
    setPromoError(null);
    setPromoSuccess(null);

    const expectedTier = tier?.name ?? ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE[0]?.name ?? "Small Root Beer";
    const result = await redeemPromoCode(code, expectedTier);
    setRedeemLoading(false);

    if (result.success) {
      setPromoSuccess(result.message);
      setPromoCodeInput("");
      // Do NOT auto-close: keep modal open so the supporter can see the
      // confirmation and the receipt note below updates with the new grant.
      // The unlock has already been written to the ledger (claimPromoCode
      // runs synchronously before resolving). User closes manually.
      if (onSuccess) {
        onSuccess(result.tierId ?? tier?.id ?? "small_root_beer_tier");
      }
    } else {
      setPromoError(result.message);
    }
  };

  if (!tier || !config) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <FocusTrap
        active={true}
        onDeactivate={onClose}
        initialFocusRef={closeButtonRef}
        activationMessage={t(
          "payment_modal_opened",
          "Payment modal opened. Select a tier and payment method.",
        )}
        closeOnOutsideClick
      >
        <div
          ref={modalRef}
          className="relative w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-amber-900/10 dark:border-amber-500/20 overflow-hidden max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white p-5 text-center relative">
            <button
              type="button"
              ref={closeButtonRef}
              onClick={onClose}
              aria-label={t("close", "Close")}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-amber-800"
            >
              <span aria-hidden="true">✕</span>
              <span className="sr-only">{t("close", "Close")}</span>
            </button>
            <div className="text-3xl mb-1" aria-hidden="true">
              🍺
            </div>
            <h2 id="payment-modal-title" className="text-xl font-bold tracking-tight">
              {tier.name}
            </h2>
            <p className="text-xs text-amber-100/90 mt-1">
              {config.displayPrice} • {tier.tagline}
            </p>
          </div>

          {/* Tier Selector: Small $1, Medium $3, Large $5, Party Pack $10 */}
          <div className="p-3 bg-amber-100/40 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-800/30">
            <div
              className="grid grid-cols-4 gap-1.5 text-center"
              role="radiogroup"
              aria-label={t("select_tier", "Select tier")}
            >
              {TIER_ORDER.map((id) => {
                const cfg = TIER_PAYMENT_CONFIG[id];
                const isSelected = selectedTierId === id;
                const shortLabel =
                  id === "small_root_beer_tier"
                    ? t("tier_small", "Small")
                    : id === "medium_root_beer_tier"
                      ? t("tier_medium", "Medium")
                      : id === "large_root_beer_tier"
                        ? t("tier_large", "Large")
                        : t("tier_party_pack", "Party");

                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={`${shortLabel} ${cfg?.displayPrice ?? ""}`}
                    onClick={() => {
                      setSelectedTierId(id);
                      setHasOpenedCheckout(false);
                      setCheckoutAcknowledged(false);
                      // Drop the "checkout was opened" marker too: it belongs to
                      // the tier that was selected, not to this one.
                      clearPendingDonationTier();
                      setErrorMessage(null);
                    }}
                    className={`py-1.5 px-1 rounded-xl text-xs font-semibold transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
                      isSelected
                        ? "bg-amber-600 text-white shadow-sm scale-102"
                        : "bg-white/80 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:bg-amber-200/70"
                    }`}
                  >
                    <div className="leading-tight">{shortLabel}</div>
                    <div className="text-[11px] opacity-90">{cfg?.displayPrice ?? ""}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-4 text-zinc-800 dark:text-zinc-200 text-sm">
            {/* Perks Summary */}
            <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-4 space-y-2">
              <h3 className="font-semibold text-amber-900 dark:text-amber-300 text-xs uppercase tracking-wider">
                {t("pay_modal_perks_title", "What You Unlock Forever")}
              </h3>
              <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300" role="list">
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>{tier.perks?.backgrounds || tier.bonus.label}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>
                    {tier.perks?.aiGenerations || `${config.slots} ${t("slots", "Slots")}`}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>{config.adFreeDesc}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>{tier.perks?.celebration || tier.badge}</span>
                </li>
              </ul>
            </div>

            {/* Payment Providers */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {isAndroidMedian
                  ? t("pay_modal_or_web", "Select Payment Option")
                  : t("pay_modal_support_via", "Choose Payment Option")}
              </h4>

              {/* Google Pay Button - updates dynamically */}
              <button
                type="button"
                onClick={handleGooglePay}
                disabled={gpayLoading}
                className="w-full py-3.5 px-4 rounded-xl font-semibold text-sm bg-black hover:bg-zinc-800 text-white shadow-md active:scale-[0.99] transition-all flex items-center justify-center gap-2 border border-zinc-700 disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
                aria-busy={gpayLoading}
              >
                <span className="font-bold tracking-tight text-base" aria-hidden="true">
                  GPay
                </span>
                <span className="text-xs opacity-90">({config.displayPrice})</span>
                {gpayLoading && <span className="sr-only">{t("loading", "Loading...")}</span>}
              </button>

              {/* Buy Me a Coffee - updates dynamically */}
              <button
                type="button"
                onClick={() => handleOpenWebPayment("buymeacoffee", "Buy Me a Coffee")}
                className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-amber-500 hover:bg-amber-600 text-amber-950 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
              >
                <span aria-hidden="true">☕</span>
                <span>
                  {t("pay_via_bmac", "Buy Me a Coffee")} ({config.displayPrice})
                </span>
              </button>

              {/* PayPal - updates dynamically */}
              <button
                type="button"
                onClick={() => handleOpenWebPayment("paypal", "PayPal")}
                className="w-full py-2.5 px-4 rounded-xl font-medium text-xs bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-all flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
              >
                <span aria-hidden="true">🅿</span>
                <span>
                  {t("pay_via_paypal", "PayPal")} ({config.displayPrice})
                </span>
              </button>
            </div>

            {errorMessage && (
              <div
                className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs"
                role="alert"
                aria-live="assertive"
              >
                {errorMessage}
              </div>
            )}

            {hasOpenedCheckout && (
              <div
                className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700/50 rounded-2xl space-y-2.5 animate-in fade-in duration-300"
                role="status"
                aria-live="polite"
              >
                <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium text-center">
                  {t(
                    "pay_modal_opened_notice",
                    "Opened {{provider}} in your browser. Completed your contribution?",
                    {
                      provider: selectedProvider || "checkout",
                    },
                  )}
                </p>

                {/*
                  E1: the unlock button used to sit here on its own, one click
                  from a full tier grant, and the panel appeared merely because
                  a checkout tab had been opened. The tick below is now the
                  actual statement — handleManualConfirmDonation refuses without
                  it — and the note underneath tells the supporter the
                  confirmation was written down locally with a timestamp.
                */}
                <label className="flex items-start gap-2 text-[11px] text-emerald-900 dark:text-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkoutAcknowledged}
                    onChange={(e) => setCheckoutAcknowledged(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-emerald-500 accent-emerald-600 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span>
                    {t(
                      "pay_modal_acknowledge",
                      "I confirm the payment went through on {{provider}}.",
                      { provider: selectedProvider || "checkout" },
                    )}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleManualConfirmDonation}
                  disabled={!checkoutAcknowledged}
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
                >
                  {t("pay_modal_confirm_unlock", "I Contributed — Unlock My Perks Now! 🎉")}
                </button>

                <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/70 leading-relaxed">
                  {receiptNote
                    ? t(
                        "pay_modal_receipt_saved",
                        "Recorded on this device: {{tier}} on {{date}}.",
                        {
                          tier:
                            ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find(
                              (x) => x.id === receiptNote.tierId,
                            )?.name ?? receiptNote.tierId,
                          date: new Date(receiptNote.at).toLocaleString(i18n.language),
                        },
                      )
                    : t(
                        "pay_modal_receipt_note",
                        "Your confirmation is stored on this device with a timestamp so support can check it against your payment history.",
                      )}
                </p>
              </div>
            )}

            {/* Promo Code Input */}
            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <form onSubmit={handleRedeemPromo} className="space-y-2">
                <label
                  htmlFor="promo_code_input"
                  className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                >
                  {t("promo_code_label", "Have a VIP / Supporter Code?")}
                </label>
                <div className="flex gap-2">
                  <input
                    id="promo_code_input"
                    type="text"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                    placeholder="PAL-XXXX-XXXX"
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500"
                    aria-describedby="promo-code-hint"
                  />
                  <button
                    type="submit"
                    disabled={redeemLoading || !promoCodeInput.trim()}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-300 transition-colors disabled:opacity-40 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
                    aria-busy={redeemLoading}
                  >
                    {redeemLoading ? (
                      <>
                        <span className="sr-only">{t("loading", "Loading...")}</span>
                        <span aria-hidden="true">...</span>
                      </>
                    ) : (
                      t("redeem", "Redeem")
                    )}
                  </button>
                </div>
                <span id="promo-code-hint" className="sr-only">
                  {t("promo_code_hint", "Enter your promo code in format PAL-XXXX-XXXX")}
                </span>
              </form>

              {promoError && (
                <p
                  className="text-[11px] text-rose-600 dark:text-rose-400 mt-1.5 font-medium"
                  role="alert"
                  aria-live="polite"
                >
                  {promoError}
                </p>
              )}
              {promoSuccess && (
                <p
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium"
                  role="status"
                  aria-live="polite"
                >
                  <span aria-hidden="true">✓ </span>
                  {promoSuccess}
                </p>
              )}
            </div>
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}

export default PaymentModal;
