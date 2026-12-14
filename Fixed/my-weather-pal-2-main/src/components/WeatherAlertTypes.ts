// src/components/WeatherAlertTypes.ts
import type { Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "./WeatherView";
import type { HazardTiming } from "@/lib/hazardTiming";

export interface AlertWatcherConfig {
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  notifyThunderstorm: boolean;
  notifyWind: boolean;
  notifyHeat: boolean;
  notifyCold: boolean;
  notifyRain: boolean;
  notifyAir: boolean;
}

export const DEFAULT_CONFIG: AlertWatcherConfig = {
  soundEnabled: true,
  notificationsEnabled: false,
  notifyThunderstorm: true,
  notifyWind: true,
  notifyHeat: true,
  notifyCold: true,
  notifyRain: true,
  notifyAir: true,
};

export const STORAGE_KEY_CONFIG = "weather:alert_watcher_config";
export const STORAGE_KEY_LAST_NOTIFIED = "weather:alert_watcher_last_sent";

export interface WeatherAlertWatcherProps {
  weather: Weather | null;
  unit: WeatherUnit;
  activeAlerts?: TickerAlertItem[];
  onOpenDetail?: () => void;
  /** City name shown in the watcher summary header. */
  cityName?: string;
  /** Card theme key (B4) so the banners follow the AppMenu Card Style. */
  cardStyle?: "glass-dark" | "glass-deep" | "glass-light" | "glass-vibrant" | "glass-clear";
}

export interface DetectedHazard {
  id: string;
  type: string;
  severity: "warning" | "danger";
  icon: string;
  /** Locale key, verified to exist. Render with t(). */
  titleKey: string;
  /** Locale key, verified to exist. Render with t(). */
  descKey: string;
  /** Locale key, verified to exist. Render with t(). */
  adviceKey: string;
  /**
   * Already-resolved display text for alerts sourced from an external feed
   * (e.g. an authority headline). When one of these is present it takes
   * precedence over the matching key, because the text came from the alerting
   * authority and must not be run through the translator.
   */
  titleText?: string | undefined;
  descText?: string | undefined;
  adviceText?: string | undefined;
  metricValue?: string | undefined;
  /**
   * B3 (2026-12-12): when the hazard is expected, derived from the hourly and
   * daily forecast blocks. See lib/hazardTiming.ts — wind and air are
   * `currentOnly` because the API payload has no forward wind or AQI data, and
   * the banner says "active now" rather than inventing a window.
   */
  timing?: HazardTiming;
}

export interface AlertBannerProps {
  item: DetectedHazard;
  onDismiss: (id: string, e: React.MouseEvent) => void;
  onOpenDetail: () => void;
  onOpenSettings: (e: React.MouseEvent) => void;
}

export interface AlertSettingsDrawerProps {
  config: AlertWatcherConfig;
  onToggle: (key: keyof AlertWatcherConfig) => void;
  onRequestNotificationPermission: () => void;
  onClose: () => void;
}
