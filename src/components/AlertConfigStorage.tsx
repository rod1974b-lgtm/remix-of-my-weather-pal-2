// src/components/AlertConfigStorage.tsx
import { safeSetItem, safeGetItem } from "@/lib/storage";
import {
  DEFAULT_CONFIG,
  STORAGE_KEY_CONFIG,
  STORAGE_KEY_LAST_NOTIFIED,
  type AlertWatcherConfig,
} from "./WeatherAlertTypes";

export function loadConfig(): AlertWatcherConfig {
  try {
    const saved = safeGetItem<AlertWatcherConfig>(STORAGE_KEY_CONFIG);
    return saved ? { ...DEFAULT_CONFIG, ...saved } : DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AlertWatcherConfig): void {
  safeSetItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
}

export function getLastNotified(): number {
  try {
    return Number(safeGetItem(STORAGE_KEY_LAST_NOTIFIED) || 0);
  } catch {
    return 0;
  }
}

export function setLastNotified(timestamp: number): void {
  safeSetItem(STORAGE_KEY_LAST_NOTIFIED, timestamp.toString());
}
