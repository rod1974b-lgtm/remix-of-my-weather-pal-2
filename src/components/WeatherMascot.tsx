// src/components/WeatherMascot.tsx
import React, { useState, useEffect, lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import type { Weather } from "@/lib/weather";
import {
  MASCOTS,
  type Mascot,
  getActiveMascot,
  setActiveMascot,
  isMascotUnlocked,
  isMascotVisible,
  setMascotVisible,
  getMascotSpeech,
  playCozyChime,
} from "@/lib/mascots";
import ModalLoadingFallback from "./ModalLoadingFallback";
// 2026-12-26: lazy-load the payment modal out of the initial bundle.
const PaymentModalLazy = lazy(() => import("./PaymentModal"));

interface WeatherMascotProps {
  weather: Weather | null;
  className?: string;
  stationary?: boolean;
}

export const WeatherMascot: React.FC<WeatherMascotProps> = ({
  weather,
  className = "",
  stationary = true,
}) => {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language?.toLowerCase().split("-")[0] || "en";

  const [activeMascot, setCurrentMascot] = useState<Mascot>(() => getActiveMascot());
  const [visible, setVisible] = useState<boolean>(() => isMascotVisible());
  const [speechBubble, setSpeechBubble] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [paymentModalTier, setPaymentModalTier] = useState<string | null>(null);

  useEffect(() => {
    const handleMascotChange = () => {
      setCurrentMascot(getActiveMascot());
    };

    const handleVisibilityChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ visible: boolean }>;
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

  const handleSelectMascot = (m: Mascot) => {
    if (!isMascotUnlocked(m)) {
      const tierIdMap: Record<string, string> = {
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

  return (
    <div
      className={`inline-flex items-center ${
        // 2026-12-21: on phones the badge sits BOTTOM-right, where nothing else
        // is pinned. Top-right collided with the sticky header (z-30, ~56px) and
        // with the settings panel (AppMenu opens from the header corner and, at
        // w-80, spans the whole mascot x-range on a 360px screen; the 210px
        // bubble overlapped the panel's rows too). Desktop (sm:) keeps the
        // original top-right anchor, where no element competes for that corner.
        stationary ? "fixed bottom-4 right-4 sm:top-18 sm:right-6 sm:bottom-auto z-40" : "relative"
      } ${className}`}
    >
      {/* Interactive Mascot Avatar Badge */}
      <div className="relative group cursor-pointer" onClick={handleTapMascot}>
        <div
          className={`w-18 h-18 sm:w-15 sm:h-15 rounded-full bg-gradient-to-br ${
            activeMascot.avatarBg || "from-amber-600 to-amber-800"
          } p-1.5 sm:p-1 flex items-center justify-center shadow-2xl border-2 border-white/50 backdrop-blur-md transition-all duration-300 hover:scale-110 active:scale-95 select-none ring-2 ring-black/20`}
          title={`${activeMascot.name} (${activeMascot.species}) — ${t("tap_to_chat", "Tap to speak!")}`}
        >
          <span className="text-3xl sm:text-3xl filter drop-shadow-md select-none">
            {activeMascot.emoji}
          </span>
        </div>

        {/* Small Companion Picker Badge Button (🐾) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(true);
          }}
          className="absolute -bottom-0.5 -right-0.5 bg-amber-500 hover:bg-amber-600 text-white rounded-full w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center text-xs sm:text-[11px] font-bold shadow-md transition hover:scale-110 cursor-pointer border-2 border-white/80"
          title={t("change_mascot", "Choose Companion Mascot")}
        >
          🐾
        </button>
      </div>

      {/* Speech Bubble: above the avatar on phones (badge at bottom-right),
          below the avatar on desktop (badge at top-right). */}
      {speechBubble && (
        <div
          className="absolute sm:top-full sm:mt-2.5 bottom-full mb-2.5 right-0 z-50 min-w-[180px] max-w-[calc(100vw-4rem)] sm:max-w-[310px] rounded-2xl border border-border/80 bg-card/95 px-3 py-2 text-xs font-semibold text-foreground shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 cursor-pointer"
          onClick={() => setSpeechBubble(null)}
        >
          {/* Triangular Bubble Tail: DOWN on phones, UP on desktop. */}
          <div className="absolute sm:-top-1.5 bottom-full sm:bottom-auto mb-2.5 right-5 w-3 h-3 rotate-45 bg-card/95 border-l border-t border-border/80" />

          <div className="relative z-10 flex items-start justify-between gap-1.5">
            <p className="leading-snug">{speechBubble}</p>
            <button
              className="text-muted-foreground hover:text-foreground text-[10px] p-0.5 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setSpeechBubble(null);
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Mascot Companion Selector Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-md rounded-3xl border border-border bg-card p-4 sm:p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border/60 pb-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <span>🐾</span>
                  <span>{t("mascot_pals_title", "Weather Companion Pals")}</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t("mascot_pals_sub", "Your cheerful companions unlocked with Root Beer tiers")}
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground rounded-full w-8 h-8 flex items-center justify-center hover:bg-muted font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Mascots Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {MASCOTS.map((m) => {
                const unlocked = isMascotUnlocked(m);
                const active = activeMascot.id === m.id;

                return (
                  <div
                    key={m.id}
                    onClick={() => handleSelectMascot(m)}
                    className={`relative flex flex-col items-center justify-between p-3 rounded-2xl border transition text-center cursor-pointer ${
                      active
                        ? "border-amber-500 bg-amber-500/15 shadow-sm ring-2 ring-amber-400"
                        : unlocked
                          ? "border-border/70 bg-card hover:bg-muted/60"
                          : "border-border/40 bg-muted/20 opacity-70 hover:opacity-100"
                    }`}
                  >
                    {/* Mascot Avatar Circle */}
                    <div
                      className={`w-14 h-14 rounded-full bg-gradient-to-br ${m.avatarBg} flex items-center justify-center text-3xl shadow-md mb-2 border border-white/20 select-none`}
                    >
                      {m.emoji}
                    </div>

                    <div className="w-full">
                      <span className="font-bold text-xs text-foreground block truncate">
                        {m.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground block truncate mb-1">
                        {m.species}
                      </span>

                      {/* Status / Unlock Pill */}
                      {active ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500 text-white">
                          ✓ {t("active", "Active")}
                        </span>
                      ) : unlocked ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          {t("unlocked", "Unlocked")}
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-medium bg-muted text-muted-foreground border border-border/60">
                          🔒 {m.defaultTier.replace("_", " ")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Visibility Toggle Switch */}
            <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-medium">
                {t("show_mascot_on_hero", "Show companion on weather screen")}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !visible;
                  setVisible(next);
                  setMascotVisible(next);
                }}
                className={`px-3 py-1 rounded-full font-semibold transition cursor-pointer ${
                  visible
                    ? "bg-amber-500 text-white"
                    : "bg-muted text-muted-foreground border border-border"
                }`}
              >
                {visible ? t("enabled", "Enabled") : t("hidden", "Hidden")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Root Beer Donation Modal Trigger for Locked Mascots */}
      {paymentModalTier && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <PaymentModalLazy
            tierId={paymentModalTier}
            onClose={() => setPaymentModalTier(null)}
            onSuccess={() => {
              setPaymentModalTier(null);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default WeatherMascot;
