import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/CompanionModalBadge.tsx
import { useState, useEffect } from "react";
import { getActiveMascot, playCozyChime, getModalCompanionTip } from "../lib/mascots.mjs";
export const CompanionModalBadge = ({ modalType, className = "" }) => {
  const [mascot, setMascot] = useState(() => getActiveMascot());
  const [speechOpen, setSpeechOpen] = useState(false);
  useEffect(() => {
    const handleMascotChange = () => {
      setMascot(getActiveMascot());
    };
    window.addEventListener("weather:mascot-changed", handleMascotChange);
    window.addEventListener("weather:mascot-change", handleMascotChange);
    return () => {
      window.removeEventListener("weather:mascot-changed", handleMascotChange);
      window.removeEventListener("weather:mascot-change", handleMascotChange);
    };
  }, []);
  const handleTap = (e) => {
    e.stopPropagation();
    playCozyChime();
    setSpeechOpen((prev) => !prev);
  };
  const tip = getModalCompanionTip(mascot, modalType);
  return _jsxs("div", {
    className: `relative inline-flex items-center gap-2 ${className}`,
    children: [
      _jsxs("button", {
        type: "button",
        onClick: handleTap,
        className:
          "flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md transition-all active:scale-95 cursor-pointer shadow-xs",
        title: `${mascot.name} (${mascot.species}) — Tap for tip`,
        children: [
          _jsx("span", { className: "text-base select-none", children: mascot.emoji }),
          _jsx("span", {
            className: "text-[11px] font-medium text-white/90 hidden sm:inline-block",
            children: mascot.name,
          }),
        ],
      }),
      speechOpen &&
        _jsxs("div", {
          onClick: (e) => {
            e.stopPropagation();
            setSpeechOpen(false);
          },
          className:
            "absolute top-9 left-0 sm:left-auto sm:right-0 z-50 min-w-[200px] max-w-[260px] p-2.5 rounded-2xl bg-card/95 border border-border text-foreground shadow-xl backdrop-blur-md text-xs leading-relaxed animate-in fade-in zoom-in-95 cursor-pointer",
          children: [
            _jsxs("div", {
              className:
                "flex items-center justify-between font-bold text-[10px] text-amber-500 mb-1",
              children: [
                _jsxs("span", { children: ["\uD83D\uDC3E ", mascot.name] }),
                _jsx("span", { className: "text-muted-foreground text-[9px]", children: "\u2715" }),
              ],
            }),
            _jsx("p", { className: "font-normal text-muted-foreground", children: tip }),
          ],
        }),
    ],
  });
};
export default CompanionModalBadge;
