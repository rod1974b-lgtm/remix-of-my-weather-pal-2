// src/components/QuickActions.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { cardVariants } from "@/lib/cardUtils";

interface QuickActionsProps {
  onOpenGallery: () => void;
  onOpenPostcard: () => void;
  onOpenCompare: () => void;
  onOpenGuide: (
    topic: "conditions" | "uv" | "aqi" | "wind" | "humidity" | "pressure" | "astronomy" | "icons",
  ) => void;
  onOpenSettings: () => void;
  buttonClasses: string;
}

export function QuickActions({
  onOpenGallery,
  onOpenPostcard,
  onOpenCompare,
  onOpenGuide,
  onOpenSettings,
}: QuickActionsProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2" role="group" aria-label={t("quick_actions_label", "Quick Actions")}>
      {/* Line 1: 3 Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onOpenGallery}
          className={cardVariants.quickAction("glass-dark")}
          aria-label={t("art_gallery", "Art Gallery")}
        >
          <span className="text-xl mb-0.5" aria-hidden="true">
            🎨
          </span>
          <span className="text-[11px] font-medium truncate w-full text-center">
            {t("art_gallery", "Art Gallery")}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPostcard}
          className={cardVariants.quickAction("glass-dark")}
          aria-label={t("postcard", "Weather Postcard")}
        >
          <span className="text-xl mb-0.5" aria-hidden="true">
            📮
          </span>
          <span className="text-[11px] font-medium truncate w-full text-center">
            {t("postcard", "Postcard")}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className={cardVariants.quickAction("glass-dark")}
          aria-label={t("compare", "Compare Cities")}
        >
          <span className="text-xl mb-0.5" aria-hidden="true">
            ⚖️
          </span>
          <span className="text-[11px] font-medium truncate w-full text-center">
            {t("compare", "Compare")}
          </span>
        </button>
      </div>

      {/* Line 2: 2 Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onOpenGuide("conditions")}
          className={cardVariants.quickAction("glass-dark")}
          aria-label={t("weather_guide", "Weather Guide")}
        >
          <span className="text-lg" aria-hidden="true">
            📖
          </span>
          <span className="text-xs font-medium">{t("weather_guide", "Weather Guide")}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className={cardVariants.quickAction("glass-dark")}
          aria-label={t("settings", "Settings")}
        >
          <span className="text-lg" aria-hidden="true">
            ⚙️
          </span>
          <span className="text-xs font-medium">{t("settings", "Settings")}</span>
        </button>
      </div>
    </div>
  );
}

export default QuickActions;
