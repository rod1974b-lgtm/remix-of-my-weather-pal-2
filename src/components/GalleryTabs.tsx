// src/components/GalleryTabs.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { UserSlotLimits } from "./gallery-hooks";

type GalleryTab = "city" | "slots" | "studio";

interface GalleryTabsProps {
  activeTab: GalleryTab;
  onTabChange: (tab: GalleryTab) => void;
  slotLimits: UserSlotLimits;
}

export function GalleryTabs({ activeTab, onTabChange, slotLimits }: GalleryTabsProps) {
  const { t } = useTranslation();

  // `totalAllowed` is 999 for a Party Pack supporter - that is proStatus.ts's
  // sentinel for "Unlimited", not a slot count, so rendering it painted
  // "Wallpaper Slots (999)" on the tab. Infinity is a symbol rather than a word,
  // so it needs no translation and cannot leak English into another locale.
  const tabs: { id: GalleryTab; label: string; icon: string; count?: string }[] = [
    { id: "city", label: t("tab_city_landmarks", "Landmarks"), icon: "🏛️" },
    {
      id: "slots",
      label: t("tab_saved_slots", "Wallpaper Slots"),
      icon: "🖼️",
      count: slotLimits.isUnlimited ? "∞" : String(slotLimits.totalAllowed),
    },
    { id: "studio", label: t("tab_ai_studio", "AI Painter"), icon: "✨" },
  ];

  return (
    <div
      role="tablist"
      aria-label={t("gallery_tabs_label", "Gallery Tabs")}
      className="flex border-b border-white/10 p-2 gap-2 bg-black/20"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`gallery-panel-${tab.id}`}
          id={`gallery-tab-${tab.id}`}
          onClick={() => onTabChange(tab.id)}
          className={`flex-1 min-w-0 py-2 px-3 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === tab.id ? "bg-white/20 text-white" : "text-white/60 hover:text-white"
          }`}
        >
          <span aria-hidden="true" className="shrink-0">
            {tab.icon}
          </span>
          <span className="truncate">
            {tab.label}
            {tab.count !== undefined && (
              <span className="text-[10px] opacity-75 shrink-0"> ({tab.count})</span>
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

export default GalleryTabs;
