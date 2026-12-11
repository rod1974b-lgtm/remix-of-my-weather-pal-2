import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function CurrentMetricsGrid({ weather, onOpenGuide }) {
  const { t } = useTranslation();
  const { current } = weather;
  const { uv, aqi } = current;
  return _jsxs("div", {
    className: "grid grid-cols-2 gap-3",
    children: [
      _jsxs("div", {
        onClick: () => onOpenGuide("uv"),
        className:
          "rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50 bg-black/35 border-white/15 backdrop-blur-md shadow-xl",
        children: [
          _jsxs("div", {
            className: "flex items-center justify-between mb-1",
            children: [
              _jsxs("span", {
                className: "text-xs text-white/70",
                children: ["\u2600\uFE0F ", t("uv_index", "UV Index")],
              }),
              _jsx("span", { className: "text-[10px] text-white/50", children: "\u2139\uFE0F" }),
            ],
          }),
          _jsx("div", { className: "text-xl font-bold", children: uv }),
          _jsx("span", {
            className: "text-[10px] text-white/60",
            children:
              uv >= 8
                ? t("very_high", "Very High")
                : uv >= 6
                  ? t("high", "High")
                  : t("moderate", "Moderate"),
          }),
        ],
      }),
      _jsxs("div", {
        onClick: () => onOpenGuide("aqi"),
        className:
          "rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50 bg-black/35 border-white/15 backdrop-blur-md shadow-xl",
        children: [
          _jsxs("div", {
            className: "flex items-center justify-between mb-1",
            children: [
              _jsxs("span", {
                className: "text-xs text-white/70",
                children: ["\uD83C\uDF43 ", t("air_quality", "Air Quality")],
              }),
              _jsx("span", { className: "text-[10px] text-white/50", children: "\u2139\uFE0F" }),
            ],
          }),
          _jsx("div", { className: "text-xl font-bold", children: aqi ?? "—" }),
          _jsx("span", {
            className: "text-[10px] text-white/60",
            children:
              aqi !== undefined
                ? aqi <= 50
                  ? t("good", "Good")
                  : aqi <= 100
                    ? t("moderate", "Moderate")
                    : t("unhealthy", "Unhealthy")
                : t("unavailable", "N/A"),
          }),
        ],
      }),
    ],
  });
}
export default CurrentMetricsGrid;
