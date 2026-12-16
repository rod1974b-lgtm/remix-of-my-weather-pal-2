// src/components/OutfitRecommendation.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { describe } from "@/lib/weather";
import type { TranslateFn } from "@/lib/weather";

interface OutfitChip {
  icon: string;
  labelKey: string;
  fallback: string;
}

interface OutfitRecommendationData {
  category: string;
  summaryKey: string;
  summaryFallback: string;
  chips: OutfitChip[];
}

function computeOutfitRecommendation(
  tempC: number,
  weatherCode: number,
  isRaining: boolean,
  t: TranslateFn,
): OutfitRecommendationData {
  if (weatherCode >= 95) {
    return {
      category: "storm",
      summaryKey: "outfit_summary_storm",
      summaryFallback:
        "Heavy thunderstorm gear required. Waterproof jacket, boots, avoid umbrella in open spaces.",
      chips: [
        { icon: "🧥", labelKey: "outfit_chip_raincoat", fallback: "Rain Shell" },
        { icon: "🥾", labelKey: "outfit_chip_boots", fallback: "Waterproof Boots" },
        { icon: "⚡", labelKey: "outfit_chip_caution", fallback: "Stay Indoors" },
      ],
    };
  }

  if (isRaining) {
    return {
      category: "rain",
      summaryKey: "outfit_summary_rain",
      summaryFallback:
        "Wet weather conditions. Carry a compact umbrella and wear water-resistant outerwear.",
      chips: [
        { icon: "☂️", labelKey: "outfit_chip_umbrella", fallback: "Compact Umbrella" },
        { icon: "🧥", labelKey: "outfit_chip_light_raincoat", fallback: "Light Rain Jacket" },
        { icon: "👟", labelKey: "outfit_chip_shoes", fallback: "Quick-Dry Shoes" },
      ],
    };
  }

  if (tempC >= 32) {
    return {
      category: "hot",
      summaryKey: "outfit_summary_hot",
      summaryFallback:
        "Extreme heat. Breathable fabrics, UV protection sunglasses, and regular hydration.",
      chips: [
        { icon: "🧢", labelKey: "outfit_chip_hat", fallback: "Sun Hat" },
        { icon: "🕶️", labelKey: "outfit_chip_sunglasses", fallback: "UV Shades" },
        { icon: "🎽", labelKey: "outfit_chip_linen", fallback: "Breathable Linen" },
      ],
    };
  }

  if (tempC >= 24) {
    return {
      category: "warm",
      summaryKey: "outfit_summary_warm",
      summaryFallback:
        "Warm, pleasant weather. Light t-shirt, shorts or light trousers, and sunscreen.",
      chips: [
        { icon: "👕", labelKey: "outfit_chip_tshirt", fallback: "Cotton Tee" },
        { icon: "🩳", labelKey: "outfit_chip_shorts", fallback: "Comfort Shorts" },
        { icon: "🧴", labelKey: "outfit_chip_sunscreen", fallback: "SPF 30+" },
      ],
    };
  }

  if (tempC >= 15) {
    return {
      category: "mild",
      summaryKey: "outfit_summary_mild",
      summaryFallback:
        "Mild temperatures. Comfortable light layer, cardigan, or light windbreaker.",
      chips: [
        { icon: "🧥", labelKey: "outfit_chip_cardigan", fallback: "Light Layer" },
        { icon: "👖", labelKey: "outfit_chip_jeans", fallback: "Denim Jeans" },
        { icon: "👟", labelKey: "outfit_chip_sneakers", fallback: "Walking Shoes" },
      ],
    };
  }

  return {
    category: "cold",
    summaryKey: "outfit_summary_cold",
    summaryFallback: "Chilly weather. Warm insulated jacket, thermal layers, and warm footwear.",
    chips: [
      { icon: "🧥", labelKey: "outfit_chip_jacket", fallback: "Insulated Jacket" },
      { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Warm Scarf" },
      { icon: "🧤", labelKey: "outfit_chip_gloves", fallback: "Fleece Gloves" },
    ],
  };
}

interface OutfitRecommendationProps {
  tempC: number;
  weatherCode: number;
  isRaining: boolean;
}

export function OutfitRecommendation({ tempC, weatherCode, isRaining }: OutfitRecommendationProps) {
  const { t } = useTranslation();
  const outfit = computeOutfitRecommendation(tempC, weatherCode, isRaining, t);

  return (
    <div className="rounded-3xl p-4 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">👔</span>
          <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">
            {t("what_to_wear", "What to Wear")}
          </span>
        </div>
        <span className="text-[11px] text-amber-300 font-medium">
          {t(outfit.category, outfit.category.toUpperCase())}
        </span>
      </div>
      <p className="text-xs text-white/85 mb-3 leading-relaxed">
        {t(outfit.summaryKey, outfit.summaryFallback)}
      </p>
      <div className="flex flex-wrap gap-2">
        {outfit.chips.map((chip) => (
          <div
            key={chip.labelKey}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-white backdrop-blur-md"
          >
            <span>{chip.icon}</span>
            <span className="font-medium">{t(chip.labelKey, chip.fallback)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default OutfitRecommendation;
