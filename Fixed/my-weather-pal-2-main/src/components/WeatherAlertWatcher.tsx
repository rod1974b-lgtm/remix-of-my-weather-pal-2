// src/components/WeatherAlertWatcher.tsx
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { Weather, WeatherUnit } from "@/lib/weather";

import { AlertHazardDetection } from "./AlertHazardDetection";
import { AlertSettingsDrawer } from "./AlertSettingsDrawer";
import { AlertBanner } from "./AlertBanner";
import { useAlertChime } from "./AlertChime";
import type {
  WeatherAlertWatcherProps,
  AlertWatcherConfig,
  DetectedHazard,
} from "./WeatherAlertTypes";

import {
  useAlertConfig,
  useAlertNotifications,
  useDismissedAlerts,
} from "./alert-hooks";

export function WeatherAlertWatcher({
  weather,
  unit,
  activeAlerts,
  onOpenDetail,
}: WeatherAlertWatcherProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || "en";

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