// src/components/AlertNotifications.tsx
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
export function useAlertNotifications(config) {
    const { t } = useTranslation();
    const requestNotificationPermission = useCallback(async () => {
        if (typeof window === "undefined" || !("Notification" in window)) {
            alert(t("notifications_unsupported", "Browser notifications are not supported on this device."));
            return;
        }
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
            // The parent component will handle config update
            window.dispatchEvent(new CustomEvent("weather:notifications-enabled"));
        }
    }, [t]);
    const sendNotification = useCallback((titleKey, descKey, placeName) => {
        if (config.notificationsEnabled &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted") {
            new Notification(t(titleKey), {
                body: `${placeName}: ${t(descKey)}`,
                icon: "/favicon.ico",
            });
        }
    }, [config.notificationsEnabled, t]);
    return { requestNotificationPermission, sendNotification };
}
export default useAlertNotifications;
