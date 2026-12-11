import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/PaymentModal.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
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
  clearPendingDonationTier,
} from "../lib/monetization.mjs";
import { redeemPromoCode } from "../lib/promoCodes.mjs";
export function PaymentModal({ tierId: initialTierId, onClose, onSuccess }) {
  const { t } = useTranslation();
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  // Active selected tier in modal (initialized from prop, defaults to party_pack_root_beer_tier)
  const [selectedTierId, setSelectedTierId] = useState(
    initialTierId && TIER_PAYMENT_CONFIG[initialTierId]
      ? initialTierId
      : "party_pack_root_beer_tier",
  );
  const [hasOpenedCheckout, setHasOpenedCheckout] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [gpayLoading, setGpayLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  // Promo Code Redemption State
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [promoError, setPromoError] = useState(null);
  const [promoSuccess, setPromoSuccess] = useState(null);
  const tier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((t) => t.id === selectedTierId);
  const config = TIER_PAYMENT_CONFIG[selectedTierId];
  const isAndroidMedian = typeof window !== "undefined" && isMedianAndroidApp();
  // Keep pending donation tier synced to selected tier
  useEffect(() => {
    setPendingDonationTier(selectedTierId);
  }, [selectedTierId]);
  // Window focus listener to detect user returning from payment tab
  useEffect(() => {
    const handleWindowFocus = () => {
      const pendingTier = getPendingDonationTier();
      if (pendingTier && pendingTier === selectedTierId) {
        setHasOpenedCheckout(true);
      }
    };
    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, [selectedTierId]);
  // Handle escape key and trap focus
  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      onClose();
    }
  };
  // Focus close button on open
  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);
  const handleOpenWebPayment = useCallback(
    (provider, label) => {
      if (!tier) return;
      try {
        setPendingDonationTier(tier.id);
        const url = getDonationUrl(tier.id, provider);
        setSelectedProvider(label);
        setHasOpenedCheckout(true);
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
    unlockTierDirectly(tier.id);
    clearPendingDonationTier();
    if (onSuccess) {
      onSuccess(tier.id);
    } else {
      onClose();
    }
  };
  const handleRedeemPromo = async (e) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    setRedeemLoading(true);
    setPromoError(null);
    setPromoSuccess(null);
    const expectedTier = tier?.name || "Party Pack Root Beer";
    const result = await redeemPromoCode(code, expectedTier);
    setRedeemLoading(false);
    if (result.success) {
      setPromoSuccess(result.message);
      setPromoCodeInput("");
      setTimeout(() => {
        if (onSuccess) {
          onSuccess(result.tierId ?? tier?.id ?? "party_pack_root_beer_tier");
        } else {
          onClose();
        }
      }, 1200);
    } else {
      setPromoError(result.message);
    }
  };
  if (!tier || !config) return null;
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200",
    onClick: onClose,
    children: _jsx(FocusTrap, {
      active: true,
      onDeactivate: onClose,
      initialFocusRef: closeButtonRef,
      children: _jsxs("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "payment-modal-title",
        className:
          "relative w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-amber-900/10 dark:border-amber-500/20 overflow-hidden max-h-[92vh] flex flex-col",
        onClick: (e) => e.stopPropagation(),
        children: [
          _jsxs("div", {
            className:
              "bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white p-5 text-center relative",
            children: [
              _jsx("button", {
                type: "button",
                ref: closeButtonRef,
                onClick: onClose,
                "aria-label": t("close", "Close"),
                className:
                  "absolute top-3 right-3 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer",
                children: "\u2715",
              }),
              _jsx("div", { className: "text-3xl mb-1", children: "\uD83C\uDF7A" }),
              _jsx("h2", {
                id: "payment-modal-title",
                className: "text-xl font-bold tracking-tight",
                children: tier.name,
              }),
              _jsxs("p", {
                className: "text-xs text-amber-100/90 mt-1",
                children: [config.displayPrice, " \u2022 ", tier.tagline],
              }),
            ],
          }),
          _jsx("div", {
            className:
              "p-3 bg-amber-100/40 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-800/30",
            children: _jsx("div", {
              className: "grid grid-cols-4 gap-1.5 text-center",
              children: TIER_ORDER.map((id) => {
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
                return _jsxs(
                  "button",
                  {
                    type: "button",
                    onClick: () => {
                      setSelectedTierId(id);
                      setHasOpenedCheckout(false);
                      setErrorMessage(null);
                    },
                    className: `py-1.5 px-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-amber-600 text-white shadow-sm scale-102"
                        : "bg-white/80 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:bg-amber-200/70"
                    }`,
                    children: [
                      _jsx("div", { className: "leading-tight", children: shortLabel }),
                      _jsx("div", {
                        className: "text-[11px] opacity-90",
                        children: cfg?.displayPrice ?? "",
                      }),
                    ],
                  },
                  id,
                );
              }),
            }),
          }),
          _jsxs("div", {
            className: "p-5 overflow-y-auto space-y-4 text-zinc-800 dark:text-zinc-200 text-sm",
            children: [
              _jsxs("div", {
                className:
                  "bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-4 space-y-2",
                children: [
                  _jsx("h3", {
                    className:
                      "font-semibold text-amber-900 dark:text-amber-300 text-xs uppercase tracking-wider",
                    children: t("pay_modal_perks_title", "What You Unlock Forever"),
                  }),
                  _jsxs("ul", {
                    className: "space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300",
                    children: [
                      _jsxs("li", {
                        className: "flex items-start gap-2",
                        children: [
                          _jsx("span", {
                            className: "text-amber-600 font-bold",
                            children: "\u2713",
                          }),
                          _jsx("span", { children: tier.perks?.backgrounds || tier.bonus.label }),
                        ],
                      }),
                      _jsxs("li", {
                        className: "flex items-start gap-2",
                        children: [
                          _jsx("span", {
                            className: "text-amber-600 font-bold",
                            children: "\u2713",
                          }),
                          _jsx("span", {
                            children:
                              tier.perks?.aiGenerations || `${config.slots} ${t("slots", "Slots")}`,
                          }),
                        ],
                      }),
                      _jsxs("li", {
                        className: "flex items-start gap-2",
                        children: [
                          _jsx("span", {
                            className: "text-amber-600 font-bold",
                            children: "\u2713",
                          }),
                          _jsx("span", { children: config.adFreeDesc }),
                        ],
                      }),
                      _jsxs("li", {
                        className: "flex items-start gap-2",
                        children: [
                          _jsx("span", {
                            className: "text-amber-600 font-bold",
                            children: "\u2713",
                          }),
                          _jsx("span", { children: tier.perks?.celebration || tier.badge }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                className: "space-y-2.5",
                children: [
                  _jsx("h4", {
                    className:
                      "text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400",
                    children: isAndroidMedian
                      ? t("pay_modal_or_web", "Select Payment Option")
                      : t("pay_modal_support_via", "Choose Payment Option"),
                  }),
                  _jsxs("button", {
                    type: "button",
                    onClick: handleGooglePay,
                    disabled: gpayLoading,
                    className:
                      "w-full py-3.5 px-4 rounded-xl font-semibold text-sm bg-black hover:bg-zinc-800 text-white shadow-md active:scale-[0.99] transition-all flex items-center justify-center gap-2 border border-zinc-700 disabled:opacity-50 cursor-pointer",
                    children: [
                      _jsx("span", {
                        className: "font-bold tracking-tight text-base",
                        children: "GPay",
                      }),
                      _jsxs("span", {
                        className: "text-xs opacity-90",
                        children: ["(", config.displayPrice, ")"],
                      }),
                    ],
                  }),
                  _jsxs("button", {
                    type: "button",
                    onClick: () => handleOpenWebPayment("buymeacoffee", "Buy Me a Coffee"),
                    className:
                      "w-full py-3 px-4 rounded-xl font-semibold text-sm bg-amber-500 hover:bg-amber-600 text-amber-950 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer",
                    children: [
                      _jsx("span", { children: "\u2615" }),
                      _jsxs("span", {
                        children: [
                          t("pay_via_bmac", "Buy Me a Coffee"),
                          " (",
                          config.displayPrice,
                          ")",
                        ],
                      }),
                    ],
                  }),
                  _jsxs("button", {
                    type: "button",
                    onClick: () => handleOpenWebPayment("paypal", "PayPal"),
                    className:
                      "w-full py-2.5 px-4 rounded-xl font-medium text-xs bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-all flex items-center justify-center gap-2 cursor-pointer",
                    children: [
                      _jsx("span", { children: "\uD83C\uDD7F" }),
                      _jsxs("span", {
                        children: [t("pay_via_paypal", "PayPal"), " (", config.displayPrice, ")"],
                      }),
                    ],
                  }),
                ],
              }),
              errorMessage &&
                _jsx("div", {
                  className:
                    "p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs",
                  children: errorMessage,
                }),
              hasOpenedCheckout &&
                _jsxs("div", {
                  className:
                    "p-3.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-2xl space-y-3 text-center animate-in fade-in duration-300",
                  children: [
                    _jsxs("div", {
                      className: "flex items-start justify-between",
                      children: [
                        _jsx("p", {
                          className: "text-xs text-zinc-800 dark:text-zinc-200 font-medium",
                          children: t(
                            "pay_modal_opened_notice",
                            "Did you complete your contribution in the other tab?",
                          ),
                        }),
                        _jsx("button", {
                          onClick: () => setHasOpenedCheckout(false),
                          className: "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
                          children: "\u2715",
                        }),
                      ],
                    }),
                    _jsx("button", {
                      type: "button",
                      onClick: handleManualConfirmDonation,
                      className:
                        "w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-[0.98] cursor-pointer",
                      children: t(
                        "pay_modal_confirm_unlock",
                        "Yes, I Contributed — Unlock My Perks! 🎉",
                      ),
                    }),
                    _jsx("p", {
                      className: "text-[10px] text-zinc-500",
                      children: t(
                        "pay_modal_manual_note",
                        "This manual unlock is for verified contributors.",
                      ),
                    }),
                  ],
                }),
              _jsxs("div", {
                className: "pt-2 border-t border-zinc-200 dark:border-zinc-800",
                children: [
                  _jsxs("form", {
                    onSubmit: handleRedeemPromo,
                    className: "space-y-2",
                    children: [
                      _jsx("label", {
                        htmlFor: "promo_code_input",
                        className: "block text-[11px] font-medium text-zinc-500 dark:text-zinc-400",
                        children: t("promo_code_label", "Have a VIP / Supporter Code?"),
                      }),
                      _jsxs("div", {
                        className: "flex gap-2",
                        children: [
                          _jsx("input", {
                            id: "promo_code_input",
                            type: "text",
                            value: promoCodeInput,
                            onChange: (e) => setPromoCodeInput(e.target.value.toUpperCase()),
                            placeholder: "PAL-XXXX-XXXX",
                            className:
                              "flex-1 px-3 py-2 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500",
                          }),
                          _jsx("button", {
                            type: "submit",
                            disabled: redeemLoading || !promoCodeInput.trim(),
                            className:
                              "px-3.5 py-2 text-xs font-semibold rounded-xl bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-300 transition-colors disabled:opacity-40 cursor-pointer",
                            children: redeemLoading ? "..." : t("redeem", "Redeem"),
                          }),
                        ],
                      }),
                    ],
                  }),
                  promoError &&
                    _jsx("p", {
                      className: "text-[11px] text-rose-600 dark:text-rose-400 mt-1.5 font-medium",
                      role: "alert",
                      "aria-live": "polite",
                      children: promoError,
                    }),
                  promoSuccess &&
                    _jsxs("p", {
                      className:
                        "text-[11px] text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium",
                      role: "status",
                      "aria-live": "polite",
                      children: ["\u2713 ", promoSuccess],
                    }),
                ],
              }),
            ],
          }),
        ],
      }),
    }),
  });
}
export default PaymentModal;
