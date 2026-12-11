import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function WeatherHero({ weather, conditionLabel, isRaining }) {
  const { t } = useTranslation();
  const { current, unit } = weather;
  return _jsx("div", {
    className: "rounded-3xl p-5 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl",
    children: _jsxs("div", {
      className: "flex items-center justify-between",
      children: [
        _jsxs("div", {
          className: "space-y-1",
          children: [
            _jsx("span", {
              className:
                "inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20",
              children: conditionLabel,
            }),
            _jsxs("div", {
              className: "text-xs text-white/75 pt-1",
              children: [
                t("feels_like", "Feels like"),
                ":",
                " ",
                _jsxs("span", {
                  className: "font-semibold text-white",
                  children: [Math.round(current.feels), "\u00B0", unit === "metric" ? "C" : "F"],
                }),
              ],
            }),
          ],
        }),
        _jsxs("div", {
          className: "text-right space-y-1 text-xs text-white/75",
          children: [
            _jsxs("div", {
              children: [
                "\uD83D\uDCA7 ",
                t("humidity", "Humidity"),
                ":",
                " ",
                _jsxs("span", {
                  className: "font-semibold text-white",
                  children: [current.humidity, "%"],
                }),
              ],
            }),
            _jsxs("div", {
              children: [
                "\uD83D\uDCA8 ",
                t("wind", "Wind"),
                ":",
                " ",
                _jsxs("span", {
                  className: "font-semibold text-white",
                  children: [current.wind, " ", unit === "metric" ? "km/h" : "mph"],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
export default WeatherHero;
