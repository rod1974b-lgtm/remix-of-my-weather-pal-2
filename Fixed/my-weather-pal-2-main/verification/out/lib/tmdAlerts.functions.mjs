// src/lib/tmdAlerts.functions.ts
import { createServerFn } from "@tanstack/react-start";
import { translateThaiTmdTitle } from "./alertTranslations.mjs";
import { logWarn } from "./errorHandling.mjs";
export const getTmdAlertsFn = createServerFn({ method: "GET" }).handler(async () => {
    try {
        const res = await fetch("https://data.tmd.go.th/api/WeatherWarningNews/v2/?uid=demo&ukey=demokey&format=json", {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
            signal: AbortSignal.timeout(4500),
        });
        if (!res.ok)
            return [];
        // TMD's JSON shape varies (Warning may be an object or an array, and the
        // key itself moves between Warning / Warnings / WarningNews). Narrowing to
        // these types instead of `any` means a field rename on their side fails
        // here rather than silently downstream.
        const data = await res.json();
        const rawList = Array.isArray(data.Warning)
            ? data.Warning
            : data.Warning && typeof data.Warning === "object" && Object.keys(data.Warning).length > 0
                ? [data.Warning]
                : Array.isArray(data.Warnings)
                    ? data.Warnings
                    : Array.isArray(data.WarningNews)
                        ? data.WarningNews
                        : [];
        const now = Date.now();
        const alerts = [];
        for (let idx = 0; idx < Math.min(rawList.length, 3); idx++) {
            const w = rawList[idx] && typeof rawList[idx] === "object" ? rawList[idx] : {};
            // Read a field that may be a string or an array, preferring the first
            // Latin-script entry and falling back to the first string entry.
            const readTitle = (value) => {
                if (typeof value === "string")
                    return value.trim();
                if (Array.isArray(value)) {
                    const latin = value.find((s) => typeof s === "string" && /[a-zA-Z]/.test(s));
                    if (typeof latin === "string")
                        return latin;
                    const first = value.find((s) => typeof s === "string");
                    if (typeof first === "string")
                        return first;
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
    }
    catch (err) {
        logWarn("tmdAlerts:getTmdAlertsFn", "TMD server fetch failed", { error: err });
        return [];
    }
});
