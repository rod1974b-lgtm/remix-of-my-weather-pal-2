// src/components/alert-hooks/useAlertNotifications.ts
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useAlertChime } from "@/components/AlertChime";
import { getLastNotified, setLastNotified } from "@/components/AlertConfigStorage";
import { translateIfKey } from "@/lib/i18n";
import type { AlertWatcherConfig } from "@/components/WeatherAlertTypes";
import type { DetectedHazard } from "@/components/WeatherAlertTypes";

interface UseAlertNotificationsOptions {
  config: AlertWatcherConfig;
  playAlertChime: () => void;
  weather: import("@/lib/weather").Weather | null;
}

export function useAlertNotifications({
  config,
  playAlertChime,
  weather,
}: UseAlertNotificationsOptions) {
  const { t } = useTranslation();

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;

    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        window.dispatchEvent(new CustomEvent("weather:notifications-enabled"));
      }
    } catch {
      /* intentionally ignored */
    }
  }, []);

  /**
   * Render a hazard into user-facing strings.
   *
   * `*Text` fields already hold authority copy in the reader's language and win;
   * otherwise the verified locale key is translated. This used to pass the raw
   * key straight to `new Notification()`, so desktop notifications displayed
   * identifiers like `hazard_official_title` instead of the alert text.
   */
  const hazardCopy = useCallback(
    (hazard: DetectedHazard) => ({
      title:
        hazard.titleText ?? translateIfKey(hazard.titleKey, t("watcher_title", "Weather Alert")),
      body: hazard.descText ?? translateIfKey(hazard.descKey, ""),
    }),
    [t],
  );

  const showNotification = useCallback((title: string, body: string, location: string) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    new Notification(title, {
      body: body ? `${body} - ${location}` : location,
      icon: "/icons/weather_pal_1_512.png",
      badge: "/icons/weather_pal_1_512.png",
      tag: "weather-alert",
      requireInteraction: true,
    });
  }, []);

  /** Key-based entry point kept for existing callers; keys are verified first. */
  const sendNotification = useCallback(
    (titleKey: string, descKey: string, location: string) => {
      showNotification(
        translateIfKey(titleKey, t("watcher_title", "Weather Alert")),
        translateIfKey(descKey, ""),
        location,
      );
    },
    [showNotification, t],
  );

  const checkAndNotify = useCallback(
    (visibleHazards: DetectedHazard[]) => {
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
            if (first) {
              const { title, body } = hazardCopy(first);
              showNotification(title, body, weather?.place?.name || "Current Location");
            }
          }
        }
      } catch {
        /* intentionally ignored */
      }
    },
    [config.notificationsEnabled, playAlertChime, weather, hazardCopy, showNotification],
  );

  return { requestNotificationPermission, sendNotification, checkAndNotify, hazardCopy };
}
