import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function GalleryStudioTab({
  customPrompt,
  setCustomPrompt,
  styleWash,
  setStyleWash,
  atmosphere,
  setAtmosphere,
  isGenerating,
  onGenerate,
}) {
  const { t } = useTranslation();
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      _jsxs("div", {
        className: "p-3.5 rounded-2xl bg-white/10 space-y-1",
        children: [
          _jsxs("h4", {
            className: "text-xs font-bold flex items-center gap-1.5",
            children: [
              _jsx("span", { "aria-hidden": "true", children: "\uD83C\uDFA8" }),
              _jsx("span", { children: t("ai_painter_heading", "AI Watercolor Studio") }),
            ],
          }),
          _jsx("p", {
            className: "text-[11px] text-white/70",
            children: t(
              "ai_painter_desc",
              "Paint custom luminous watercolor wallpapers tailored to {{city}} and current weather conditions.",
              { city: "your city" },
            ),
          }),
        ],
      }),
      _jsxs("div", {
        className: "space-y-3",
        children: [
          _jsxs("div", {
            children: [
              _jsx("label", {
                htmlFor: "scene-prompt",
                className: "text-xs font-bold text-white/80 block mb-1",
                children: t("scene_prompt_label", "Scene Description"),
              }),
              _jsx("textarea", {
                id: "scene-prompt",
                value: customPrompt,
                onChange: (e) => setCustomPrompt(e.target.value),
                placeholder: t(
                  "scene_prompt_placeholder",
                  "e.g. Floating wooden longtail boats in misty dawn light, limestone cliffs in background...",
                ),
                rows: 3,
                className:
                  "w-full rounded-2xl bg-black/40 border border-white/20 p-3 text-xs text-white placeholder-white/40 focus:outline-hidden focus:border-sky-400",
                "aria-describedby": "scene-prompt-hint",
              }),
              _jsx("p", {
                id: "scene-prompt-hint",
                className: "text-[10px] text-white/50 mt-1",
                children: t(
                  "scene_prompt_hint",
                  "Describe the scene you want to paint for your wallpaper",
                ),
              }),
            ],
          }),
          _jsxs("div", {
            className: "grid grid-cols-2 gap-3",
            children: [
              _jsxs("div", {
                children: [
                  _jsx("label", {
                    htmlFor: "style-wash",
                    className: "text-[11px] font-bold text-white/80 block mb-1",
                    children: t("style_wash_label", "Watercolor Style"),
                  }),
                  _jsxs("select", {
                    id: "style-wash",
                    value: styleWash,
                    onChange: (e) => setStyleWash(e.target.value),
                    className:
                      "w-full rounded-xl bg-black/40 border border-white/20 p-2 text-xs text-white",
                    children: [
                      _jsx("option", {
                        value: "fluid luminous",
                        children: t("style_wash_fluid_luminous", "Fluid Luminous Wash"),
                      }),
                      _jsx("option", {
                        value: "vintage muted earthy",
                        children: t("style_wash_vintage_muted", "Vintage Muted Earthy"),
                      }),
                      _jsx("option", {
                        value: "dramatic atmospheric wet-in-wet",
                        children: t("style_wash_dramatic_wet", "Dramatic Wet-in-Wet"),
                      }),
                      _jsx("option", {
                        value: "minimalist Zen sumi-e wash",
                        children: t("style_wash_minimalist_zen", "Minimalist Zen Wash"),
                      }),
                      _jsx("option", {
                        value: "impressionist loose brushwork",
                        children: t("style_wash_impressionist", "Impressionist Loose Brushwork"),
                      }),
                      _jsx("option", {
                        value: "bold expressive color splash",
                        children: t("style_wash_bold_expressive", "Bold Expressive Color Splash"),
                      }),
                      _jsx("option", {
                        value: "soft pastel dreamy",
                        children: t("style_wash_soft_pastel", "Soft Pastel Dreamy"),
                      }),
                      _jsx("option", {
                        value: "ink wash chinese brush",
                        children: t("style_wash_ink_brush", "Ink Wash Chinese Brush"),
                      }),
                      _jsx("option", {
                        value: "realistic detailed architectural",
                        children: t("style_wash_realistic", "Realistic Detailed Architectural"),
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                children: [
                  _jsx("label", {
                    htmlFor: "atmosphere",
                    className: "text-[11px] font-bold text-white/80 block mb-1",
                    children: t("atmosphere_label", "Atmospheric Light"),
                  }),
                  _jsxs("select", {
                    id: "atmosphere",
                    value: atmosphere,
                    onChange: (e) => setAtmosphere(e.target.value),
                    className:
                      "w-full rounded-xl bg-black/40 border border-white/20 p-2 text-xs text-white",
                    children: [
                      _jsx("option", {
                        value: "golden hour sunrise",
                        children: t("atmosphere_golden_hour", "Golden Hour Sunrise"),
                      }),
                      _jsx("option", {
                        value: "misty rainy overcast",
                        children: t("atmosphere_misty_rainy", "Misty Rainy Overcast"),
                      }),
                      _jsx("option", {
                        value: "clear celestial dusk",
                        children: t("atmosphere_clear_celestial", "Clear Celestial Dusk"),
                      }),
                      _jsx("option", {
                        value: "vibrant midday sunburst",
                        children: t("atmosphere_vibrant_midday", "Vibrant Midday Sunburst"),
                      }),
                      _jsx("option", {
                        value: "blue hour twilight",
                        children: t("atmosphere_blue_hour", "Blue Hour Twilight"),
                      }),
                      _jsx("option", {
                        value: "stormy dramatic clouds",
                        children: t("atmosphere_stormy", "Stormy Dramatic Clouds"),
                      }),
                      _jsx("option", {
                        value: "foggy mysterious veil",
                        children: t("atmosphere_foggy", "Foggy Mysterious Veil"),
                      }),
                      _jsx("option", {
                        value: "starry night milky way",
                        children: t("atmosphere_starry_night", "Starry Night Milky Way"),
                      }),
                      _jsx("option", {
                        value: "aurora borealis northern lights",
                        children: t("atmosphere_aurora", "Aurora Borealis Northern Lights"),
                      }),
                      _jsx("option", {
                        value: "soft morning dew",
                        children: t("atmosphere_morning_dew", "Soft Morning Dew"),
                      }),
                      _jsx("option", {
                        value: "warm candlelit evening",
                        children: t("atmosphere_candlelit", "Warm Candlelit Evening"),
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          _jsx("button", {
            type: "button",
            onClick: onGenerate,
            disabled: isGenerating,
            className:
              "w-full py-3 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 text-white font-extrabold text-xs transition cursor-pointer shadow-lg disabled:opacity-50",
            "aria-busy": isGenerating,
            "aria-label": isGenerating
              ? t("painting_scene", "Painting Scene...")
              : t("btn_paint_scene", "Paint Scenic Wallpaper"),
            children: isGenerating
              ? t("painting_scene", "Painting Scene... 🎨")
              : t("btn_paint_scene", "Paint Scenic Wallpaper ✨"),
          }),
        ],
      }),
    ],
  });
}
export default GalleryStudioTab;
