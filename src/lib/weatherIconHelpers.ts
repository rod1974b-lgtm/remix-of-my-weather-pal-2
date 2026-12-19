import { resolveAssetUrl, getPictureSources } from "./cdn";

// Re-export so consumers can import everything from weatherIcons.tsx or
// weatherIconHelpers.ts without reaching into ./cdn themselves.
export { resolveAssetUrl, getPictureSources };

/**
 * This file holds the WMO → icon mapping tables and the pure lookup functions.
 * It exports NO React components so `react-refresh/only-export-components` is happy.
 * The only component export is `WeatherIcon` in `weatherIcons.tsx` which re-exports
 * these functions.
 */

export interface WeatherIconProps {
  code: number;
  isDay?: number | boolean | undefined;
  className?: string;
  size?: number;
}

/**
 * WMO weather code → watercolor icon file mapping.
 * Icons are keyed by day/night; night variants use the same files with "n" prefix.
 * Verified against actual PNG files in /public/icons/watercolor/.
 *
 * FIXED MAPPINGS (Issue 4):
 * - Fog (45,48): Now uses fog/mist icons instead of wind
 * - Drizzle (51-57): Now uses drizzle icon instead of clear sky
 * - Rain (61,63): Now uses light rain icon instead of heavy rain
 * - Heavy rain (65): Night now uses rain night icon instead of scattered clouds
 * - Freezing rain (66,67): Now uses rain icons instead of snow/scattered
 * - Violent showers (82): Night now uses rain night icon instead of scattered clouds
 * - Thunderstorm (95,96,99): Day now uses thunderstorm icon instead of light rain
 * - Overcast (3): Night now uses overcast night icon instead of broken night
 */

export const WMO_TO_ICON_FILE: Record<number, { day: string; night: string }> = {
  // 0: Clear sky
  0: { day: "01d_clear_sky.png", night: "01n_clear_night.png" },
  // 1: Mainly clear
  1: { day: "01d_clear_sky.png", night: "01n_clear_night.png" },
  // 2: Partly cloudy
  2: { day: "02d_few_clouds.png", night: "02n_few_clouds_night.png" },
  // 3: Overcast
  3: { day: "04d_overcast.png", night: "04n_overcast_night.png" },

  // 45, 48: Fog & depositing rime fog - FIXED: use fog/mist icons
  45: { day: "50d_fog.png", night: "50d_mist.png" },
  48: { day: "50d_fog.png", night: "50d_mist.png" },

  // 51, 53, 55: Drizzle (light, moderate, dense) - FIXED: use drizzle icon
  51: { day: "09d_drizzle.png", night: "09n_shower_night.png" },
  53: { day: "09d_drizzle.png", night: "09n_shower_night.png" },
  55: { day: "09d_drizzle.png", night: "09n_shower_night.png" },

  // 56, 57: Freezing drizzle - FIXED: use drizzle icon
  56: { day: "09d_drizzle.png", night: "09n_shower_night.png" },
  57: { day: "09d_drizzle.png", night: "09n_shower_night.png" },

  // 61, 63: Rain (slight, moderate) - FIXED: use light rain icon
  61: { day: "10d_light_rain.png", night: "10n_rain_night.png" },
  63: { day: "10d_light_rain.png", night: "10n_rain_night.png" },
  // 65: Rain (heavy) - FIXED: night uses rain night icon
  65: { day: "10d_heavy_rain.png", night: "10n_rain_night.png" },

  // 66, 67: Freezing rain - FIXED: use rain icons (not snow)
  66: { day: "10d_light_rain.png", night: "10n_rain_night.png" },
  67: { day: "10d_heavy_rain.png", night: "10n_rain_night.png" },

  // 71, 73, 75, 77: Snow fall
  71: { day: "13d_snow.png", night: "13n_snow_night.png" },
  73: { day: "13d_snow.png", night: "13n_snow_night.png" },
  75: { day: "13d_snow.png", night: "13n_snow_night.png" },
  77: { day: "13d_snow.png", night: "13n_snow_night.png" },

  // 80, 81: Rain showers (slight, moderate)
  80: { day: "09d_shower_rain.png", night: "09n_shower_night.png" },
  81: { day: "09d_shower_rain.png", night: "09n_shower_night.png" },
  // 82: Violent rain showers - FIXED: night uses rain night icon
  82: { day: "10d_heavy_rain.png", night: "10n_rain_night.png" },

  // 85, 86: Snow showers
  85: { day: "13d_snow.png", night: "13n_snow_night.png" },
  86: { day: "13d_snow.png", night: "13n_snow_night.png" },

  // 95, 96, 99: Thunderstorms - FIXED: day uses thunderstorm icon
  95: { day: "11d_thunderstorm.png", night: "11n_thunderstorm_night.png" },
  96: { day: "11d_thunderstorm.png", night: "11n_thunderstorm_night.png" },
  99: { day: "11d_thunderstorm.png", night: "11n_thunderstorm_night.png" },
};

export const DEFAULT_FALLBACK_ICON = "04d_overcast.png";

export function getWmoIconPath(wmoCode: number, isDay: number | boolean = 1): string {
  const day = typeof isDay === "boolean" ? isDay : isDay === 1;
  const match = WMO_TO_ICON_FILE[wmoCode] || {
    day: "04d_overcast.png",
    night: "03d_scattered.png",
  };
  const fileName = day ? match.day : match.night;
  // Use CDN-aware URL resolution for optimized formats (AVIF/WebP)
  return resolveAssetUrl(`/icons/watercolor/${fileName}`);
}

export function getWmoIconSources(wmoCode: number, isDay: number | boolean = 1) {
  const day = typeof isDay === "boolean" ? isDay : isDay === 1;
  const match = WMO_TO_ICON_FILE[wmoCode] || {
    day: "04d_overcast.png",
    night: "03d_scattered.png",
  };
  const fileName = day ? match.day : match.night;
  // Use original path for picture sources (getPictureSources will add format params)
  return getPictureSources(`/icons/watercolor/${fileName}`);
}

/**
 * OpenWeatherMap icon code → watercolor icon mapping
 * This is a SEPARATE system from WMO codes (used by Open-Meteo)
 * OWM codes: 01d, 01n, 02d, 02n, 03d, 03n, 04d, 04n, 09d, 09n, 10d, 10n, 11d, 11n, 13d, 13n, 50d, 50n
 *
 * FIXED MAPPINGS (Issue 4):
 * - Thunderstorm (11d/11n): Now uses thunderstorm icons
 * - Snow (13d/13n): Night now uses snow night icon
 * - Rain (10d/10n): Properly mapped
 * - Drizzle (09d/09n): Properly mapped
 * - Fog/Mist/Haze (50d/50n): Now uses fog/mist icons
 * - Overcast (04d/04n): Night uses overcast night icon
 * - Cloudy (02d/02n, 03d/03n): Properly mapped
 */
export function getWeatherIcon(iconCode: string, description?: string): string {
  const code = (iconCode || "01d").toLowerCase().trim();
  const desc = (description || "").toLowerCase();
  const isNight = code.endsWith("n");

  // Description-based overrides (more reliable than code alone)
  if (desc.includes("thunder") || desc.includes("storm")) {
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "11n_thunderstorm_night.png" : "11d_thunderstorm.png"}`,
    );
  }
  if (
    desc.includes("snow") ||
    desc.includes("sleet") ||
    desc.includes("ice") ||
    desc.includes("blizzard")
  ) {
    return resolveAssetUrl(`/icons/watercolor/${isNight ? "13n_snow_night.png" : "13d_snow.png"}`);
  }
  if (desc.includes("heavy rain") || desc.includes("downpour") || desc.includes("violent")) {
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "10n_rain_night.png" : "10d_heavy_rain.png"}`,
    );
  }
  if (desc.includes("rain") || desc.includes("drizzle") || desc.includes("shower")) {
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "09n_shower_night.png" : "09d_shower_rain.png"}`,
    );
  }
  if (desc.includes("fog") || desc.includes("mist") || desc.includes("haze")) {
    return resolveAssetUrl(`/icons/watercolor/${isNight ? "50d_mist.png" : "50d_fog.png"}`);
  }
  if (desc.includes("overcast")) {
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "04n_overcast_night.png" : "04d_overcast.png"}`,
    );
  }
  if (desc.includes("cloud") || desc.includes("partly")) {
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "02n_few_clouds_night.png" : "02d_few_clouds.png"}`,
    );
  }

  // Fallbacks by OpenWeather code pattern
  if (code.startsWith("11"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "11n_thunderstorm_night.png" : "11d_thunderstorm.png"}`,
    );
  if (code.startsWith("13"))
    return resolveAssetUrl(`/icons/watercolor/${isNight ? "13n_snow_night.png" : "13d_snow.png"}`);
  if (code.startsWith("10"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "10n_rain_night.png" : "10d_light_rain.png"}`,
    );
  if (code.startsWith("09"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "09n_shower_night.png" : "09d_shower_rain.png"}`,
    );
  if (code.startsWith("50"))
    return resolveAssetUrl(`/icons/watercolor/${isNight ? "50d_mist.png" : "50d_fog.png"}`);
  if (code.startsWith("04"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "04n_overcast_night.png" : "04d_overcast.png"}`,
    );
  if (code.startsWith("02") || code.startsWith("03"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "03n_scattered_night.png" : "02d_few_clouds.png"}`,
    );
  if (code.startsWith("01"))
    return resolveAssetUrl(
      `/icons/watercolor/${isNight ? "01n_clear_night.png" : "01d_clear_sky.png"}`,
    );

  return resolveAssetUrl(`/icons/watercolor/${isNight ? "03d_scattered.png" : "04d_overcast.png"}`);
}

/**
 * Emoji stand-in for a WMO code, used ONLY when the watercolor image cannot be
 * loaded at all.
 *
 * 2026-12-17: a stale deployed build or a PWA image cache that cached a 404 can
 * make half the guide's condition icons render as the browser's broken-image
 * box. Every icon file ships and every path is wired in source, so the breakage
 * is in the delivery layer — which this app cannot repair from the client. The
 * only thing it CAN do is never show an empty framed rectangle: fall back to the
 * condition's emoji instead, so a missing asset still reads as "partly cloudy"
 * rather than "image failed to load".
 */
export function getWmoFallbackGlyph(wmoCode: number, isDay: number | boolean = 1): string {
  const day = typeof isDay === "boolean" ? isDay : isDay === 1;
  switch (wmoCode) {
    case 0:
    case 1:
      return day ? "☀️" : "🌙";
    case 2:
      return "⛅";
    case 3:
    case 45:
    case 48:
      return wmoCode === 3 ? "☁️" : "🌫️";
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return "🌦️";
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return "🌧️";
    case 71:
    case 73:
    case 75:
    case 77:
      return "❄️";
    case 85:
    case 86:
      return "🌨️";
    case 95:
    case 96:
    case 99:
      return "⛈️";
    default:
      return "🌦️";
  }
}
