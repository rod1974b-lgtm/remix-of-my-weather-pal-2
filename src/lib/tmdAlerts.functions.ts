// src/lib/tmdAlerts.functions.ts
import { createServerFn } from "@tanstack/react-start";
import { translateThaiTmdTitle } from "@/lib/alertTranslations";
import { logWarn } from "@/lib/errorHandling";

export interface TmdAlertItem {
  id: string;
  severity: "warning" | "advisory";
  category: "storm" | "rain" | "wind" | "flood" | "cold" | "heat" | "general" | "earthquake";
  headline: string;
  headlineTh?: string;
  headlineEn?: string;
  headlines?: Record<string, string>;
  tag?: string;
  tagKey?: string;
  source: string;
  timeAgo?: string;
}

export const getTmdAlertsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<TmdAlertItem[]> => {
    try {
      const res = await fetch(
        "https://data.tmd.go.th/api/WeatherWarningNews/v2/?uid=demo&ukey=demokey&format=json",
        {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
          signal: AbortSignal.timeout(4500),
        },
      );
      if (!res.ok) return [];

      /**
       * One warning as TMD actually serves it. Every field is optional because
       * TMD omits different ones depending on the warning type, and every field
       * that can be a string can also arrive as an array of strings.
       */
      type TmdWarning = {
        IssueNo?: string | number;
        TitleEnglish?: string | unknown[];
        TitleThai?: string | unknown[];
      };
      type TmdPayload = {
        Warning?: TmdWarning | TmdWarning[];
        Warnings?: TmdWarning[];
        WarningNews?: TmdWarning[];
      };

      // TMD's JSON shape varies (Warning may be an object or an array, and the
      // key itself moves between Warning / Warnings / WarningNews). Narrowing to
      // these types instead of `any` means a field rename on their side fails
      // here rather than silently downstream.
      const data: TmdPayload = await res.json();
      const rawList: unknown[] = Array.isArray(data.Warning)
        ? data.Warning
        : data.Warning && typeof data.Warning === "object" && Object.keys(data.Warning).length > 0
          ? [data.Warning]
          : Array.isArray(data.Warnings)
            ? data.Warnings
            : Array.isArray(data.WarningNews)
              ? data.WarningNews
              : [];

      const now = Date.now();
      const alerts: TmdAlertItem[] = [];

      for (let idx = 0; idx < Math.min(rawList.length, 3); idx++) {
        const w: TmdWarning =
          rawList[idx] && typeof rawList[idx] === "object" ? (rawList[idx] as TmdWarning) : {};

        // Read a field that may be a string or an array, preferring the first
        // Latin-script entry and falling back to the first string entry.
        const readTitle = (value: string | unknown[] | undefined): string => {
          if (typeof value === "string") return value.trim();
          if (Array.isArray(value)) {
            const latin = value.find((s) => typeof s === "string" && /[a-zA-Z]/.test(s));
            if (typeof latin === "string") return latin;
            const first = value.find((s) => typeof s === "string");
            if (typeof first === "string") return first;
          }
          return "";
        };

        const titleEn = readTitle(w.TitleEnglish);
        const titleTh = readTitle(w.TitleThai);
        const issueNo = w.IssueNo;

        // Generate full 14-language translations for Thai warnings
        const translations = translateThaiTmdTitle(titleTh || titleEn || "ประกาศเตือนภัยสภาพอากาศ");
        const resolvedEn = titleEn ? `TMD Advisory: ${titleEn}` : translations.en;
        const resolvedTh = titleTh ? `ประกาศเตือนภัย: ${titleTh}` : translations.th;

        alerts.push({
          id: `tmd-${issueNo || idx}-${now}`,
          severity: "warning",
          category: "storm",
          tag: "TMD Advisory",
          tagKey: "alert_advisory",
          headline: resolvedEn,
          headlineEn: resolvedEn,
          headlineTh: resolvedTh,
          headlines: {
            ...translations,
            en: resolvedEn,
            th: resolvedTh,
          },
          source: "TMD",
          timeAgo: "Active",
        });
      }

      return alerts;
    } catch (err) {
      logWarn("tmdAlerts:getTmdAlertsFn", "TMD server fetch failed", { error: err });
      return [];
    }
  },
);
