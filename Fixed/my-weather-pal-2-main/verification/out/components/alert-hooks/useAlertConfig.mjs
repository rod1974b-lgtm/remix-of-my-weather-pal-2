// src/components/alert-hooks/useAlertConfig.ts
import { useState, useEffect, useCallback } from "react";
import { loadConfig, saveConfig } from "../AlertConfigStorage.mjs";
export function useAlertConfig() {
    const [config, setConfig] = useState(() => loadConfig());
    const toggleConfig = useCallback((key) => {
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
        return () => window.removeEventListener("weather:notifications-enabled", handlePermissionGranted);
    }, []);
    return { config, toggleConfig };
}
