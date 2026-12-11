import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/RedeemPromoModal.tsx
import { useState, useEffect } from "react";
import { verifyPromoCode, claimPromoCode } from "../lib/promoCodes.mjs";
export function RedeemPromoModal({ isOpen, onClose }) {
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  // Live validation on code input
  useEffect(() => {
    const formatted = code.trim().toUpperCase();
    if (formatted.length >= 20) {
      verifyPromoCode(formatted).then((res) => {
        if (res.valid) {
          setPreview(res);
          setErrorMsg(null);
        } else {
          setPreview(null);
        }
      });
    } else {
      setPreview(null);
    }
  }, [code]);
  if (!isOpen) return null;
  const handleRedeem = async () => {
    if (!code.trim()) return;
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await claimPromoCode(code);
    setIsLoading(false);
    if (res.success) {
      setSuccessMsg(res.message);
      setCode("");
      setPreview(null);
    } else {
      setErrorMsg(res.message);
    }
  };
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md animate-in fade-in",
    onClick: onClose,
    children: _jsxs("div", {
      className:
        "w-full max-w-md rounded-3xl bg-card border border-border p-6 shadow-2xl text-card-foreground space-y-4",
      onClick: (e) => e.stopPropagation(),
      children: [
        _jsxs("div", {
          className: "flex items-center justify-between",
          children: [
            _jsxs("h3", {
              className: "text-base font-bold text-foreground flex items-center gap-2",
              children: [
                _jsx("span", { children: "\uD83C\uDF81" }),
                _jsx("span", { children: "Redeem Promo Code" }),
              ],
            }),
            _jsx("button", {
              type: "button",
              onClick: onClose,
              className: "text-xs font-bold text-muted-foreground hover:text-foreground",
              children: "\u2715",
            }),
          ],
        }),
        _jsx("p", {
          className: "text-xs text-muted-foreground",
          children:
            "Enter your WPL voucher code to activate Lifetime Party Pack or Temporary Pro access.",
        }),
        _jsxs("div", {
          className: "space-y-2",
          children: [
            _jsx("input", {
              type: "text",
              value: code,
              onChange: (e) => setCode(e.target.value.toUpperCase()),
              placeholder: "WPL-PARTY-LI-YYMMDD-XXXXX-XXXXXXXX",
              className:
                "w-full text-xs font-mono uppercase rounded-xl border border-input/60 bg-background/90 p-3 focus:outline-hidden focus:ring-1 focus:ring-primary",
            }),
            preview &&
              _jsxs("div", {
                className:
                  "p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-600 dark:text-amber-400 space-y-1",
                children: [
                  _jsx("p", {
                    className: "font-bold",
                    children: preview.isLifetime
                      ? `🌟 Lifetime Party Pack — Redeem by ${preview.formattedDate}`
                      : `⏳ Giveaway (${preview.plan}) — Ends on ${preview.formattedDate}`,
                  }),
                  _jsxs("p", {
                    className: "text-[11px] opacity-90",
                    children: ["Campaign: ", preview.campaign, " \u2022 Ready to claim"],
                  }),
                ],
              }),
          ],
        }),
        errorMsg &&
          _jsx("div", {
            className:
              "p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold",
            children: errorMsg,
          }),
        successMsg &&
          _jsxs("div", {
            className:
              "p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold",
            children: ["\u2713 ", successMsg],
          }),
        _jsxs("div", {
          className: "flex gap-2 pt-2",
          children: [
            _jsx("button", {
              type: "button",
              onClick: onClose,
              className: "flex-1 py-2.5 rounded-xl bg-muted text-xs font-bold text-foreground",
              children: "Cancel",
            }),
            _jsx("button", {
              type: "button",
              onClick: handleRedeem,
              disabled: isLoading || !code.trim(),
              className:
                "flex-1 py-2.5 rounded-xl bg-primary text-xs font-bold text-primary-foreground disabled:opacity-50",
              children: isLoading ? "Verifying..." : "Redeem Code",
            }),
          ],
        }),
      ],
    }),
  });
}
