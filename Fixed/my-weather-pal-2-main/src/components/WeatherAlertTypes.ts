// src/components/WeatherAlertTypes.ts
import type { Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "./WeatherView";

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
