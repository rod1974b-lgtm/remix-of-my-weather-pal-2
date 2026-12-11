import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ActivityBadge } from "./ActivityBadge.mjs";
import { ActivityMetrics } from "./ActivityMetrics.mjs";
export function ActivityCard({ item }) {
  return _jsxs("div", {
    className:
      "p-3.5 rounded-xl bg-background/60 border border-border/60 hover:border-border transition flex flex-col justify-between gap-2.5",
    children: [
      _jsxs("div", {
        children: [
          _jsxs("div", {
            className: "flex items-center justify-between gap-2",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2",
                children: [
                  _jsx("span", {
                    className: "text-2xl p-1.5 rounded-lg bg-muted/40 border border-border/40",
                    children: item.icon,
                  }),
                  _jsx("span", {
                    className: "font-semibold text-sm text-foreground",
                    children: item.name,
                  }),
                ],
              }),
              _jsx(ActivityBadge, { level: item.level }),
            ],
          }),
          _jsx("p", {
            className: "text-xs text-muted-foreground mt-2 leading-relaxed",
            children: item.summary,
          }),
        ],
      }),
      _jsx(ActivityMetrics, { metrics: item.metrics }),
    ],
  });
}
export default ActivityCard;
