// src/components/GalleryStudioTab.tsx
import React from "react";
import { useTranslation } from "react-i18next";

interface GalleryStudioTabProps {
  customPrompt: string;
  setCustomPrompt: (prompt: string) => void;
  styleWash: string;
  setStyleWash: (style: string) => void;
  atmosphere: string;
  setAtmosphere: (atmosphere: string) => void;
  isGenerating: boolean;
  onGenerate: () => void;
}

export function GalleryStudioTab({
  customPrompt,
  setCustomPrompt,
  styleWash,
  setStyleWash,
  atmosphere,
  setAtmosphere,
  isGenerating,
  onGenerate,
}: GalleryStudioTabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-white/10 space-y-1">
        <h4 className="text-xs font-bold flex items-center gap-1.5">
          <span aria-hidden="true">🎨</span>
          <span>{t("ai_painter_heading", "AI Watercolor Studio")}</span>
        </h4>
        <p className="text-[11px] text-white/70">
          {t(
            "ai_painter_desc",
            "Paint custom luminous watercolor wallpapers tailored to {{city}} and current weather conditions.",
            { city: "your city" },
          )}
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="scene-prompt" className="text-xs font-bold text-white/80 block mb-1">
            {t("scene_prompt_label", "Scene Description")}
          </label>
          <textarea
            id="scene-prompt"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={t(
              "scene_prompt_placeholder",
              "e.g. Floating wooden longtail boats in misty dawn light, limestone cliffs in background...",
            )}
            rows={3}
            className="w-full rounded-2xl bg-black/40 border border-white/20 p-3 text-xs text-white placeholder-white/40 focus:outline-hidden focus:border-sky-400"
            aria-describedby="scene-prompt-hint"
          />
          <p id="scene-prompt-hint" className="text-[10px] text-white/50 mt-1">
            {t("scene_prompt_hint", "Describe the scene you want to paint for your wallpaper")}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="style-wash" className="text-[11px] font-bold text-white/80 block mb-1">
              {t("style_wash_label", "Watercolor Style")}
            </label>
            <select
              id="style-wash"
              value={styleWash}
              onChange={(e) => setStyleWash(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/20 p-2 text-xs text-white"
            >
              <option value="fluid luminous">
                {t("style_wash_fluid_luminous", "Fluid Luminous Wash")}
              </option>
              <option value="vintage muted earthy">
                {t("style_wash_vintage_muted", "Vintage Muted Earthy")}
              </option>
              <option value="dramatic atmospheric wet-in-wet">
                {t("style_wash_dramatic_wet", "Dramatic Wet-in-Wet")}
              </option>
              <option value="minimalist Zen sumi-e wash">
                {t("style_wash_minimalist_zen", "Minimalist Zen Wash")}
              </option>
              <option value="impressionist loose brushwork">
                {t("style_wash_impressionist", "Impressionist Loose Brushwork")}
              </option>
              <option value="bold expressive color splash">
                {t("style_wash_bold_expressive", "Bold Expressive Color Splash")}
              </option>
              <option value="soft pastel dreamy">
                {t("style_wash_soft_pastel", "Soft Pastel Dreamy")}
              </option>
              <option value="ink wash chinese brush">
                {t("style_wash_ink_brush", "Ink Wash Chinese Brush")}
              </option>
              <option value="realistic detailed architectural">
                {t("style_wash_realistic", "Realistic Detailed Architectural")}
              </option>
            </select>
          </div>

          <div>
            <label htmlFor="atmosphere" className="text-[11px] font-bold text-white/80 block mb-1">
              {t("atmosphere_label", "Atmospheric Light")}
            </label>
            <select
              id="atmosphere"
              value={atmosphere}
              onChange={(e) => setAtmosphere(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/20 p-2 text-xs text-white"
            >
              <option value="golden hour sunrise">
                {t("atmosphere_golden_hour", "Golden Hour Sunrise")}
              </option>
              <option value="misty rainy overcast">
                {t("atmosphere_misty_rainy", "Misty Rainy Overcast")}
              </option>
              <option value="clear celestial dusk">
                {t("atmosphere_clear_celestial", "Clear Celestial Dusk")}
              </option>
              <option value="vibrant midday sunburst">
                {t("atmosphere_vibrant_midday", "Vibrant Midday Sunburst")}
              </option>
              <option value="blue hour twilight">
                {t("atmosphere_blue_hour", "Blue Hour Twilight")}
              </option>
              <option value="stormy dramatic clouds">
                {t("atmosphere_stormy", "Stormy Dramatic Clouds")}
              </option>
              <option value="foggy mysterious veil">
                {t("atmosphere_foggy", "Foggy Mysterious Veil")}
              </option>
              <option value="starry night milky way">
                {t("atmosphere_starry_night", "Starry Night Milky Way")}
              </option>
              <option value="aurora borealis northern lights">
                {t("atmosphere_aurora", "Aurora Borealis Northern Lights")}
              </option>
              <option value="soft morning dew">
                {t("atmosphere_morning_dew", "Soft Morning Dew")}
              </option>
              <option value="warm candlelit evening">
                {t("atmosphere_candlelit", "Warm Candlelit Evening")}
              </option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 text-white font-extrabold text-xs transition cursor-pointer shadow-lg disabled:opacity-50"
          aria-busy={isGenerating}
          aria-label={
            isGenerating
              ? t("painting_scene", "Painting Scene...")
              : t("btn_paint_scene", "Paint Scenic Wallpaper")
          }
        >
          {isGenerating
            ? t("painting_scene", "Painting Scene... 🎨")
            : t("btn_paint_scene", "Paint Scenic Wallpaper ✨")}
        </button>
      </div>
    </div>
  );
}

export default GalleryStudioTab;
