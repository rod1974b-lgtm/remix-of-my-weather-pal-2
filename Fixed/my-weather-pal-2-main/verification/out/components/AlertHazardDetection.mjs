// src/components/AlertHazardDetection.tsx
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { resolveOfficialAlertCopy } from "../lib/alertTranslations.mjs";
import { airTiming, coldTiming, heatTiming, rainTiming, thunderstormTiming, windTiming, } from "../lib/hazardTiming.mjs";
export function AlertHazardDetection({ weather, unit, config, activeAlerts, lang, }) {
    const { t } = useTranslation();
    const detectedHazards = useMemo(() => {
        const list = [];
        if (!weather?.current)
            return list;
        const { temp, code, wind_speed, feels, aqi, pm25, precipitation } = weather.current;
        // 1. Thunderstorms & Lightning (WMO 95, 96, 99)
        if (config.notifyThunderstorm && (code === 95 || code === 96 || code === 99)) {
            list.push({
                id: "thunderstorm",
                type: "thunderstorm",
                severity: "danger",
                icon: "⚡",
                titleKey: "hazard_thunderstorm_title",
                descKey: "hazard_thunderstorm_desc",
                adviceKey: "hazard_thunderstorm_advice",
                metricValue: "WMO " + code,
                // B3: which of the next 24 hourly readings are storm hours, so the
                // banner can say when, not only what.
                timing: thunderstormTiming(weather),
            });
        }
        // 2. High Gale Winds (> 45 km/h or > 28 mph)
        const windThreshold = unit === "imperial" ? 28 : 45;
        if (config.notifyWind && wind_speed >= windThreshold) {
            list.push({
                id: "wind",
                type: "wind",
                severity: wind_speed >= windThreshold * 1.4 ? "danger" : "warning",
                icon: "💨",
                titleKey: "hazard_wind_title",
                descKey: "hazard_wind_desc",
                adviceKey: "hazard_wind_advice",
                metricValue: `${Math.round(wind_speed)} ${unit === "imperial" ? "mph" : "km/h"}`,
                // currentOnly on purpose: the hourly request in lib/weather.ts does not
                // ask for wind_speed, so there is no forward gust window to report.
                timing: windTiming(),
            });
        }
        // 3. Extreme Heat (Feels-like >= 38°C / 100°F)
        const effectiveTemp = feels ?? temp;
        const heatThreshold = unit === "imperial" ? 100 : 38;
        if (config.notifyHeat && effectiveTemp != null && effectiveTemp >= heatThreshold) {
            list.push({
                id: "heat",
                type: "heat",
                severity: effectiveTemp >= heatThreshold + 4 ? "danger" : "warning",
                icon: "🔥",
                titleKey: "hazard_heat_title",
                descKey: "hazard_heat_desc",
                adviceKey: "hazard_heat_advice",
                metricValue: `${Math.round(effectiveTemp)}°`,
                timing: heatTiming(weather, unit),
            });
        }
        // 4. Freezing Cold (Temp <= 0°C / 32°F)
        const coldThreshold = unit === "imperial" ? 32 : 0;
        if (config.notifyCold && temp != null && temp <= coldThreshold) {
            list.push({
                id: "cold",
                type: "cold",
                severity: temp <= (unit === "imperial" ? 15 : -10) ? "danger" : "warning",
                icon: "❄️",
                titleKey: "hazard_cold_title",
                descKey: "hazard_cold_desc",
                adviceKey: "hazard_cold_advice",
                metricValue: `${Math.round(temp)}°`,
                timing: coldTiming(weather, unit),
            });
        }
        // 5. Heavy Torrential Rain (WMO 65, 67, 82, or precip >= 10 mm)
        //
        // UNIT-CORRECTED 2026-12-08. This compared `precipitation >= 10` no matter what
        // unit the payload arrived in, but src/lib/weather.ts requests the value in the
        // ACTIVE unit (`precipitation_unit=inch` for imperial - see weather.ts:538/:545).
        // 10 inches is ~254 mm/h, so for an imperial user this branch could effectively
        // never fire while the label printed those same inches as "mm". A Thai user who
        // switches to °F was silently losing exactly the flood warning this app is for.
        //
        // Fix: normalise to millimetres once, compare against the metric threshold, and
        // print the number in the unit the user actually chose.
        const RAIN_THRESHOLD_MM = 10;
        const precipMm = typeof precipitation === "number"
            ? unit === "imperial"
                ? precipitation * 25.4 // inches -> mm
                : precipitation
            : null;
        const isHeavyRainCode = code === 65 || code === 67 || code === 82;
        const isHeavyPrecip = precipMm !== null && precipMm >= RAIN_THRESHOLD_MM;
        if (config.notifyRain && (isHeavyRainCode || isHeavyPrecip)) {
            list.push({
                id: "rain",
                type: "rain",
                severity: "warning",
                icon: "🌧️",
                titleKey: "hazard_rain_title",
                descKey: "hazard_rain_desc",
                adviceKey: "hazard_rain_advice",
                metricValue: precipitation != null
                    ? `${precipitation.toFixed(1)} ${unit === "imperial" ? "in" : "mm"}`
                    : "Heavy",
                timing: rainTiming(weather),
            });
        }
        // 6. Hazardous Air Quality (AQI > 150 or PM2.5 > 55 µg/m³)
        const isUnhealthyAir = (aqi && aqi > 150) || (pm25 && pm25 > 55);
        if (config.notifyAir && isUnhealthyAir) {
            list.push({
                id: "air",
                type: "air",
                severity: (aqi && aqi > 200) || (pm25 && pm25 > 150) ? "danger" : "warning",
                icon: "😷",
                titleKey: "hazard_air_title",
                descKey: "hazard_air_desc",
                adviceKey: "hazard_air_advice",
                metricValue: aqi ? `AQI ${aqi}` : pm25 ? `${Math.round(pm25)} µg/m³` : undefined,
                // currentOnly: no forward AQI in the payload, only the current reading.
                timing: airTiming(),
            });
        }
        // 7. Official National Alerts passed via activeAlerts
        if (activeAlerts && activeAlerts.length > 0) {
            activeAlerts.slice(0, 3).forEach((alert, idx) => {
                // tagKey/details arrive from an external feed and are not guaranteed to
                // be locale keys. resolveOfficialAlertCopy verifies each one and returns
                // the authority's headline as display text so it is never re-translated
                // and a missing key can never render verbatim.
                const copy = resolveOfficialAlertCopy(alert, lang);
                list.push({
                    id: `official-${alert.id || idx}`,
                    type: "official",
                    severity: "danger",
                    icon: "🚨",
                    titleKey: copy.titleKey,
                    descKey: copy.descKey,
                    adviceKey: copy.adviceKey,
                    ...(copy.descText !== undefined ? { descText: copy.descText } : {}),
                    ...(copy.adviceText !== undefined ? { adviceText: copy.adviceText } : {}),
                    metricValue: alert.area || alert.source || t("official_alert_badge", "Official Alert"),
                });
            });
        }
        return list;
    }, [weather, unit, config, activeAlerts, lang, t]);
    return { detectedHazards };
}
export default AlertHazardDetection;
