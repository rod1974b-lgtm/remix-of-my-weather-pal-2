import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function HourlyForecastStrip({ weather, onOpenDetail }) {
  const { t } = useTranslation();
  const { hourly, unit } = weather;
  return _jsxs("div", {
    className: "rounded-3xl p-4 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between mb-3 px-1",
        children: [
          _jsx("span", {
            className: "text-xs font-semibold text-white/80 uppercase tracking-wider",
            children: t("hourly_forecast", "Hourly Forecast"),
          }),
          _jsx("button", {
            type: "button",
            onClick: onOpenDetail,
            className: "text-xs text-white/70 hover:text-white underline cursor-pointer",
            children: t("see_more", "24h Details →"),
          }),
        ],
      }),
      _jsx("div", {
        className: "flex gap-3 overflow-x-auto pb-2 scrollbar-none",
        children: hourly?.slice(0, 24).map((h, i) => {
          const hCond =
            h.code >= 95
              ? "Thunderstorm"
              : h.code >= 51
                ? "Rain"
                : h.code >= 1
                  ? "Cloudy"
                  : "Clear";
          const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
          return _jsxs(
            "div",
            {
              onClick: onOpenDetail,
              className:
                "flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl hover:bg-white/10 cursor-pointer transition-colors",
              children: [
                _jsx("span", {
                  className: "text-[11px] text-white/70 font-medium mb-1",
                  children: hourLabel,
                }),
                _jsx("span", {
                  className: "text-lg mb-1",
                  title: hCond,
                  children: h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️",
                }),
                _jsxs("span", {
                  className: "text-xs font-bold",
                  children: [Math.round(h.temp ?? 0), "\u00B0"],
                }),
              ],
            },
            h.time || i,
          );
        }),
      }),
    ],
  });
}
export default HourlyForecastStrip;
