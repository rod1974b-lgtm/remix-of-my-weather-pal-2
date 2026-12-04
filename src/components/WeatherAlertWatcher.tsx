// src/components/WeatherAlertWatcher.tsx
import React, { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Weather, WeatherUnit } from "@/lib/weather";

import { loadConfig, saveConfig, getLastNotified, setLastNotified } from "./AlertConfigStorage";
import { useAlertChime } from "./AlertChime";
import { useAlertNotifications } from "./AlertNotifications";
import { AlertHazardDetection } from "./AlertHazardDetection";
import { AlertSettingsDrawer } from "./AlertSettingsDrawer";
import { AlertBanner } from "./AlertBanner";
import type {
  WeatherAlertWatcherProps,
  AlertWatcherConfig,
  DetectedHazard,
} from "./WeatherAlertTypes";

export function WeatherAlertWatcher({
  weather,
  unit,
  activeAlerts,
  onOpenDetail,
}: WeatherAlertWatcherProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || "en";

  const [config, setConfig] = useState<AlertWatcherConfig>(() => loadConfig());
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);

  const { playAlertChime } = useAlertChime(config.soundEnabled);
  const { requestNotificationPermission, sendNotification } = useAlertNotifications(config);

  const { detectedHazards } = AlertHazardDetection({
    weather,
    unit,
    config,
    activeAlerts: activeAlerts ?? [],
    lang,
  });

  // Active alerts filter out user-dismissed alerts
  const visibleHazards = detectedHazards.filter((h) => !dismissedIds.includes(h.id));

  // Handle notification permission granted event
  useEffect(() => {
    const handlePermissionGranted = () => {
      const next = { ...config, notificationsEnabled: true };
      setConfig(next);
      saveConfig(next);
    };
    window.addEventListener("weather:notifications-enabled", handlePermissionGranted);
    return () =>
      window.removeEventListener("weather:notifications-enabled", handlePermissionGranted);
  }, [config]);

  // Trigger audio chime & notification when a new danger alert is detected
  useEffect(() => {
    if (visibleHazards.length === 0) return;
    const hasDanger = visibleHazards.some((h) => h.severity === "danger");
    if (!hasDanger) return;

    try {
      const lastSent = getLastNotified();
      const now = Date.now();
      // Throttle notification chimes to once every 4 hours per session
      if (now - lastSent > 4 * 60 * 60 * 1000) {
        playAlertChime();
        setLastNotified(now);

        if (
          config.notificationsEnabled &&
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          const first = visibleHazards[0];
          sendNotification(
            first?.titleKey || "watcher_title",
            first?.descKey || "watcher_desc",
            weather?.place?.name || "Current Location",
          );
        }
      }
    } catch {}
  }, [visibleHazards, config.notificationsEnabled, playAlertChime, weather, sendNotification]);

  const handleDismiss = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissedIds((prev) => [...prev, id]);
  }, []);

  const toggleConfig = useCallback(
    (key: keyof AlertWatcherConfig) => {
      const next = { ...config, [key]: !config[key] };
      setConfig(next);
      saveConfig(next);
    },
    [config],
  );

  if (visibleHazards.length === 0 && !showSettings) {
    return null;
  }

  return (
    <div className="space-y-2">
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
    </div>
  );
}

export default WeatherAlertWatcher;
