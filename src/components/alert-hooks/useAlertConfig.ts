// src/components/alert-hooks/useAlertConfig.ts
import { useState, useEffect, useCallback } from "react";
import { loadConfig, saveConfig } from "@/components/AlertConfigStorage";
import type { AlertWatcherConfig } from "@/components/WeatherAlertTypes";

export function useAlertConfig() {
  const [config, setConfig] = useState<AlertWatcherConfig>(() => loadConfig());

  const toggleConfig = useCallback((key: keyof AlertWatcherConfig) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveConfig(next);
      return next;
    });
  }, []);

  // Handle notification permission granted event
  useEffect(() => {
    const handlePermissionGranted = () => {
      setConfig((prev) => {
        const next = { ...prev, notificationsEnabled: true };
        saveConfig(next);
        return next;
      });
    };
    window.addEventListener("weather:notifications-enabled", handlePermissionGranted);
    return () =>
      window.removeEventListener("weather:notifications-enabled", handlePermissionGranted);
  }, []);

  return { config, toggleConfig };
}
