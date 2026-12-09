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

type WeatherCondition =
  | "storm"
  | "heavy_rain"
  | "rain"
  | "drizzle"
  | "snow"
  | "heavy_snow"
  | "fog"
  | "wind"
  | "hot"
  | "warm"
  | "mild"
  | "cool"
  | "cold"
  | "freezing";

/**
 * Wind speeds at or above this are treated as windy, whatever the sky is doing.
 * km/h, matching the threshold the alert watcher uses for its own wind warning
 * (AlertHazardDetection: 45 km/h / 28 mph), but lower, because clothing responds
 * to a breeze that would not be worth an alert.
 */
const WINDY_KMH = 40;

function getWeatherCondition(
  weatherCode: number,
  isRaining: boolean,
  tempC: number,
  windKmh: number,
): WeatherCondition {
  if (weatherCode >= 95) return "storm";

  // Snow conditions
  if (weatherCode >= 71 && weatherCode <= 77) {
    return weatherCode >= 75 ? "heavy_snow" : "snow";
  }

  // Fog
  if (weatherCode === 45 || weatherCode === 48) return "fog";

  // Rain conditions
  if (isRaining) {
    if (weatherCode >= 61 && weatherCode <= 67) return "heavy_rain";
    if (weatherCode >= 80 && weatherCode <= 82) return "heavy_rain";
    if (weatherCode >= 51 && weatherCode <= 57) return "drizzle";
    return "rain";
  }

  // Cloud cover (WMO 2 partly cloudy, 3 overcast) is not a wind signal, so it no
  // longer returns "wind". This branch used to sit above every temperature check
  // and treat cloudy as a proxy for windy, which let the weakest signal in the
  // list beat the strongest one: a 38 °C overcast afternoon rendered the wind
  // outfit (windbreaker, beanie, fitted pants) instead of sun protection.
  //
  // "wind" is still reachable - from windKmh, which is the actual measurement.
  // Note the root tree (the one Lovable builds) has no cloud→wind branch at all,
  // so this closes drift introduced in the Fixed tree rather than changing what
  // users currently see.
  if (windKmh >= WINDY_KMH) return "wind";

  // Temperature-based conditions
  if (tempC >= 35) return "hot";
  if (tempC >= 27) return "warm";
  if (tempC >= 20) return "mild";
  if (tempC >= 12) return "cool";
  if (tempC >= 5) return "cold";
  if (tempC >= 0) return "cold";
  return "freezing";
}

function computeOutfitRecommendation(
  tempC: number,
  weatherCode: number,
  isRaining: boolean,
  windKmh: number,
  t: TranslateFn,
): OutfitRecommendationData {
  const condition = getWeatherCondition(weatherCode, isRaining, tempC, windKmh);

  switch (condition) {
    case "storm":
      return {
        category: "storm",
        summaryKey: "outfit_summary_storm",
        summaryFallback:
          "Severe thunderstorm! Seek shelter immediately. Waterproof gear essential, avoid open areas.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_raincoat", fallback: "Rain Shell" },
          { icon: "🥾", labelKey: "outfit_chip_boots", fallback: "Waterproof Boots" },
          { icon: "⚡", labelKey: "outfit_chip_caution", fallback: "Stay Indoors" },
          { icon: "🏠", labelKey: "outfit_chip_shelter", fallback: "Find Shelter" },
        ],
      };

    case "heavy_rain":
      return {
        category: "heavy_rain",
        summaryKey: "outfit_summary_heavy_rain",
        summaryFallback:
          "Heavy downpour expected. Full waterproof gear, waterproof footwear, and covered paths recommended.",
        chips: [
          { icon: "☂️", labelKey: "outfit_chip_umbrella", fallback: "Large Umbrella" },
          { icon: "🧥", labelKey: "outfit_chip_heavy_raincoat", fallback: "Heavy Rain Jacket" },
          { icon: "👢", labelKey: "outfit_chip_waterproof_boots", fallback: "Waterproof Boots" },
          { icon: "🎒", labelKey: "outfit_chip_dry_bag", fallback: "Dry Bag" },
        ],
      };

    case "rain":
      return {
        category: "rain",
        summaryKey: "outfit_summary_rain",
        summaryFallback:
          "Steady rain conditions. Carry a compact umbrella and wear water-resistant outerwear.",
        chips: [
          { icon: "☂️", labelKey: "outfit_chip_umbrella", fallback: "Compact Umbrella" },
          { icon: "🧥", labelKey: "outfit_chip_light_raincoat", fallback: "Light Rain Jacket" },
          { icon: "👟", labelKey: "outfit_chip_quick_dry_shoes", fallback: "Quick-Dry Shoes" },
          { icon: "🧦", labelKey: "outfit_chip_wool_socks", fallback: "Wool Socks" },
        ],
      };

    case "drizzle":
      return {
        category: "drizzle",
        summaryKey: "outfit_summary_drizzle",
        summaryFallback:
          "Light drizzle. A water-resistant layer and hood will keep you comfortable.",
        chips: [
          { icon: "🧢", labelKey: "outfit_chip_cap", fallback: "Baseball Cap" },
          { icon: "🧥", labelKey: "outfit_chip_windbreaker", fallback: "Windbreaker" },
          { icon: "👟", labelKey: "outfit_chip_sneakers", fallback: "Sneakers" },
        ],
      };

    case "heavy_snow":
      return {
        category: "heavy_snow",
        summaryKey: "outfit_summary_heavy_snow",
        summaryFallback:
          "Heavy snowfall! Insulated waterproof boots, thermal layers, and winter accessories essential.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_parka", fallback: "Insulated Parka" },
          { icon: "👢", labelKey: "outfit_chip_snow_boots", fallback: "Snow Boots" },
          { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Warm Scarf" },
          { icon: "🧤", labelKey: "outfit_chip_gloves", fallback: "Insulated Gloves" },
          { icon: "🧦", labelKey: "outfit_chip_thermal_socks", fallback: "Thermal Socks" },
        ],
      };

    case "snow":
      return {
        category: "snow",
        summaryKey: "outfit_summary_snow",
        summaryFallback:
          "Snowy conditions. Waterproof boots, warm layers, and traction for slippery surfaces.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_winter_coat", fallback: "Winter Coat" },
          { icon: "👢", labelKey: "outfit_chip_waterproof_boots", fallback: "Waterproof Boots" },
          { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Scarf" },
          { icon: "🧤", labelKey: "outfit_chip_gloves", fallback: "Gloves" },
          { icon: "🧦", labelKey: "outfit_chip_warm_socks", fallback: "Warm Socks" },
        ],
      };

    case "fog":
      return {
        category: "fog",
        summaryKey: "outfit_summary_fog",
        summaryFallback:
          "Foggy with reduced visibility. Light layers with reflective elements and good footwear.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_light_jacket", fallback: "Light Jacket" },
          { icon: "👖", labelKey: "outfit_chip_jeans", fallback: "Jeans" },
          { icon: "👟", labelKey: "outfit_chip_walking_shoes", fallback: "Walking Shoes" },
          { icon: "🦺", labelKey: "outfit_chip_reflective", fallback: "Reflective Vest" },
        ],
      };

    case "wind":
      return {
        category: "wind",
        summaryKey: "outfit_summary_wind",
        summaryFallback:
          "Windy conditions. Wind-resistant outer layer, secure hats, and avoid loose fabrics.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_windbreaker", fallback: "Windbreaker" },
          { icon: "🧢", labelKey: "outfit_chip_beanie", fallback: "Snug Beanie" },
          { icon: "👖", labelKey: "outfit_chip_pants", fallback: "Fitted Pants" },
          { icon: "🕶️", labelKey: "outfit_chip_sunglasses", fallback: "Sunglasses" },
        ],
      };

    case "hot":
      return {
        category: "hot",
        summaryKey: "outfit_summary_hot",
        summaryFallback:
          "Extreme heat warning! Minimal breathable clothing, maximum sun protection, and constant hydration.",
        chips: [
          { icon: "🧢", labelKey: "outfit_chip_wide_hat", fallback: "Wide-Brim Hat" },
          { icon: "🕶️", labelKey: "outfit_chip_uv_sunglasses", fallback: "UV400 Sunglasses" },
          { icon: "👕", labelKey: "outfit_chip_linen_shirt", fallback: "Linen Shirt" },
          { icon: "🩳", labelKey: "outfit_chip_shorts", fallback: "Light Shorts" },
          { icon: "🧴", labelKey: "outfit_chip_spf50", fallback: "SPF 50+" },
          { icon: "💧", labelKey: "outfit_chip_water_bottle", fallback: "Water Bottle" },
        ],
      };

    case "warm":
      return {
        category: "warm",
        summaryKey: "outfit_summary_warm",
        summaryFallback:
          "Warm and pleasant. Light fabrics, sun protection, and comfortable footwear for all-day wear.",
        chips: [
          { icon: "👕", labelKey: "outfit_chip_tshirt", fallback: "Cotton T-Shirt" },
          { icon: "🩳", labelKey: "outfit_chip_shorts", fallback: "Shorts" },
          { icon: "👗", labelKey: "outfit_chip_summer_dress", fallback: "Summer Dress" },
          { icon: "🕶️", labelKey: "outfit_chip_sunglasses", fallback: "Sunglasses" },
          { icon: "🧴", labelKey: "outfit_chip_sunscreen", fallback: "SPF 30+" },
          { icon: "👟", labelKey: "outfit_chip_breathable_shoes", fallback: "Breathable Shoes" },
        ],
      };

    case "mild":
      return {
        category: "mild",
        summaryKey: "outfit_summary_mild",
        summaryFallback:
          "Mild temperatures. Versatile layers work best - easy to add or remove as needed.",
        chips: [
          { icon: "👕", labelKey: "outfit_chip_long_sleeve", fallback: "Long Sleeve Tee" },
          { icon: "🧥", labelKey: "outfit_chip_light_cardigan", fallback: "Light Cardigan" },
          { icon: "👖", labelKey: "outfit_chip_chinos", fallback: "Chinos" },
          { icon: "👟", labelKey: "outfit_chip_sneakers", fallback: "Sneakers" },
          { icon: "🧣", labelKey: "outfit_chip_light_scarf", fallback: "Light Scarf" },
        ],
      };

    case "cool":
      return {
        category: "cool",
        summaryKey: "outfit_summary_cool",
        summaryFallback:
          "Cool weather. Medium-weight layers, closed shoes, and a warm mid-layer recommended.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_sweater", fallback: "Sweater" },
          { icon: "🧥", labelKey: "outfit_chip_fleece", fallback: "Fleece Jacket" },
          { icon: "👖", labelKey: "outfit_chip_jeans", fallback: "Jeans" },
          { icon: "👢", labelKey: "outfit_chip_boots", fallback: "Ankle Boots" },
          { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Scarf" },
        ],
      };

    case "cold":
      return {
        category: "cold",
        summaryKey: "outfit_summary_cold",
        summaryFallback:
          "Cold conditions. Insulated jacket, thermal base layers, and warm accessories essential.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_insulated_jacket", fallback: "Insulated Jacket" },
          { icon: "🧥", labelKey: "outfit_chip_thermal_base", fallback: "Thermal Base Layer" },
          { icon: "👖", labelKey: "outfit_chip_thermal_pants", fallback: "Thermal Pants" },
          { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Warm Scarf" },
          { icon: "🧤", labelKey: "outfit_chip_gloves", fallback: "Insulated Gloves" },
          { icon: "🧦", labelKey: "outfit_chip_wool_socks", fallback: "Wool Socks" },
          { icon: "👢", labelKey: "outfit_chip_winter_boots", fallback: "Winter Boots" },
        ],
      };

    case "freezing":
      return {
        category: "freezing",
        summaryKey: "outfit_summary_freezing",
        summaryFallback:
          "Freezing temperatures! Maximum insulation, covered skin, and frostbite prevention critical.",
        chips: [
          { icon: "🧥", labelKey: "outfit_chip_parka", fallback: "Heavy Parka" },
          { icon: "🧥", labelKey: "outfit_chip_down_layer", fallback: "Down Mid-Layer" },
          { icon: "🧥", labelKey: "outfit_chip_thermal_base", fallback: "Thermal Base Layer" },
          { icon: "👖", labelKey: "outfit_chip_thermal_pants", fallback: "Thermal Leggings" },
          { icon: "🧣", labelKey: "outfit_chip_thick_scarf", fallback: "Thick Scarf" },
          { icon: "🧤", labelKey: "outfit_chip_mittens", fallback: "Mittens" },
          { icon: "🧦", labelKey: "outfit_chip_thermal_socks", fallback: "Thermal Socks" },
          { icon: "👢", labelKey: "outfit_chip_insulated_boots", fallback: "Insulated Boots" },
          { icon: "🎿", labelKey: "outfit_chip_face_mask", fallback: "Face Mask/Balaclava" },
        ],
      };
  }
}

interface OutfitRecommendationProps {
  tempC: number;
  weatherCode: number;
  isRaining: boolean;
  /**
   * km/h. Required: this is the value that decides whether the day is windy,
   * replacing the old "cloudy means windy" proxy. Callers must convert an
   * imperial mph reading to km/h first (WeatherView already does this for the
   * activity planner) so the threshold is unit-independent.
   */
  windKmh: number;
}

export function OutfitRecommendation({
  tempC,
  weatherCode,
  isRaining,
  windKmh,
}: OutfitRecommendationProps) {
  const { t } = useTranslation();
  const outfit = computeOutfitRecommendation(tempC, weatherCode, isRaining, windKmh, t);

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
