import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { WeatherIcon } from "../lib/weatherIcons.mjs";
export function WeatherHeader({ place, weather, isFavorite, onToggleFavorite, conditionLabel }) {
  const { t } = useTranslation();
  const { current, unit } = weather;
  return _jsxs("div", {
    className:
      "rounded-3xl p-4 flex items-center justify-between bg-black/35 border border-white/15 backdrop-blur-md shadow-xl",
    children: [
      _jsxs("div", {
        children: [
          _jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              _jsx("h1", {
                className: "text-2xl font-bold tracking-tight text-white drop-shadow-sm",
                children: place.name,
              }),
              _jsx("button", {
                type: "button",
                onClick: onToggleFavorite,
                className:
                  "text-lg hover:scale-125 transition-transform active:scale-95 cursor-pointer",
                "aria-label": isFavorite
                  ? t("unfavorite", "Remove favorite")
                  : t("favorite", "Add favorite"),
                children: isFavorite ? "⭐" : "☆",
              }),
            ],
          }),
          _jsx("p", { className: "text-xs text-white/70", children: place.country }),
        ],
      }),
      _jsxs("div", {
        className: "flex items-center gap-4",
        children: [
          _jsx(WeatherIcon, { code: current.code, className: "w-12 h-12" }),
          _jsxs("div", {
            className: "text-right",
            children: [
              _jsxs("div", {
                className: "text-3xl font-extrabold tracking-tight drop-shadow-sm",
                children: [Math.round(current.temp), "\u00B0", unit === "metric" ? "C" : "F"],
              }),
              _jsx("p", {
                className: "text-xs text-white/80 font-medium",
                children: conditionLabel,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export default WeatherHeader;
