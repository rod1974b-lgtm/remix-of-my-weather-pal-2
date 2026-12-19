import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { makeCardTheme } from "../lib/cardUtils.mjs";
import { cn } from "../lib/utils.mjs";
import { AlertHazardDetection } from "./AlertHazardDetection.mjs";
import { AlertSettingsDrawer } from "./AlertSettingsDrawer.mjs";
import { AlertBanner } from "./AlertBanner.mjs";
import { useAlertChime } from "./AlertChime.mjs";
import { useAlertConfig, useAlertNotifications, useDismissedAlerts } from "./alert-hooks";
export function WeatherAlertWatcher({ weather, unit, activeAlerts, onOpenDetail, cityName, cardStyle = "glass-dark", }) {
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
    const dangerCount = visibleHazards.filter((h) => h.severity === "danger").length;
    return (_jsxs("section", { "aria-label": t("alert_watcher_aria", "Severe Weather Alert Watcher"), className: "space-y-2", children: [_jsxs("div", { className: cn("flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border", dangerCount > 0 ? "bg-red-500/20 border-red-400/40" : theme.surface), children: [_jsxs("div", { className: "flex items-center gap-2 min-w-0", children: [_jsx("span", { className: "text-base", "aria-hidden": "true", children: dangerCount > 0 ? "🚨" : "🛡️" }), _jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: cn("text-[11px] font-extrabold leading-tight", theme.text), children: visibleHazards.length > 0
                                            ? t("shield_hazards_found", "Immediate Weather Hazard Detected")
                                            : t("shield_all_clear", "All Clear — Conditions are Safe") }), cityName ? (_jsxs("p", { className: cn("text-[10px] truncate", theme.faint), children: [t("monitoring_city", "Monitoring City"), ": ", cityName] })) : null] })] }), _jsxs("div", { className: "flex items-center gap-1.5 shrink-0", children: [visibleHazards.length > 0 ? (_jsx("span", { className: cn("min-w-7 px-2 py-1 rounded-full text-[11px] font-extrabold text-center", dangerCount > 0 ? "bg-red-600/80 text-white" : "bg-amber-600/80 text-white"), "aria-hidden": "true", children: visibleHazards.length })) : null, _jsxs("button", { type: "button", onClick: () => setShowSettings((s) => !s), className: cn("rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition", theme.button), "aria-expanded": showSettings, "aria-controls": "alert-settings-title", children: [_jsx("span", { "aria-hidden": "true", children: "\u2699\uFE0F" }), _jsx("span", { className: "ml-1 hidden sm:inline", children: t("settings_btn", "Alert Settings") })] })] })] }), visibleHazards.map((item) => (_jsx(AlertBanner, { item: item, onDismiss: handleDismiss, onOpenDetail: onOpenDetail || (() => { }), onOpenSettings: (e) => {
                    e.stopPropagation();
                    setShowSettings((s) => !s);
                } }, item.id))), showSettings && (_jsx(AlertSettingsDrawer, { config: config, onToggle: toggleConfig, onRequestNotificationPermission: requestNotificationPermission, onClose: () => setShowSettings(false) }))] }));
}
export default WeatherAlertWatcher;
