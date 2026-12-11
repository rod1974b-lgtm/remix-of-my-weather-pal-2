import { jsx as _jsx } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function ActivityTabs({ activeTab, onTabChange }) {
  const { t } = useTranslation();
  return _jsx("div", {
    className:
      "inline-flex items-center rounded-xl bg-muted/60 p-0.5 border border-border/50 text-xs self-start sm:self-auto",
    children: ["all", "fitness", "household", "leisure"].map((tab) => {
      const labelKey = `tab_${tab}`;
      const label = t(labelKey);
      const isActive = activeTab === tab;
      return _jsx(
        "button",
        {
          type: "button",
          onClick: () => onTabChange(tab),
          className: `px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
            isActive
              ? "bg-background text-foreground shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground"
          }`,
          children: label,
        },
        tab,
      );
    }),
  });
}
export default ActivityTabs;
