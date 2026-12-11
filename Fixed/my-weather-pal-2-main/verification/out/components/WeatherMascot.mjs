import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherMascot.tsx
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  MASCOTS,
  getActiveMascot,
  setActiveMascot,
  isMascotUnlocked,
  isMascotVisible,
  setMascotVisible,
  getMascotSpeech,
  playCozyChime,
} from "../lib/mascots.mjs";
import { PaymentModal } from "./PaymentModal.mjs";
export const WeatherMascot = ({ weather, className = "", stationary = true }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language?.toLowerCase().split("-")[0] || "en";
  const [activeMascot, setCurrentMascot] = useState(() => getActiveMascot());
  const [visible, setVisible] = useState(() => isMascotVisible());
  const [speechBubble, setSpeechBubble] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [paymentModalTier, setPaymentModalTier] = useState(null);
  useEffect(() => {
    const handleMascotChange = () => {
      setCurrentMascot(getActiveMascot());
    };
    const handleVisibilityChange = (e) => {
      const customEvent = e;
      if (typeof customEvent.detail?.visible === "boolean") {
        setVisible(customEvent.detail.visible);
      }
    };
    window.addEventListener("weather:mascot-changed", handleMascotChange);
    window.addEventListener("weather:mascot-change", handleMascotChange);
    window.addEventListener("weather:mascot-visibility-changed", handleVisibilityChange);
    window.addEventListener("weather:mascot-visibility-change", handleVisibilityChange);
    return () => {
      window.removeEventListener("weather:mascot-changed", handleMascotChange);
      window.removeEventListener("weather:mascot-change", handleMascotChange);
      window.removeEventListener("weather:mascot-visibility-changed", handleVisibilityChange);
      window.removeEventListener("weather:mascot-visibility-change", handleVisibilityChange);
    };
  }, []);
  const handleTapMascot = () => {
    playCozyChime();
    const dialogue = getMascotSpeech(activeMascot, weather, lang);
    setSpeechBubble(dialogue);
    setTimeout(() => {
      setSpeechBubble((prev) => (prev === dialogue ? null : prev));
    }, 7000);
  };
  const handleSelectMascot = (m) => {
    if (!isMascotUnlocked(m)) {
      const tierIdMap = {
        small: "small_root_beer_tier",
        medium: "medium_root_beer_tier",
        large: "large_root_beer_tier",
        party_pack: "party_pack_root_beer_tier",
      };
      setPaymentModalTier(tierIdMap[m.defaultTier] || "small_root_beer_tier");
      return;
    }
    setActiveMascot(m.id);
    setCurrentMascot(m);
    playCozyChime();
    setSpeechBubble(`${m.emoji} ${m.name}: ${m.quote}`);
  };
  if (!visible) return null;
  return _jsxs("div", {
    className: `inline-flex items-center ${stationary ? "fixed top-16 right-3 sm:top-18 sm:right-6 z-40" : "relative"} ${className}`,
    children: [
      _jsxs("div", {
        className: "relative group cursor-pointer",
        onClick: handleTapMascot,
        children: [
          _jsx("div", {
            className: `w-13 h-13 sm:w-15 sm:h-15 rounded-full bg-gradient-to-br ${activeMascot.avatarBg || "from-amber-600 to-amber-800"} p-1 flex items-center justify-center shadow-2xl border-2 border-white/50 backdrop-blur-md transition-all duration-300 hover:scale-110 active:scale-95 select-none ring-2 ring-black/20`,
            title: `${activeMascot.name} (${activeMascot.species}) — ${t("tap_to_chat", "Tap to speak!")}`,
            children: _jsx("span", {
              className: "text-2xl sm:text-3xl filter drop-shadow-md select-none",
              children: activeMascot.emoji,
            }),
          }),
          _jsx("button", {
            type: "button",
            onClick: (e) => {
              e.stopPropagation();
              setModalOpen(true);
            },
            className:
              "absolute -bottom-1 -right-1 bg-amber-500 hover:bg-amber-600 text-white rounded-full w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center text-[10px] sm:text-[11px] font-bold shadow-md transition hover:scale-110 cursor-pointer border-2 border-white/80",
            "aria-label": t("change_mascot", "Choose Companion Mascot"),
            children: "\uD83D\uDC3E",
          }),
        ],
      }),
      speechBubble &&
        _jsxs("div", {
          className:
            "absolute top-full mt-2.5 right-0 z-50 min-w-[210px] max-w-[270px] sm:max-w-[310px] rounded-2xl border border-border/80 bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-foreground shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 cursor-pointer",
          onClick: () => setSpeechBubble(null),
          children: [
            _jsx("div", {
              className:
                "absolute -top-1.5 right-5 w-3 h-3 rotate-45 bg-card/95 border-l border-t border-border/80",
            }),
            _jsxs("div", {
              className: "relative z-10 flex items-start justify-between gap-1.5",
              children: [
                _jsx("p", { className: "leading-snug", children: speechBubble }),
                _jsx("button", {
                  className:
                    "text-muted-foreground hover:text-foreground text-[10px] p-0.5 cursor-pointer",
                  "aria-label": t("close", "Close"),
                  onClick: (e) => {
                    e.stopPropagation();
                    setSpeechBubble(null);
                  },
                  children: "\u2715",
                }),
              ],
            }),
          ],
        }),
      modalOpen &&
        _jsx("div", {
          className:
            "fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4",
          children: _jsxs("div", {
            className:
              "relative w-full max-w-lg rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-2xl max-h-[85vh] overflow-y-auto",
            children: [
              _jsxs("div", {
                className: "flex items-center justify-between border-b border-border/60 pb-3 mb-4",
                children: [
                  _jsxs("div", {
                    children: [
                      _jsxs("h3", {
                        className: "text-lg font-bold text-foreground flex items-center gap-2",
                        children: [
                          _jsx("span", { children: "\uD83D\uDC3E" }),
                          _jsx("span", {
                            children: t("mascot_pals_title", "Weather Companion Pals"),
                          }),
                        ],
                      }),
                      _jsx("p", {
                        className: "text-xs text-muted-foreground",
                        children: t(
                          "mascot_pals_sub",
                          "Your cheerful companions unlocked with Root Beer tiers",
                        ),
                      }),
                    ],
                  }),
                  _jsx("button", {
                    onClick: () => setModalOpen(false),
                    className:
                      "text-muted-foreground hover:text-foreground rounded-full w-8 h-8 flex items-center justify-center hover:bg-muted font-bold text-sm cursor-pointer",
                    children: "\u2715",
                  }),
                ],
              }),
              _jsx("div", {
                className: "grid grid-cols-2 sm:grid-cols-3 gap-3",
                children: MASCOTS.map((m) => {
                  const unlocked = isMascotUnlocked(m);
                  const active = activeMascot.id === m.id;
                  return _jsxs(
                    "div",
                    {
                      onClick: () => handleSelectMascot(m),
                      className: `relative flex flex-col items-center justify-between p-3 rounded-2xl border transition text-center cursor-pointer ${
                        active
                          ? "border-amber-500 bg-amber-500/15 shadow-sm ring-2 ring-amber-400"
                          : unlocked
                            ? "border-border/70 bg-card hover:bg-muted/60"
                            : "border-border/40 bg-muted/20 opacity-70 hover:opacity-100"
                      }`,
                      children: [
                        _jsx("div", {
                          className: `w-14 h-14 rounded-full bg-gradient-to-br ${m.avatarBg} flex items-center justify-center text-3xl shadow-md mb-2 border border-white/20 select-none`,
                          children: m.emoji,
                        }),
                        _jsxs("div", {
                          className: "w-full",
                          children: [
                            _jsx("span", {
                              className: "font-bold text-xs text-foreground block truncate",
                              children: m.name,
                            }),
                            _jsx("span", {
                              className: "text-[10px] text-muted-foreground block truncate mb-1",
                              children: m.species,
                            }),
                            active
                              ? _jsxs("span", {
                                  className:
                                    "inline-block px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500 text-white",
                                  children: ["\u2713 ", t("active", "Active")],
                                })
                              : unlocked
                                ? _jsx("span", {
                                    className:
                                      "inline-block px-2 py-0.5 rounded-full text-[9px] font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
                                    children: t("unlocked", "Unlocked"),
                                  })
                                : _jsxs("span", {
                                    className:
                                      "inline-block px-2 py-0.5 rounded-full text-[9px] font-medium bg-muted text-muted-foreground border border-border/60",
                                    children: ["\uD83D\uDD12 ", m.defaultTier.replace("_", " ")],
                                  }),
                          ],
                        }),
                      ],
                    },
                    m.id,
                  );
                }),
              }),
              _jsxs("div", {
                className:
                  "mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs",
                children: [
                  _jsx("span", {
                    className: "text-muted-foreground font-medium",
                    children: t("show_mascot_on_hero", "Show companion on weather screen"),
                  }),
                  _jsx("button", {
                    type: "button",
                    onClick: () => {
                      const next = !visible;
                      setVisible(next);
                      setMascotVisible(next);
                    },
                    className: `px-3 py-1 rounded-full font-semibold transition cursor-pointer ${
                      visible
                        ? "bg-amber-500 text-white"
                        : "bg-muted text-muted-foreground border border-border"
                    }`,
                    children: visible ? t("enabled", "Enabled") : t("hidden", "Hidden"),
                  }),
                ],
              }),
            ],
          }),
        }),
      paymentModalTier &&
        _jsx(PaymentModal, {
          tierId: paymentModalTier,
          onClose: () => setPaymentModalTier(null),
          onSuccess: () => {
            setPaymentModalTier(null);
          },
        }),
    ],
  });
};
export default WeatherMascot;
