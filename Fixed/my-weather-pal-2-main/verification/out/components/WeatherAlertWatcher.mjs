import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherAlertWatcher.tsx
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AlertHazardDetection } from "./AlertHazardDetection.mjs";
import { AlertSettingsDrawer } from "./AlertSettingsDrawer.mjs";
import { AlertBanner } from "./AlertBanner.mjs";
import { useAlertChime } from "./AlertChime.mjs";
import { useAlertConfig, useAlertNotifications, useDismissedAlerts } from "./alert-hooks";
export function WeatherAlertWatcher({ weather, unit, activeAlerts, onOpenDetail }) {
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
  return _jsxs("div", {
    className: "space-y-2",
    children: [
      visibleHazards.map((item) =>
        _jsx(
          AlertBanner,
          {
            item: item,
            onDismiss: handleDismiss,
            onOpenDetail: onOpenDetail || (() => {}),
            onOpenSettings: (e) => {
              e.stopPropagation();
              setShowSettings((s) => !s);
            },
          },
          item.id,
        ),
      ),
      showSettings &&
        _jsx(AlertSettingsDrawer, {
          config: config,
          onToggle: toggleConfig,
          onRequestNotificationPermission: requestNotificationPermission,
          onClose: () => setShowSettings(false),
        }),
    ],
  });
}
export default WeatherAlertWatcher;
