// verification/forecast/fixtures/hourly-strip-legacy.tsx
//
// NEGATIVE CONTROL — HourlyForecastStrip exactly as it shipped before the
// 2026-12-17 wiring fix: `onOpenDetail: () => void`, tiles as plain divs.
//
// This is not a synthetic "broken" component. It is the shipped code, frozen.
// forecast-detail.check.mjs runs each of its assertions against this copy and
// REQUIRES them to fail — an assertion that passes against the broken version
// too would prove nothing about the fix.
//
// Kept as a copy rather than a `git show HEAD:` ref so the control survives any
// future refactor of the real component (a control tied to HEAD expires the
// moment the fixed version is committed — that exact failure mode bit
// VERIFY_ROOT.bat's stage 6 on 2026-12-10).
//
// Styling imports are inlined on purpose: verification/build.sh rewrites "@/..."
// paths only for verification/out, and fixtures are compiled separately, so a
// bare "@/" specifier here would fail to resolve at runtime. Which CSS class a
// tile has is not what is under test — which index reaches the handler is.

import React from "react";
import { useTranslation } from "react-i18next";

interface HourlyForecastStripProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  weather: any;
  onOpenDetail: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
}

export function HourlyForecastStripLegacy({
  weather,
  onOpenDetail,
  theme,
}: HourlyForecastStripProps) {
  const { t } = useTranslation();
  const { hourly } = weather;

  return (
    <div className={`p-4 ${theme.card}`}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className={`text-xs font-semibold uppercase tracking-wider ${theme.label}`}>
          {t("hourly_forecast", "Hourly Forecast")}
        </span>
        <button type="button" onClick={onOpenDetail} className="text-xs underline cursor-pointer">
          {t("see_more", "24h Details →")}
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
        {hourly?.slice(0, 24).map((h: { time: string; temp: number; code: number }, i: number) => {
          const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
          return (
            <div
              key={h.time || i}
              onClick={onOpenDetail}
              className="flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl cursor-pointer"
            >
              <span className={`text-[11px] font-medium mb-1 ${theme.muted}`}>{hourLabel}</span>
              <span className="text-lg mb-1" aria-hidden="true">
                {h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️"}
              </span>
              <span className={`text-xs font-bold ${theme.text}`}>{Math.round(h.temp ?? 0)}°</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
