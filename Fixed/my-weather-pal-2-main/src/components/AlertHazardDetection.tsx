// src/components/AlertHazardDetection.tsx
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { resolveOfficialAlertCopy } from "@/lib/alertTranslations";
import type { Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "./WeatherView";
import type { AlertWatcherConfig, DetectedHazard } from "./WeatherAlertTypes";

interface AlertHazardDetectionProps {
  weather: Weather | null;
  unit: WeatherUnit;
  config: AlertWatcherConfig;
  activeAlerts?: TickerAlertItem[];
  lang: string;
}

export function AlertHazardDetection({
  weather,
  unit,
  config,
  activeAlerts,
  lang,
}: AlertHazardDetectionProps) {
  const { t } = useTranslation();

  const detectedHazards = useMemo(() => {
    const list: DetectedHazard[] = [];

    if (!weather?.current) return list;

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
      });
    }

    // 5. Heavy Torrential Rain (WMO 65, 67, 82, or precip > 10mm)
    const isHeavyRainCode = code === 65 || code === 67 || code === 82;
    const isHeavyPrecip = typeof precipitation === "number" && precipitation >= 10;
    if (config.notifyRain && (isHeavyRainCode || isHeavyPrecip)) {
      list.push({
        id: "rain",
        type: "rain",
        severity: "warning",
        icon: "🌧️",
        titleKey: "hazard_rain_title",
        descKey: "hazard_rain_desc",
        adviceKey: "hazard_rain_advice",
        metricValue: precipitation ? `${precipitation.toFixed(1)} mm` : "Heavy",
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
