import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { cardVariants } from "../lib/cardUtils.mjs";
export function QuickActions({
  onOpenGallery,
  onOpenPostcard,
  onOpenCompare,
  onOpenGuide,
  onOpenSettings,
}) {
  const { t } = useTranslation();
  return _jsxs("div", {
    className: "space-y-2",
    role: "group",
    "aria-label": t("quick_actions_label", "Quick Actions"),
    children: [
      _jsxs("div", {
        className: "grid grid-cols-3 gap-2",
        children: [
          _jsxs("button", {
            type: "button",
            onClick: onOpenGallery,
            className: cardVariants.quickAction("glass-dark"),
            "aria-label": t("art_gallery", "Art Gallery"),
            children: [
              _jsx("span", {
                className: "text-xl mb-0.5",
                "aria-hidden": "true",
                children: "\uD83C\uDFA8",
              }),
              _jsx("span", {
                className: "text-[11px] font-medium truncate w-full text-center",
                children: t("art_gallery", "Art Gallery"),
              }),
            ],
          }),
          _jsxs("button", {
            type: "button",
            onClick: onOpenPostcard,
            className: cardVariants.quickAction("glass-dark"),
            "aria-label": t("postcard", "Weather Postcard"),
            children: [
              _jsx("span", {
                className: "text-xl mb-0.5",
                "aria-hidden": "true",
                children: "\uD83D\uDCEE",
              }),
              _jsx("span", {
                className: "text-[11px] font-medium truncate w-full text-center",
                children: t("postcard", "Postcard"),
              }),
            ],
          }),
          _jsxs("button", {
            type: "button",
            onClick: onOpenCompare,
            className: cardVariants.quickAction("glass-dark"),
            "aria-label": t("compare", "Compare Cities"),
            children: [
              _jsx("span", {
                className: "text-xl mb-0.5",
                "aria-hidden": "true",
                children: "\u2696\uFE0F",
              }),
              _jsx("span", {
                className: "text-[11px] font-medium truncate w-full text-center",
                children: t("compare", "Compare"),
              }),
            ],
          }),
        ],
      }),
      _jsxs("div", {
        className: "grid grid-cols-2 gap-2",
        children: [
          _jsxs("button", {
            type: "button",
            onClick: () => onOpenGuide("conditions"),
            className: cardVariants.quickAction("glass-dark"),
            "aria-label": t("weather_guide", "Weather Guide"),
            children: [
              _jsx("span", {
                className: "text-lg",
                "aria-hidden": "true",
                children: "\uD83D\uDCD6",
              }),
              _jsx("span", {
                className: "text-xs font-medium",
                children: t("weather_guide", "Weather Guide"),
              }),
            ],
          }),
          _jsxs("button", {
            type: "button",
            onClick: onOpenSettings,
            className: cardVariants.quickAction("glass-dark"),
            "aria-label": t("settings", "Settings"),
            children: [
              _jsx("span", {
                className: "text-lg",
                "aria-hidden": "true",
                children: "\u2699\uFE0F",
              }),
              _jsx("span", {
                className: "text-xs font-medium",
                children: t("settings", "Settings"),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export default QuickActions;
