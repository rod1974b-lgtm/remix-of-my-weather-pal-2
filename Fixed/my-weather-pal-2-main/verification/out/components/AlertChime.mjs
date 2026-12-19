// src/components/AlertChime.tsx
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
export function useAlertChime(soundEnabled) {
    const { t } = useTranslation();
    const playAlertChime = useCallback(() => {
        if (!soundEnabled || typeof window === "undefined")
            return;
        try {
            const AudioCtx = window.AudioContext ||
                window.webkitAudioContext;
            if (!AudioCtx)
                return;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18); // A5
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.36);
        }
        catch {
            // Audio playback blocked by browser gesture policies
        }
    }, [soundEnabled]);
    return { playAlertChime };
}
export default useAlertChime;
