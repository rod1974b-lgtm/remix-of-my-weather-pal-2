// src/components/gallery-hooks/useGalleryAI.ts
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { generateWatercolorFn } from "../../lib/aiWatercolor.functions.mjs";
import { AI_GENERATE_COOLDOWN_MS, AI_GENERATE_THROTTLE_KEY, MAX_USER_PROMPT_CHARS, codePointLength, tryAcquireThrottle, } from "../../lib/inputGuards.mjs";
export function useGalleryAI({ activeCity, activeDesc, targetSlotIndex, showToast, handleSaveToSlot, applySelectedWallpaper, }) {
    const { t } = useTranslation();
    const [isGenerating, setIsGenerating] = useState(false);
    const [customPrompt, setCustomPrompt] = useState("");
    const [styleWash, setStyleWash] = useState("fluid luminous");
    // Must be one of the <option value="..."> strings in GalleryStudioTab, or React
    // renders a controlled <select> whose value matches nothing: the browser then
    // displays the FIRST option ("Golden Hour Sunrise") while the state says
    // "golden hour". Measured 2026-12-12 in
    // Fixed/verification/group-c/group-c-baseline.check.mjs — select.value came out as
    // "golden hour sunrise" with state "golden hour". The user picked nothing, yet the
    // first generation used a different lighting string than the one on screen.
    const [atmosphere, setAtmosphere] = useState("golden hour sunrise");
    const handleGenerateAiScene = useCallback(async () => {
        if (!customPrompt.trim()) {
            showToast(t("enter_prompt", "Please describe a scene to paint!"));
            return;
        }
        // The server validator (src/lib/aiWatercolor.functions.ts) enforces the same
        // cap. Checking it here too means the user gets a specific message immediately
        // instead of a generic "could not paint", and the request never leaves the
        // device at all. Checked BEFORE the throttle so a too-long prompt does not
        // consume a generation slot.
        const userPrompt = `${customPrompt}, ${atmosphere} lighting, ${styleWash} wash watercolor painting, masterpiece`;
        if (codePointLength(userPrompt) > MAX_USER_PROMPT_CHARS) {
            showToast(t("ai_prompt_too_long", "Your scene description is too long. Please shorten it."));
            return;
        }
        // Every accepted call spends the owner's paid AI-gateway quota, so the client
        // refuses rapid repeats itself. tryAcquireThrottle records the attempt, so a
        // double-click cannot fire two requests. It is recorded even when the request
        // later fails, because a failed call still reached the paid endpoint.
        const slot = tryAcquireThrottle({
            key: AI_GENERATE_THROTTLE_KEY,
            cooldownMs: AI_GENERATE_COOLDOWN_MS,
        });
        if (!slot.allowed) {
            showToast(t("ai_generate_wait", "Please wait a few seconds before painting again."));
            return;
        }
        setIsGenerating(true);
        try {
            const result = await generateWatercolorFn({
                data: {
                    userPrompt,
                    city: activeCity,
                    weatherDesc: activeDesc,
                },
            });
            const generatedUrl = result?.imageUrl;
            if (generatedUrl) {
                await handleSaveToSlot(generatedUrl, customPrompt.slice(0, 30), targetSlotIndex);
                await applySelectedWallpaper(generatedUrl);
                showToast(t("ai_paint_success", "AI watercolor painted and applied! 🎨"));
            }
            else {
                showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
            }
        }
        catch {
            showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
        }
        finally {
            setIsGenerating(false);
        }
    }, [
        customPrompt,
        atmosphere,
        styleWash,
        activeCity,
        activeDesc,
        targetSlotIndex,
        showToast,
        t,
        handleSaveToSlot,
        applySelectedWallpaper,
    ]);
    return {
        isGenerating,
        customPrompt,
        setCustomPrompt,
        styleWash,
        setStyleWash,
        atmosphere,
        setAtmosphere,
        handleGenerateAiScene,
    };
}
