// src/components/gallery-hooks/useGalleryAI.ts
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { generateWatercolorFn } from "@/lib/aiWatercolor.functions";

interface UseGalleryAIOptions {
  activeCity: string;
  activeDesc: string;
  targetSlotIndex: number;
  showToast: (msg: string) => void;
  handleSaveToSlot: (url: string, title: string, slotIdx: number) => Promise<void>;
  applySelectedWallpaper: (url: string) => Promise<void>;
}

export function useGalleryAI({
  activeCity,
  activeDesc,
  targetSlotIndex,
  showToast,
  handleSaveToSlot,
  applySelectedWallpaper,
}: UseGalleryAIOptions) {
  const { t } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [styleWash, setStyleWash] = useState("fluid luminous");
  const [atmosphere, setAtmosphere] = useState("golden hour");

  const handleGenerateAiScene = useCallback(async () => {
    if (!customPrompt.trim()) {
      showToast(t("enter_prompt", "Please describe a scene to paint!"));
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateWatercolorFn({
        data: {
          userPrompt: `${customPrompt}, ${atmosphere} lighting, ${styleWash} wash watercolor painting, masterpiece`,
          city: activeCity,
          weatherDesc: activeDesc,
        },
      });

      const generatedUrl = result?.imageUrl;

      if (generatedUrl) {
        await handleSaveToSlot(generatedUrl, customPrompt.slice(0, 30), targetSlotIndex);
        await applySelectedWallpaper(generatedUrl);
        showToast(t("ai_paint_success", "AI watercolor painted and applied! 🎨"));
      } else {
        showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
      }
    } catch {
      showToast(t("ai_paint_failed", "Could not paint this scene. Please try another prompt."));
    } finally {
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