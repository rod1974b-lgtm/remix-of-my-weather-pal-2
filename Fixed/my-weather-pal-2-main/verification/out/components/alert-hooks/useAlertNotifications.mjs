// src/components/alert-hooks/useAlertNotifications.ts
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { getLastNotified, setLastNotified } from "../AlertConfigStorage.mjs";
import { translateIfKey } from "../../lib/i18n.mjs";
export function useAlertNotifications({ config, playAlertChime, weather, }) {
    const { t } = useTranslation();
    const requestNotificationPermission = useCallback(async () => {
        if (typeof window === "undefined" || !("Notification" in window))
            return;
        try {
            const permission = await Notification.requestPermission();
            if (permission === "granted") {
                window.dispatchEvent(new CustomEvent("weather:notifications-enabled"));
            }
        }
        catch {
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
    const hazardCopy = useCallback((hazard) => ({
        title: hazard.titleText ?? translateIfKey(hazard.titleKey, t("watcher_title", "Weather Alert")),
        body: hazard.descText ?? translateIfKey(hazard.descKey, ""),
    }), [t]);
    const showNotification = useCallback((title, body, location) => {
        if (typeof window === "undefined" || !("Notification" in window))
            return;
        if (Notification.permission !== "granted")
            return;
        new Notification(title, {
            body: body ? `${body} - ${location}` : location,
            icon: "/icons/weather_pal_1_512.png",
            badge: "/icons/weather_pal_1_512.png",
            tag: "weather-alert",
            requireInteraction: true,
        });
    }, []);
    /** Key-based entry point kept for existing callers; keys are verified first. */
    const sendNotification = useCallback((titleKey, descKey, location) => {
        showNotification(translateIfKey(titleKey, t("watcher_title", "Weather Alert")), translateIfKey(descKey, ""), location);
    }, [showNotification, t]);
    const checkAndNotify = useCallback((visibleHazards) => {
        if (visibleHazards.length === 0)
            return;
        const hasDanger = visibleHazards.some((h) => h.severity === "danger");
        if (!hasDanger)
            return;
        try {
            const lastSent = getLastNotified();
            const now = Date.now();
            // Throttle notification chimes to once every 4 hours per session
            if (now - lastSent > 4 * 60 * 60 * 1000) {
                playAlertChime();
                setLastNotified(now);
                if (config.notificationsEnabled &&
                    typeof window !== "undefined" &&
                    "Notification" in window &&
                    Notification.permission === "granted") {
                    const first = visibleHazards[0];
                    if (first) {
                        const { title, body } = hazardCopy(first);
                        showNotification(title, body, weather?.place?.name || "Current Location");
                    }
                }
            }
        }
        catch {
            /* intentionally ignored */
        }
    }, [config.notificationsEnabled, playAlertChime, weather, hazardCopy, showNotification]);
    return { requestNotificationPermission, sendNotification, checkAndNotify, hazardCopy };
}
