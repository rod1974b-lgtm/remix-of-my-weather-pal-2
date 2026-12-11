import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
export function ActivityMetrics({ metrics }) {
  return _jsx("div", {
    className: "flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/40 text-[11px]",
    children: metrics.map((m, idx) =>
      _jsxs(
        "span",
        {
          className: `px-2 py-0.5 rounded-md font-medium border ${
            m.positive
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
              : "bg-muted text-muted-foreground border-border/50"
          }`,
          children: [
            _jsxs("span", { className: "opacity-70", children: [m.label, ":"] }),
            " ",
            _jsx("span", { className: "font-semibold", children: m.value }),
          ],
        },
        idx,
      ),
    ),
  });
}
export default ActivityMetrics;
