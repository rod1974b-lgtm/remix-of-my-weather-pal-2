// src/components/CompanionModalBadge.tsx
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { type Mascot, getActiveMascot, playCozyChime, getModalCompanionTip } from "@/lib/mascots";

interface CompanionModalBadgeProps {
  modalType: "forecast" | "guide" | "postcard" | "astronomy" | "planner" | "gallery" | "payment";
  className?: string;
}

export const CompanionModalBadge: React.FC<CompanionModalBadgeProps> = ({
  modalType,
  className = "",
}) => {
  const { t } = useTranslation();
  const [mascot, setMascot] = useState<Mascot>(() => getActiveMascot());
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

  const handleTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    playCozyChime();
    setSpeechOpen((prev) => !prev);
  };

  const { i18n } = useTranslation();
  const tip = getModalCompanionTip(mascot, modalType, i18n.language);

  return (
    <div className={`relative inline-flex items-center gap-2 ${className}`}>
      {/* Interactive Avatar Pill */}
      <button
        type="button"
        onClick={handleTap}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md transition-all active:scale-95 cursor-pointer shadow-xs"
        title={t("mascot_badge_tip", "{{name}} ({{species}}) — Tap for tip", {
          name: mascot.name,
          species: mascot.species,
        })}
      >
        <span className="text-base select-none">{mascot.emoji}</span>
        <span className="text-[11px] font-medium text-white/90 hidden sm:inline-block">
          {mascot.name}
        </span>
      </button>

      {/* Floating Modal Speech Tip */}
      {speechOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setSpeechOpen(false);
          }}
          className="absolute top-9 left-0 sm:left-auto sm:right-0 z-50 min-w-[160px] max-w-[calc(100vw-2rem)] sm:max-w-[260px] p-2 rounded-2xl bg-card/95 border border-border text-foreground shadow-xl backdrop-blur-md text-xs leading-relaxed animate-in fade-in zoom-in-95 cursor-pointer"
        >
          <div className="flex items-center justify-between font-bold text-[10px] text-amber-500 mb-1">
            <span>🐾 {mascot.name}</span>
            <span className="text-muted-foreground text-[9px]">✕</span>
          </div>
          <p className="font-normal text-muted-foreground">{tip}</p>
        </div>
      )}
    </div>
  );
};

export default CompanionModalBadge;
