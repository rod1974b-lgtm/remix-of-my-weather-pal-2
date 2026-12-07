// src/components/AlertBanner.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { AlertBannerProps } from "./WeatherAlertTypes";

export function AlertBanner({ item, onDismiss, onOpenDetail, onOpenSettings }: AlertBannerProps) {
  const { t } = useTranslation();
  const isDanger = item.severity === "danger";
  const bannerId = `alert-banner-${item.id}`;

  // For alerts sourced from an external feed the *Text fields hold copy that
  // already came from the alerting authority in the reader's language. Running
  // those through t() is the re-translation bug this guards against, so prefer
  // explicit text and only translate the verified locale keys.
  const title = item.titleText ?? t(item.titleKey);
  const description = item.descText ?? t(item.descKey);
  const advice = item.adviceText ?? t(item.adviceKey);

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      id={bannerId}
      onClick={onOpenDetail}
      className={`relative overflow-hidden rounded-2xl p-3.5 border transition cursor-pointer shadow-lg backdrop-blur-md ${
        isDanger
          ? "bg-red-500/25 border-red-400/40 text-red-100 hover:bg-red-500/35"
          : "bg-amber-500/25 border-amber-400/40 text-amber-100 hover:bg-amber-500/35"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="text-2xl drop-shadow-sm select-none" aria-hidden="true">
            {item.icon}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-extrabold text-xs sm:text-sm text-white drop-shadow-xs">
                {t(item.titleKey)}
              </h4>
              {item.metricValue && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-bold text-white">
                  {item.metricValue}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 leading-relaxed">
              {t(item.descKey)}
            </p>
            <p className="text-[10px] text-white/70 mt-1 italic">
              <span aria-hidden="true">💡 </span>
              {t(item.adviceKey)}
            </p>
          </div>
        </div>

        {/* Action Buttons: Dismiss & Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer"
            aria-label={t("watcher_settings", "Watcher settings")}
            aria-describedby={bannerId}
          >
            <span aria-hidden="true">⚙️</span>
            <span className="sr-only">{t("watcher_settings", "Watcher settings")}</span>
          </button>
          <button
            type="button"
            onClick={(e) => onDismiss(item.id, e)}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer"
            aria-label={t("dismiss_alert", "Dismiss alert")}
            aria-describedby={bannerId}
          >
            <span aria-hidden="true">✕</span>
            <span className="sr-only">{t("dismiss_alert", "Dismiss alert")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default AlertBanner;
