import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/PaymentModal.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE, TIER_PAYMENT_CONFIG, TIER_ORDER, getDonationUrl, isMedianAndroidApp, purchaseViaGooglePay, unlockTierDirectly, setPendingDonationTier, getPendingDonationTier, getPendingDonationOpenedAt, clearPendingDonationTier, getDonationReceipts, tierKeySuffix, } from "../lib/monetization.mjs";
import { redeemPromoCode, verifyPromoCode } from "../lib/promoCodes.mjs";
/** How long after a checkout was opened the modal may still offer the confirm step. */
const CHECKOUT_RESTORE_WINDOW_MS = 2 * 60 * 60 * 1000;
export function PaymentModal({ tierId: initialTierId, onClose, onSuccess }) {
    const { t, i18n } = useTranslation();
    const modalRef = useRef(null);
    const closeButtonRef = useRef(null);
    const tierSelectorRef = useRef(null);
    // Active selected tier in modal (initialized from prop, defaults to party_pack_root_beer_tier)
    const [selectedTierId, setSelectedTierId] = useState(initialTierId && TIER_PAYMENT_CONFIG[initialTierId]
        ? initialTierId
        : "party_pack_root_beer_tier");
    const [hasOpenedCheckout, setHasOpenedCheckout] = useState(false);
    // E1: the user has to state, explicitly, that the payment went through.
    // Unlocking is refused while this is false (see handleManualConfirmDonation).
    const [checkoutAcknowledged, setCheckoutAcknowledged] = useState(false);
    // Which provider the user actually clicked, for the receipt. Kept separate
    // from `selectedProvider` (a display label for the notice text).
    const [grantProvider, setGrantProvider] = useState("unknown");
    const [selectedProvider, setSelectedProvider] = useState(null);
    const [gpayLoading, setGpayLoading] = useState(false);
    const [receiptNote, setReceiptNote] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);
    // Promo Code Redemption State
    const [promoCodeInput, setPromoCodeInput] = useState("");
    const [redeemLoading, setRedeemLoading] = useState(false);
    const [promoError, setPromoError] = useState(null);
    const [promoSuccess, setPromoSuccess] = useState(null);
    // E2 remainder (2026-12-15): live "what this code grants" preview, merged from
    // the orphaned RedeemPromoModal (which was imported nowhere and used no t()).
    const [promoPreview, setPromoPreview] = useState(null);
    const tier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((t) => t.id === selectedTierId);
    const config = TIER_PAYMENT_CONFIG[selectedTierId];
    const isAndroidMedian = typeof window !== "undefined" && isMedianAndroidApp();
    // Live validation of the promo code as it is typed. The preview only appears
    // for a code that is valid AND matches the tier currently selected — a valid
    // code for a different tier shows nothing here, and redeeming it fails below
    // with the tier-mismatch message.
    useEffect(() => {
        const formatted = promoCodeInput.trim().toUpperCase();
        const expectedTier = tier?.name;
        if (formatted.length < 20 || !expectedTier) {
            setPromoPreview(null);
            return;
        }
        let cancelled = false;
        verifyPromoCode(formatted).then((res) => {
            if (cancelled)
                return;
            setPromoPreview(res.valid && res.tier === expectedTier ? res : null);
        });
        return () => {
            cancelled = true;
        };
    }, [promoCodeInput, tier?.name]);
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
        if (!tier || openedAt === null)
            return null;
        if (Date.now() - openedAt > CHECKOUT_RESTORE_WINDOW_MS)
            return null;
        return { tier, openedAt };
    });
    useEffect(() => {
        if (!restoredCheckout)
            return;
        if (restoredCheckout.tier !== selectedTierId)
            setSelectedTierId(restoredCheckout.tier);
        setHasOpenedCheckout(true);
        // Runs once per mount on purpose: a focus event must not re-arm this.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [restoredCheckout]);
    // Surface the most recent locally recorded grant, so the supporter can see
    // that their confirmation was written down (and quote it to support).
    useEffect(() => {
        const [latest] = getDonationReceipts();
        if (latest)
            setReceiptNote(latest);
    }, [hasOpenedCheckout]);
    // Focus close button on open
    useEffect(() => {
        closeButtonRef.current?.focus({ preventScroll: true });
    }, []);
    const handleOpenWebPayment = useCallback((provider, label) => {
        if (!tier)
            return;
        try {
            // checkoutOpened = true is what makes a later mount recognise that a
            // real checkout happened, rather than a stray focus event.
            setPendingDonationTier(tier.id, true);
            const url = getDonationUrl(tier.id, provider);
            setSelectedProvider(label);
            setGrantProvider(provider === "buymeacoffee"
                ? "buymeacoffee"
                : provider === "paypal"
                    ? "paypal"
                    : "unknown");
            setHasOpenedCheckout(true);
            setCheckoutAcknowledged(false);
            setErrorMessage(null);
            const popup = window.open(url, "_blank", "noopener,noreferrer");
            if (!popup || popup.closed || typeof popup.closed === "undefined") {
                window.location.href = url;
            }
        }
        catch {
            setErrorMessage(t("pay_error_link", "Could not open payment link. Please try again."));
        }
    }, [tier, t]);
    const handleGooglePay = async () => {
        if (!tier)
            return;
        setGpayLoading(true);
        setGrantProvider("googlepay");
        setErrorMessage(null);
        await purchaseViaGooglePay(tier.id, () => {
            setGpayLoading(false);
            if (onSuccess) {
                onSuccess(tier.id);
            }
            else {
                onClose();
            }
        }, (err) => {
            setGpayLoading(false);
            // purchaseViaGooglePay reports two machine codes it cannot translate
            // itself ("gpay_not_configured" / "gpay_cancelled"). Both must show a
            // human sentence in the app language; a raw code must never reach the
            // screen, so anything unrecognized gets the generic GPay failure text.
            const msg = err?.message;
            setErrorMessage(msg === "gpay_not_configured"
                ? t("pay_gpay_not_configured", "Google Pay is not set up for this store yet. You can support via Buy Me a Coffee or PayPal below.")
                : t("pay_modal_error_google_play", "Payment could not be completed. You can also support via Buy Me a Coffee or PayPal below."));
        });
    };
    const handleManualConfirmDonation = () => {
        if (!tier)
            return;
        if (!checkoutAcknowledged) {
            // No unlock without the explicit statement. This is the whole point of
            // the checkbox: the button alone used to be enough.
            setErrorMessage(t("pay_modal_ack_required", "Please tick the box confirming you completed the payment before unlocking."));
            return;
        }
        unlockTierDirectly(tier.id, { provider: grantProvider, method: "self_reported" });
        clearPendingDonationTier();
        if (onSuccess) {
            onSuccess(tier.id);
        }
        else {
            onClose();
        }
    };
    const handleRedeemPromo = async (e) => {
        e.preventDefault();
        const code = promoCodeInput.trim().toUpperCase();
        if (!code)
            return;
        setRedeemLoading(true);
        setPromoError(null);
        setPromoSuccess(null);
        const expectedTier = tier?.name ?? ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE[0]?.name ?? "Small Root Beer";
        const result = await redeemPromoCode(code, expectedTier);
        setRedeemLoading(false);
        if (result.success) {
            // claimPromoCode's own message embeds the English tier name
            // ("Medium Root Beer unlocked. ..."). Now that tier names are localised,
            // rebuild it here so a Thai supporter does not get English dropped into the
            // middle of their confirmation. The lib message stays as the fallback.
            const grantedSuffix = tierKeySuffix(result.tierId);
            // grantedSuffix truthy only when result.tierId matches a real tier.
            // Use the translated tier name when we have a suffix; fall back to tierId.
            const tierLabel = grantedSuffix ? t(`tier_name_${grantedSuffix}`) : result.tierId;
            setPromoSuccess(grantedSuffix ? `${tierLabel} unlocked. This code is now deactivated.` : result.message);
            setPromoCodeInput("");
            setPromoPreview(null);
            // Do NOT auto-close: keep modal open so the supporter can see the
            // confirmation and the receipt note below updates with the new grant.
            // The unlock has already been written to the ledger (claimPromoCode
            // runs synchronously before resolving). User closes manually.
            if (onSuccess) {
                onSuccess(result.tierId ?? tier?.id ?? "small_root_beer_tier");
            }
        }
        else {
            setPromoError(result.message);
        }
    };
    if (!tier || !config)
        return null;
    // "small_root_beer_tier" -> "small"; the t() calls below build tier_name_small etc.
    // English data fields are the fallback, so an unknown suffix still renders.
    const tierSuffix = tierKeySuffix(tier.id) ?? "small";
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200", onClick: onClose, role: "dialog", "aria-modal": "true", "aria-labelledby": "payment-modal-title", children: _jsx(FocusTrap, { active: true, onDeactivate: onClose, initialFocusRef: closeButtonRef, activationMessage: t("payment_modal_opened", "Payment modal opened. Select a tier and payment method."), closeOnOutsideClick: true, children: _jsxs("div", { ref: modalRef, className: "relative w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-amber-900/10 dark:border-amber-500/20 overflow-hidden max-h-[92vh] flex flex-col", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-white p-5 text-center relative", children: [_jsxs("button", { type: "button", ref: closeButtonRef, onClick: onClose, "aria-label": t("close", "Close"), className: "absolute top-3 right-3 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-amber-800", children: [_jsx("span", { "aria-hidden": "true", children: "\u2715" }), _jsx("span", { className: "sr-only", children: t("close", "Close") })] }), _jsx("div", { className: "text-3xl mb-1", "aria-hidden": "true", children: "\uD83C\uDF7A" }), _jsx("h2", { id: "payment-modal-title", className: "text-xl font-bold tracking-tight", children: t(`tier_name_${tierSuffix}`, tier.name ?? "Supporter") }), _jsxs("p", { className: "text-xs text-amber-100/90 mt-1", children: [config.displayPrice, " \u2022", " ", t(`tier_tagline_${tierSuffix}`, tier.tagline ?? "Unlock perks")] })] }), _jsx("div", { className: "p-3 bg-amber-100/40 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-800/30", children: _jsx("div", { className: "grid grid-cols-4 gap-1.5 text-center", role: "radiogroup", "aria-label": t("select_tier", "Select tier"), children: TIER_ORDER.map((id) => {
                                const cfg = TIER_PAYMENT_CONFIG[id];
                                const isSelected = selectedTierId === id;
                                const shortLabel = id === "small_root_beer_tier"
                                    ? t("tier_small", "Small")
                                    : id === "medium_root_beer_tier"
                                        ? t("tier_medium", "Medium")
                                        : id === "large_root_beer_tier"
                                            ? t("tier_large", "Large")
                                            : t("tier_party_pack", "Party");
                                return (_jsxs("button", { type: "button", role: "radio", "aria-checked": isSelected, "aria-label": `${shortLabel} ${cfg?.displayPrice ?? ""}`, onClick: () => {
                                        setSelectedTierId(id);
                                        setHasOpenedCheckout(false);
                                        setCheckoutAcknowledged(false);
                                        // Drop the "checkout was opened" marker too: it belongs to
                                        // the tier that was selected, not to this one.
                                        clearPendingDonationTier();
                                        setErrorMessage(null);
                                    }, className: `py-1.5 px-1 rounded-xl text-xs font-semibold transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${isSelected
                                        ? "bg-amber-600 text-white shadow-sm scale-102"
                                        : "bg-white/80 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:bg-amber-200/70"}`, children: [_jsx("div", { className: "leading-tight", children: shortLabel }), _jsx("div", { className: "text-[11px] opacity-90", children: cfg?.displayPrice ?? "" })] }, id));
                            }) }) }), _jsxs("div", { className: "p-5 overflow-y-auto space-y-4 text-zinc-800 dark:text-zinc-200 text-sm", children: [_jsxs("div", { className: "bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-4 space-y-2", children: [_jsx("h3", { className: "font-semibold text-amber-900 dark:text-amber-300 text-xs uppercase tracking-wider", children: t("pay_modal_perks_title", "What You Unlock Forever") }), _jsxs("ul", { className: "space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300", role: "list", children: [_jsxs("li", { className: "flex items-start gap-2", children: [_jsx("span", { className: "text-amber-600 font-bold", "aria-hidden": "true", children: "\u2713" }), _jsx("span", { children: t(`tier_perk_backgrounds_${tierSuffix}`, tier.perks?.backgrounds || tier.bonus.label) })] }), _jsxs("li", { className: "flex items-start gap-2", children: [_jsx("span", { className: "text-amber-600 font-bold", "aria-hidden": "true", children: "\u2713" }), _jsx("span", { children: t(`tier_perk_ai_${tierSuffix}`, tier.perks?.aiGenerations || `${config.slots} ${t("slots", "Slots")}`) })] }), _jsxs("li", { className: "flex items-start gap-2", children: [_jsx("span", { className: "text-amber-600 font-bold", "aria-hidden": "true", children: "\u2713" }), _jsx("span", { children: t(`tier_adfree_${tierSuffix}`, config.adFreeDesc) })] }), _jsxs("li", { className: "flex items-start gap-2", children: [_jsx("span", { className: "text-amber-600 font-bold", "aria-hidden": "true", children: "\u2713" }), _jsx("span", { children: t(`tier_perk_celebration_${tierSuffix}`, tier.perks?.celebration || tier.badge) })] })] })] }), _jsxs("div", { className: "space-y-2.5", children: [_jsx("h4", { className: "text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400", children: isAndroidMedian
                                            ? t("pay_modal_or_web", "Select Payment Option")
                                            : t("pay_modal_support_via", "Choose Payment Option") }), _jsxs("button", { type: "button", onClick: handleGooglePay, disabled: gpayLoading, className: "w-full py-3.5 px-4 rounded-xl font-semibold text-sm bg-black hover:bg-zinc-800 text-white shadow-md active:scale-[0.99] transition-all flex items-center justify-center gap-2 border border-zinc-700 disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900", "aria-busy": gpayLoading, children: [_jsx("span", { className: "font-bold tracking-tight text-base", "aria-hidden": "true", children: "GPay" }), _jsxs("span", { className: "text-xs opacity-90", children: ["(", config.displayPrice, ")"] }), gpayLoading && _jsx("span", { className: "sr-only", children: t("loading", "Loading...") })] }), _jsxs("button", { type: "button", onClick: () => handleOpenWebPayment("buymeacoffee", "Buy Me a Coffee"), className: "w-full py-3 px-4 rounded-xl font-semibold text-sm bg-amber-500 hover:bg-amber-600 text-amber-950 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900", children: [_jsx("span", { "aria-hidden": "true", children: "\u2615" }), _jsxs("span", { children: [t("pay_via_bmac", "Buy Me a Coffee"), " (", config.displayPrice, ")"] })] }), _jsxs("button", { type: "button", onClick: () => handleOpenWebPayment("paypal", "PayPal"), className: "w-full py-2.5 px-4 rounded-xl font-medium text-xs bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-all flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900", children: [_jsx("span", { "aria-hidden": "true", children: "\uD83C\uDD7F" }), _jsxs("span", { children: [t("pay_via_paypal", "PayPal"), " (", config.displayPrice, ")"] })] })] }), errorMessage && (_jsx("div", { className: "p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs", role: "alert", "aria-live": "assertive", children: errorMessage })), hasOpenedCheckout && (_jsxs("div", { className: "p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700/50 rounded-2xl space-y-2.5 animate-in fade-in duration-300", role: "status", "aria-live": "polite", children: [_jsx("p", { className: "text-xs text-emerald-800 dark:text-emerald-300 font-medium text-center", children: t("pay_modal_opened_notice", "Opened {{provider}} in your browser. Completed your contribution?", {
                                            provider: selectedProvider || "checkout",
                                        }) }), _jsxs("label", { className: "flex items-start gap-2 text-[11px] text-emerald-900 dark:text-emerald-200 cursor-pointer", children: [_jsx("input", { type: "checkbox", checked: checkoutAcknowledged, onChange: (e) => setCheckoutAcknowledged(e.target.checked), className: "mt-0.5 w-4 h-4 rounded border-emerald-500 accent-emerald-600 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500" }), _jsx("span", { children: t("pay_modal_acknowledge", "I confirm the payment went through on {{provider}}.", { provider: selectedProvider || "checkout" }) })] }), _jsx("button", { type: "button", onClick: handleManualConfirmDonation, disabled: !checkoutAcknowledged, className: "w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900", children: t("pay_modal_confirm_unlock", "I Contributed — Unlock My Perks Now! 🎉") }), _jsx("p", { className: "text-[10px] text-emerald-700/80 dark:text-emerald-300/70 leading-relaxed", children: receiptNote
                                            ? t("pay_modal_receipt_saved", "Recorded on this device: {{tier}} on {{date}}.", {
                                                tier: (() => {
                                                    const noteTier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((x) => x.id === receiptNote.tierId);
                                                    const suffix = tierKeySuffix(receiptNote.tierId);
                                                    return suffix && noteTier
                                                        ? t(`tier_name_${suffix}`, noteTier.name)
                                                        : receiptNote.tierId;
                                                })(),
                                                date: new Date(receiptNote.at).toLocaleString(i18n.language),
                                            })
                                            : t("pay_modal_receipt_note", "Your confirmation is stored on this device with a timestamp so support can check it against your payment history.") })] })), _jsxs("div", { className: "pt-2 border-t border-zinc-200 dark:border-zinc-800", children: [_jsx("h4", { className: "text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400", children: t("redeem_title", "Redeem Promo Code") }), _jsx("p", { className: "text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5", children: t("redeem_desc", "Enter your WPL voucher code to activate Lifetime Party Pack or Temporary Pro access.") }), _jsxs("form", { onSubmit: handleRedeemPromo, "aria-label": t("redeem_code", "Redeem Code"), className: "space-y-2 mt-2", children: [_jsx("label", { htmlFor: "promo_code_input", className: "block text-[11px] font-medium text-zinc-500 dark:text-zinc-400", children: t("promo_code_label", "Have a VIP / Supporter Code?") }), _jsxs("div", { className: "flex gap-2", children: [_jsx("input", { id: "promo_code_input", type: "text", value: promoCodeInput, onChange: (e) => setPromoCodeInput(e.target.value.toUpperCase()), placeholder: "PAL-XXXX-XXXX", className: "flex-1 px-3 py-2 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500", "aria-describedby": "promo-code-hint" }), _jsx("button", { type: "submit", disabled: redeemLoading || !promoCodeInput.trim(), className: "px-3.5 py-2 text-xs font-semibold rounded-xl bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-300 transition-colors disabled:opacity-40 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900", "aria-busy": redeemLoading, children: redeemLoading ? t("redeem_verifying", "Verifying...") : t("redeem", "Redeem") })] }), _jsx("span", { id: "promo-code-hint", className: "sr-only", children: t("promo_code_hint", "Enter your promo code in format PAL-XXXX-XXXX") }), promoPreview && (_jsxs("div", { className: "p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 space-y-1", role: "status", children: [_jsx("p", { className: "font-bold", children: promoPreview.isLifetime
                                                            ? t("redeem_preview_lifetime", "🌟 Lifetime Party Pack — Redeem by {{date}}", { date: promoPreview.formattedDate })
                                                            : t("redeem_preview_giveaway", "⏳ Giveaway ({{plan}}) — Ends on {{date}}", { plan: promoPreview.plan, date: promoPreview.formattedDate }) }), _jsx("p", { className: "opacity-90", children: t("redeem_preview_campaign", "Campaign: {{campaign}} • Ready to claim", {
                                                            campaign: promoPreview.campaign,
                                                        }) })] }))] }), promoError && (_jsx("p", { className: "text-[11px] text-rose-600 dark:text-rose-400 mt-1.5 font-medium", role: "alert", "aria-live": "polite", children: promoError })), promoSuccess && (_jsxs("p", { className: "text-[11px] text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium", role: "status", "aria-live": "polite", children: [_jsx("span", { "aria-hidden": "true", children: "\u2713 " }), promoSuccess] }))] })] })] }) }) }));
}
export default PaymentModal;
