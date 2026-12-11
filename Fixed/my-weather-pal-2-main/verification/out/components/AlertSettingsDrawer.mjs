import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/AlertSettingsDrawer.tsx
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
export function AlertSettingsDrawer({
  config,
  onToggle,
  onRequestNotificationPermission,
  onClose,
}) {
  const { t } = useTranslation();
  const closeButtonRef = useRef(null);
  const containerRef = useRef(null);
  // Focus close button on open
  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);
  return _jsx(FocusTrap, {
    active: true,
    onDeactivate: onClose,
    initialFocusRef: closeButtonRef,
    children: _jsxs("div", {
      ref: containerRef,
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "alert-settings-title",
      className:
        "rounded-2xl bg-black/60 backdrop-blur-lg border border-white/20 p-4 space-y-3 text-xs text-white max-h-[80vh] overflow-y-auto",
      children: [
        _jsxs("div", {
          className: "flex items-center justify-between border-b border-white/15 pb-2",
          children: [
            _jsxs("h5", {
              id: "alert-settings-title",
              className: "font-bold text-sm flex items-center gap-1.5",
              children: [
                _jsx("span", { "aria-hidden": "true", children: "\uD83D\uDD14" }),
                _jsx("span", {
                  children: t("watcher_config_title", "Severe Weather Watcher Preferences"),
                }),
              ],
            }),
            _jsx("button", {
              type: "button",
              ref: closeButtonRef,
              onClick: onClose,
              className:
                "w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white text-xs transition cursor-pointer",
              "aria-label": t("close", "Close"),
              children: _jsx("span", { "aria-hidden": "true", children: "\u2715" }),
            }),
          ],
        }),
        _jsxs("div", {
          className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
          role: "group",
          "aria-label": t("alert_types_label", "Alert Types"),
          children: [
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_sound", "Audio Chime") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-sound",
                  checked: config.soundEnabled,
                  onChange: () => onToggle("soundEnabled"),
                  className: "accent-sky-400",
                  "aria-describedby": "pref-sound-desc",
                }),
              ],
            }),
            _jsx("p", {
              id: "pref-sound-desc",
              className: "sr-only",
              children: t(
                "pref_sound_desc",
                "Play synthesized alert chime when severe weather is detected",
              ),
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_notifications", "System Notifications") }),
                config.notificationsEnabled
                  ? _jsx("input", {
                      type: "checkbox",
                      id: "pref-notifications",
                      checked: config.notificationsEnabled,
                      onChange: () => onToggle("notificationsEnabled"),
                      className: "accent-sky-400",
                      "aria-describedby": "pref-notifications-desc",
                    })
                  : _jsx("button", {
                      type: "button",
                      onClick: onRequestNotificationPermission,
                      className:
                        "px-2 py-0.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[10px] font-bold",
                      "aria-describedby": "pref-notifications-desc",
                      children: t("enable", "Enable"),
                    }),
              ],
            }),
            _jsx("p", {
              id: "pref-notifications-desc",
              className: "sr-only",
              children: t(
                "pref_notifications_desc",
                "Deliver notifications even when app is in background",
              ),
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_thunder", "Thunderstorms & Lightning") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-thunder",
                  checked: config.notifyThunderstorm,
                  onChange: () => onToggle("notifyThunderstorm"),
                  className: "accent-sky-400",
                }),
              ],
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_wind", "High Gale Winds") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-wind",
                  checked: config.notifyWind,
                  onChange: () => onToggle("notifyWind"),
                  className: "accent-sky-400",
                }),
              ],
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_heat", "Extreme Heat") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-heat",
                  checked: config.notifyHeat,
                  onChange: () => onToggle("notifyHeat"),
                  className: "accent-sky-400",
                }),
              ],
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_cold", "Freezing Temperatures") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-cold",
                  checked: config.notifyCold,
                  onChange: () => onToggle("notifyCold"),
                  className: "accent-sky-400",
                }),
              ],
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_rain", "Heavy Downpours") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-rain",
                  checked: config.notifyRain,
                  onChange: () => onToggle("notifyRain"),
                  className: "accent-sky-400",
                }),
              ],
            }),
            _jsxs("label", {
              className:
                "flex items-center justify-between p-2 rounded-xl bg-white/10 cursor-pointer",
              children: [
                _jsx("span", { children: t("pref_air", "Hazardous Air Quality (AQI)") }),
                _jsx("input", {
                  type: "checkbox",
                  id: "pref-air",
                  checked: config.notifyAir,
                  onChange: () => onToggle("notifyAir"),
                  className: "accent-sky-400",
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
export default AlertSettingsDrawer;
