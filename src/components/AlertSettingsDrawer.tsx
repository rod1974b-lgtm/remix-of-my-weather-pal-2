// src/components/AlertSettingsDrawer.tsx
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import type { AlertSettingsDrawerProps } from "./WeatherAlertTypes";

export function AlertSettingsDrawer({
  config,
  onToggle,
  onRequestNotificationPermission,
  onClose,
}: AlertSettingsDrawerProps) {
  const { t } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Focus close button on open
  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <FocusTrap active={true} onDeactivate={onClose} initialFocusRef={closeButtonRef}>
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alert-settings-title"
        className="rounded-2xl bg-black/60 backdrop-blur-lg border border-white/20 p-4 space-y-3 text-xs text-white max-h-[80vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-white/15 pb-2">
          <h5 id="alert-settings-title" className="font-bold text-sm flex items-center gap-1.5">
            <span aria-hidden="true">🔔</span>
            <span>{t("watcher_config_title", "Severe Weather Watcher Preferences")}</span>
          </h5>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white text-xs transition cursor-pointer"
            aria-label={t("close", "Close")}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          role="group"
          aria-label={t("alert_types_label", "Alert Types")}
        >
          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_sound", "Audio Chime")}</span>
            <input
              type="checkbox"
              id="pref-sound"
              checked={config.soundEnabled}
              onChange={() => onToggle("soundEnabled")}
              className="accent-sky-400"
              aria-describedby="pref-sound-desc"
            />
          </label>
          <p id="pref-sound-desc" className="sr-only">
            {t("pref_sound_desc", "Play synthesized alert chime when severe weather is detected")}
          </p>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_notifications", "System Notifications")}</span>
            {config.notificationsEnabled ? (
              <input
                type="checkbox"
                id="pref-notifications"
                checked={config.notificationsEnabled}
                onChange={() => onToggle("notificationsEnabled")}
                className="accent-sky-400"
                aria-describedby="pref-notifications-desc"
              />
            ) : (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="px-2 py-0.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[10px] font-bold"
                aria-describedby="pref-notifications-desc"
              >
                {t("enable", "Enable")}
              </button>
            )}
          </label>
          <p id="pref-notifications-desc" className="sr-only">
            {t("pref_notifications_desc", "Deliver notifications even when app is in background")}
          </p>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_thunder", "Thunderstorms & Lightning")}</span>
            <input
              type="checkbox"
              id="pref-thunder"
              checked={config.notifyThunderstorm}
              onChange={() => onToggle("notifyThunderstorm")}
              className="accent-sky-400"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_wind", "High Gale Winds")}</span>
            <input
              type="checkbox"
              id="pref-wind"
              checked={config.notifyWind}
              onChange={() => onToggle("notifyWind")}
              className="accent-sky-400"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_heat", "Extreme Heat")}</span>
            <input
              type="checkbox"
              id="pref-heat"
              checked={config.notifyHeat}
              onChange={() => onToggle("notifyHeat")}
              className="accent-sky-400"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_cold", "Freezing Temperatures")}</span>
            <input
              type="checkbox"
              id="pref-cold"
              checked={config.notifyCold}
              onChange={() => onToggle("notifyCold")}
              className="accent-sky-400"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_rain", "Heavy Downpours")}</span>
            <input
              type="checkbox"
              id="pref-rain"
              checked={config.notifyRain}
              onChange={() => onToggle("notifyRain")}
              className="accent-sky-400"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer">
            <span>{t("pref_air", "Hazardous Air Quality (AQI)")}</span>
            <input
              type="checkbox"
              id="pref-air"
              checked={config.notifyAir}
              onChange={() => onToggle("notifyAir")}
              className="accent-sky-400"
            />
          </label>
        </div>
      </div>
    </FocusTrap>
  );
}

export default AlertSettingsDrawer;
