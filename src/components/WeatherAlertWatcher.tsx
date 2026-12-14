// src/components/WeatherAlertWatcher.tsx
//
// B3 (2026-12-12): a summary header, and B4: the theme.
//
// The watcher used to render nothing at all when no hazard was active, and a
// bare stack of banners when one was — no indication that a watcher exists, what
// it is watching, or how many hazards it found. The header adds that with keys
// that already ship in all 14 locales (alert_watcher_aria, shield_hazards_found,
// monitoring_city); the count is a digit, not new English wording.
//
// The component no longer decides where it sits on the page — WeatherView renders
// it directly above the 24-hour hourly strip.

import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { makeCardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";

import { AlertHazardDetection } from "./AlertHazardDetection";
import { AlertSettingsDrawer } from "./AlertSettingsDrawer";
import { AlertBanner } from "./AlertBanner";
import { useAlertChime } from "./AlertChime";
import type {
  WeatherAlertWatcherProps,
  AlertWatcherConfig,
  DetectedHazard,
} from "./WeatherAlertTypes";

import { useAlertConfig, useAlertNotifications, useDismissedAlerts } from "./alert-hooks";

export function WeatherAlertWatcher({
  weather,
  unit,
  activeAlerts,
  onOpenDetail,
  cityName,
  cardStyle = "glass-dark",
}: WeatherAlertWatcherProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || "en";
  const theme = makeCardTheme(cardStyle);

  const { config, toggleConfig } = useAlertConfig();
  const { playAlertChime } = useAlertChime(config.soundEnabled);
  const { requestNotificationPermission, checkAndNotify } = useAlertNotifications({
    config,
    playAlertChime,
    weather,
  });

  const { detectedHazards } = AlertHazardDetection({
    weather,
    unit,
    config,
    activeAlerts: activeAlerts ?? [],
    lang,
  });

  const { visibleHazards, handleDismiss } = useDismissedAlerts(detectedHazards);

  // Trigger audio chime & notification when a new danger alert is detected
  useEffect(() => {
    checkAndNotify(visibleHazards);
  }, [visibleHazards, checkAndNotify]);

  const [showSettings, setShowSettings] = useState(false);

  if (visibleHazards.length === 0 && !showSettings) {
    return null;
  }

  const dangerCount = visibleHazards.filter((h: DetectedHazard) => h.severity === "danger").length;

  return (
    <section
      aria-label={t("alert_watcher_aria", "Severe Weather Alert Watcher")}
      className="space-y-2"
    >
      {/* Summary header */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border",
          dangerCount > 0 ? "bg-red-500/20 border-red-400/40" : theme.surface,
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base" aria-hidden="true">
            {dangerCount > 0 ? "🚨" : "🛡️"}
          </span>
          <div className="min-w-0">
            <p className={cn("text-[11px] font-extrabold leading-tight", theme.text)}>
              {visibleHazards.length > 0
                ? t("shield_hazards_found", "Immediate Weather Hazard Detected")
                : t("shield_all_clear", "All Clear — Conditions are Safe")}
            </p>
            {cityName ? (
              <p className={cn("text-[10px] truncate", theme.faint)}>
                {t("monitoring_city", "Monitoring City")}: {cityName}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {visibleHazards.length > 0 ? (
            <span
              className={cn(
                "min-w-7 px-2 py-1 rounded-full text-[11px] font-extrabold text-center",
                dangerCount > 0 ? "bg-red-600/80 text-white" : "bg-amber-600/80 text-white",
              )}
              aria-hidden="true"
            >
              {visibleHazards.length}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className={cn(
              "rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition",
              theme.button,
            )}
            aria-expanded={showSettings}
            aria-controls="alert-settings-title"
          >
            <span aria-hidden="true">⚙️</span>
            <span className="ml-1 hidden sm:inline">{t("settings_btn", "Alert Settings")}</span>
          </button>
        </div>
      </div>

      {/* Active Alert Banners */}
      {visibleHazards.map((item) => (
        <AlertBanner
          key={item.id}
          item={item}
          onDismiss={handleDismiss}
          onOpenDetail={onOpenDetail || (() => {})}
          onOpenSettings={(e) => {
            e.stopPropagation();
            setShowSettings((s) => !s);
          }}
        />
      ))}

      {/* Embedded Settings Drawer */}
      {showSettings && (
        <AlertSettingsDrawer
          config={config}
          onToggle={toggleConfig}
          onRequestNotificationPermission={requestNotificationPermission}
          onClose={() => setShowSettings(false)}
        />
      )}
    </section>
  );
}

export default WeatherAlertWatcher;
