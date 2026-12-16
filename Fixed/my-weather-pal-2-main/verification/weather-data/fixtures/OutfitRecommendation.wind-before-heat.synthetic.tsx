// SYNTHETIC fixture - NOT extracted from git.
//
// The pre-fix ordering of getWeatherCondition lived only in an uncommitted working copy on
// 2026-12-07, so no git object contains it. This file is rebuilt from the 2026-12-07 audit's
// line evidence: `OutfitRecommendation.tsx:57` returned "wind" for WMO 2-3 BEFORE the
// `tempC >= 35` branches at `:60`, so a 38 C overcast Bangkok day rendered the wind outfit.
// The only difference from the shipped file is that one branch, inserted above the
// temperature checks. It exists so the harness can show the defect, not just its absence.
// src/components/OutfitRecommendation.tsx
//
// C1 (2026-12-12): "What to Wear Today" now has three activity contexts —
// Casual, Business, Outdoor — on top of the weather condition it already read.
//
// WHY THIS WAS NOT THERE BEFORE
//   The card had one recommendation per weather condition, so a 33 °C day told the
//   office worker the same thing it told the runner: "Cotton T-Shirt, Shorts,
//   Summer Dress". The translations for the other two contexts already existed —
//   `wear_cat_business`, `wear_biz_cold`, `outfit_outdoor_mild`, `tab_business`
//   and so on, all 14 languages, shipped in src/lib/i18n.ts — but nothing ever
//   asked for them. Verified by executing the compiled i18n module: 40 of those
//   keys had no consumer anywhere in src/.
//
// HOW THE ROWS ARE CHOSEN
//   Row = (weather condition) × (context). Casual rows are exactly what the card
//   showed before, so the default selection changes nothing for anyone. Business
//   and Outdoor rows read the `wear_biz_*` / `outfit_biz_*` / `wear_sport_*` /
//   `outfit_outdoor_*` keys that are already translated in all 14 languages, and
//   every chip is one of the 53 `outfit_chip_*` keys already in the dictionaries
//   (measured: 53 keys, present in 14/14 languages). No new strings, so this
//   cannot add untranslated English to a Thai or Arabic screen.
//
//   "Sport" is the tab id because the checklist asked for Sport; the visible label
//   is `tab_outdoor` ("Outdoor" / "กลางแจ้ง" / "Aire libre"), which is the label
//   the dictionaries actually carry for that context.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";
import {
  DEFAULT_OUTFIT_STYLE,
  OUTFIT_STYLES,
  publishOutfitStyle,
  readStoredOutfitStyle,
  subscribeToOutfitStyle,
  type OutfitStyleKey,
} from "@/lib/outfitStyleState";

interface OutfitChip {
  icon: string;
  labelKey: string;
  fallback: string;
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

interface StyleRow {
  /** Translation key for the one-line advice. */
  summaryKey: string;
  summaryFallback: string;
  chips: OutfitChip[];
}

interface ConditionOutfit {
  condition: WeatherCondition;
  /** Advice + chips for each of the three contexts. */
  rows: Record<OutfitStyleKey, StyleRow>;
}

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
  if (weatherCode === 2 || weatherCode === 3) return "wind";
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

// ---------------------------------------------------------------------------
// Chip vocabulary. Every labelKey below is one of the 53 outfit_chip_* keys that
// already exist in all 14 shipped dictionaries — checked by executing the
// compiled i18n module (Fixed/verification/group-c/probe-i18n.mjs). Inventing a
// new chip key here would put English on a Thai screen.
// ---------------------------------------------------------------------------
const CHIP = {
  umbrella: { icon: "☂️", labelKey: "outfit_chip_umbrella", fallback: "Compact Umbrella" },
  heavyRaincoat: {
    icon: "🧥",
    labelKey: "outfit_chip_heavy_raincoat",
    fallback: "Heavy Rain Jacket",
  },
  lightRaincoat: {
    icon: "🧥",
    labelKey: "outfit_chip_light_raincoat",
    fallback: "Light Rain Jacket",
  },
  raincoat: { icon: "🧥", labelKey: "outfit_chip_raincoat", fallback: "Rain Shell" },
  waterproofBoots: {
    icon: "👢",
    labelKey: "outfit_chip_waterproof_boots",
    fallback: "Waterproof Boots",
  },
  snowBoots: { icon: "👢", labelKey: "outfit_chip_snow_boots", fallback: "Snow Boots" },
  winterBoots: { icon: "👢", labelKey: "outfit_chip_winter_boots", fallback: "Winter Boots" },
  insulatedBoots: {
    icon: "👢",
    labelKey: "outfit_chip_insulated_boots",
    fallback: "Insulated Boots",
  },
  boots: { icon: "👢", labelKey: "outfit_chip_boots", fallback: "Ankle Boots" },
  walkingShoes: { icon: "👟", labelKey: "outfit_chip_walking_shoes", fallback: "Walking Shoes" },
  quickDryShoes: {
    icon: "👟",
    labelKey: "outfit_chip_quick_dry_shoes",
    fallback: "Quick-Dry Shoes",
  },
  sneakers: { icon: "👟", labelKey: "outfit_chip_sneakers", fallback: "Sneakers" },
  breathableShoes: {
    icon: "👟",
    labelKey: "outfit_chip_breathable_shoes",
    fallback: "Breathable Shoes",
  },
  dryBag: { icon: "🎒", labelKey: "outfit_chip_dry_bag", fallback: "Dry Bag" },
  cap: { icon: "🧢", labelKey: "outfit_chip_cap", fallback: "Baseball Cap" },
  beanie: { icon: "🧢", labelKey: "outfit_chip_beanie", fallback: "Snug Beanie" },
  wideHat: { icon: "🧢", labelKey: "outfit_chip_wide_hat", fallback: "Wide-Brim Hat" },
  windbreaker: { icon: "🧥", labelKey: "outfit_chip_windbreaker", fallback: "Windbreaker" },
  lightJacket: { icon: "🧥", labelKey: "outfit_chip_light_jacket", fallback: "Light Jacket" },
  winterCoat: { icon: "🧥", labelKey: "outfit_chip_winter_coat", fallback: "Winter Coat" },
  parka: { icon: "🧥", labelKey: "outfit_chip_parka", fallback: "Insulated Parka" },
  sweater: { icon: "🧥", labelKey: "outfit_chip_sweater", fallback: "Sweater" },
  fleece: { icon: "🧥", labelKey: "outfit_chip_fleece", fallback: "Fleece Jacket" },
  insulatedJacket: {
    icon: "🧥",
    labelKey: "outfit_chip_insulated_jacket",
    fallback: "Insulated Jacket",
  },
  cardigan: { icon: "🧥", labelKey: "outfit_chip_light_cardigan", fallback: "Light Cardigan" },
  thermalBase: { icon: "🧥", labelKey: "outfit_chip_thermal_base", fallback: "Thermal Base Layer" },
  thermalPants: { icon: "👖", labelKey: "outfit_chip_thermal_pants", fallback: "Thermal Pants" },
  pants: { icon: "👖", labelKey: "outfit_chip_pants", fallback: "Fitted Pants" },
  jeans: { icon: "👖", labelKey: "outfit_chip_jeans", fallback: "Jeans" },
  chinos: { icon: "👖", labelKey: "outfit_chip_chinos", fallback: "Chinos" },
  shorts: { icon: "🩳", labelKey: "outfit_chip_shorts", fallback: "Light Shorts" },
  tshirt: { icon: "👕", labelKey: "outfit_chip_tshirt", fallback: "Cotton T-Shirt" },
  longSleeve: { icon: "👕", labelKey: "outfit_chip_long_sleeve", fallback: "Long Sleeve Tee" },
  linenShirt: { icon: "👕", labelKey: "outfit_chip_linen_shirt", fallback: "Linen Shirt" },
  summerDress: { icon: "👗", labelKey: "outfit_chip_summer_dress", fallback: "Summer Dress" },
  scarf: { icon: "🧣", labelKey: "outfit_chip_scarf", fallback: "Warm Scarf" },
  lightScarf: { icon: "🧣", labelKey: "outfit_chip_light_scarf", fallback: "Light Scarf" },
  thickScarf: { icon: "🧣", labelKey: "outfit_chip_thick_scarf", fallback: "Thick Scarf" },
  gloves: { icon: "🧤", labelKey: "outfit_chip_gloves", fallback: "Insulated Gloves" },
  mittens: { icon: "🧤", labelKey: "outfit_chip_mittens", fallback: "Mittens" },
  woolSocks: { icon: "🧦", labelKey: "outfit_chip_wool_socks", fallback: "Wool Socks" },
  warmSocks: { icon: "🧦", labelKey: "outfit_chip_warm_socks", fallback: "Warm Socks" },
  thermalSocks: { icon: "🧦", labelKey: "outfit_chip_thermal_socks", fallback: "Thermal Socks" },
  sunglasses: { icon: "🕶️", labelKey: "outfit_chip_sunglasses", fallback: "Sunglasses" },
  uvSunglasses: { icon: "🕶️", labelKey: "outfit_chip_uv_sunglasses", fallback: "UV400 Sunglasses" },
  sunscreen: { icon: "🧴", labelKey: "outfit_chip_sunscreen", fallback: "SPF 30+" },
  spf50: { icon: "🧴", labelKey: "outfit_chip_spf50", fallback: "SPF 50+" },
  waterBottle: { icon: "💧", labelKey: "outfit_chip_water_bottle", fallback: "Water Bottle" },
  reflective: { icon: "🦺", labelKey: "outfit_chip_reflective", fallback: "Reflective Vest" },
  caution: { icon: "⚡", labelKey: "outfit_chip_caution", fallback: "Stay Indoors" },
  shelter: { icon: "🏠", labelKey: "outfit_chip_shelter", fallback: "Find Shelter" },
  faceMask: { icon: "🎿", labelKey: "outfit_chip_face_mask", fallback: "Face Mask/Balaclava" },
  downLayer: { icon: "🧥", labelKey: "outfit_chip_down_layer", fallback: "Down Mid-Layer" },
} satisfies Record<string, OutfitChip>;

/**
 * The table. `casual` rows are byte-for-byte what the card rendered before this
 * change, so the default tab reproduces the old screen exactly.
 */
const OUTFIT_TABLE: Record<WeatherCondition, ConditionOutfit> = {
  storm: {
    condition: "storm",
    rows: {
      casual: {
        summaryKey: "outfit_summary_storm",
        summaryFallback:
          "Severe thunderstorm! Seek shelter immediately. Waterproof gear essential, avoid open areas.",
        chips: [CHIP.raincoat, CHIP.boots, CHIP.caution, CHIP.shelter],
      },
      business: {
        summaryKey: "wear_formal_heavy",
        summaryFallback:
          "Heavy overcoat and tailored layers — but in a thunderstorm, wait indoors rather than cross open ground.",
        chips: [CHIP.heavyRaincoat, CHIP.waterproofBoots, CHIP.caution, CHIP.shelter],
      },
      sport: {
        summaryKey: "wear_active_heavy",
        summaryFallback:
          "Thermal training layers — and outdoor training is off today. Train indoors.",
        chips: [CHIP.caution, CHIP.shelter, CHIP.raincoat, CHIP.sneakers],
      },
    },
  },
  heavy_rain: {
    condition: "heavy_rain",
    rows: {
      casual: {
        summaryKey: "outfit_summary_heavy_rain",
        summaryFallback:
          "Heavy downpour expected. Full waterproof gear, waterproof footwear, and covered paths recommended.",
        chips: [CHIP.umbrella, CHIP.heavyRaincoat, CHIP.waterproofBoots, CHIP.dryBag],
      },
      business: {
        summaryKey: "wear_formal_jacket",
        summaryFallback:
          "Blazer and tailored layers, kept under a waterproof coat for the walk between doors.",
        chips: [CHIP.heavyRaincoat, CHIP.waterproofBoots, CHIP.dryBag, CHIP.umbrella],
      },
      sport: {
        summaryKey: "wear_active_jacket",
        summaryFallback: "Insulated training jacket — run the covered route, not the open one.",
        chips: [CHIP.raincoat, CHIP.waterproofBoots, CHIP.dryBag, CHIP.quickDryShoes],
      },
    },
  },
  rain: {
    condition: "rain",
    rows: {
      casual: {
        summaryKey: "outfit_summary_rain",
        summaryFallback:
          "Steady rain conditions. Carry a compact umbrella and wear water-resistant outerwear.",
        chips: [CHIP.umbrella, CHIP.lightRaincoat, CHIP.quickDryShoes, CHIP.woolSocks],
      },
      business: {
        summaryKey: "wear_formal_jacket",
        summaryFallback:
          "Tailored layers with a water-resistant shell; keep spare socks for the commute.",
        chips: [CHIP.lightRaincoat, CHIP.umbrella, CHIP.quickDryShoes, CHIP.pants],
      },
      sport: {
        summaryKey: "wear_active_layer",
        summaryFallback:
          "Light training layers that dry fast — a quick-dry cap keeps the rain out of your eyes.",
        chips: [CHIP.lightRaincoat, CHIP.quickDryShoes, CHIP.cap, CHIP.woolSocks],
      },
    },
  },
  drizzle: {
    condition: "drizzle",
    rows: {
      casual: {
        summaryKey: "outfit_summary_drizzle",
        summaryFallback:
          "Light drizzle. A water-resistant layer and hood will keep you comfortable.",
        chips: [CHIP.cap, CHIP.windbreaker, CHIP.sneakers],
      },
      business: {
        summaryKey: "wear_formal_layer",
        summaryFallback: "Blazer and tailored layers; a caped layer keeps the shoulder line dry.",
        chips: [CHIP.lightRaincoat, CHIP.chinos, CHIP.cap],
      },
      sport: {
        summaryKey: "wear_active_layer",
        summaryFallback: "Light training layers — enough to shed a drizzle without overheating.",
        chips: [CHIP.cap, CHIP.windbreaker, CHIP.sneakers],
      },
    },
  },
  snow: {
    condition: "snow",
    rows: {
      casual: {
        summaryKey: "outfit_summary_snow",
        summaryFallback:
          "Snowy conditions. Waterproof boots, warm layers, and traction for slippery surfaces.",
        chips: [CHIP.winterCoat, CHIP.waterproofBoots, CHIP.scarf, CHIP.gloves, CHIP.warmSocks],
      },
      business: {
        summaryKey: "wear_biz_cold",
        summaryFallback:
          "Wool suit, tailored overcoat and dress boots — waterproof, with grip for icy pavement.",
        chips: [CHIP.winterCoat, CHIP.waterproofBoots, CHIP.umbrella, CHIP.woolSocks],
      },
      sport: {
        summaryKey: "wear_snow_gear",
        summaryFallback:
          "Snow boots and warm gloves — shorten the stride and expect slippery surfaces.",
        chips: [CHIP.snowBoots, CHIP.gloves, CHIP.thermalSocks, CHIP.lightScarf],
      },
    },
  },
  heavy_snow: {
    condition: "heavy_snow",
    rows: {
      casual: {
        summaryKey: "outfit_summary_heavy_snow",
        summaryFallback:
          "Heavy snowfall! Insulated waterproof boots, thermal layers, and winter accessories essential.",
        chips: [CHIP.parka, CHIP.snowBoots, CHIP.scarf, CHIP.gloves, CHIP.thermalSocks],
      },
      business: {
        summaryKey: "wear_formal_heavy",
        summaryFallback: "Heavy overcoat and suit layers — plan for slower travel and wet feet.",
        chips: [CHIP.parka, CHIP.snowBoots, CHIP.thickScarf, CHIP.gloves],
      },
      sport: {
        summaryKey: "wear_snow_gear",
        summaryFallback:
          "Snow boots and warm gloves — heavy snow is a traction risk, not a training day.",
        chips: [CHIP.parka, CHIP.snowBoots, CHIP.mittens, CHIP.thermalBase],
      },
    },
  },
  fog: {
    condition: "fog",
    rows: {
      casual: {
        summaryKey: "outfit_summary_fog",
        summaryFallback:
          "Foggy with reduced visibility. Light layers with reflective elements and good footwear.",
        chips: [CHIP.lightJacket, CHIP.jeans, CHIP.walkingShoes, CHIP.reflective],
      },
      business: {
        summaryKey: "wear_formal_layer",
        summaryFallback:
          "Blazer and tailored layers — add something reflective if you walk a road.",
        chips: [CHIP.lightJacket, CHIP.chinos, CHIP.walkingShoes, CHIP.reflective],
      },
      sport: {
        summaryKey: "wear_active_layer",
        summaryFallback:
          "Light training layers with reflective panels; expect drivers not to see you.",
        chips: [CHIP.reflective, CHIP.walkingShoes, CHIP.lightJacket, CHIP.longSleeve],
      },
    },
  },
  wind: {
    condition: "wind",
    rows: {
      casual: {
        summaryKey: "outfit_summary_wind",
        summaryFallback:
          "Windy conditions. Wind-resistant outer layer, secure hats, and avoid loose fabrics.",
        chips: [CHIP.windbreaker, CHIP.beanie, CHIP.pants, CHIP.sunglasses],
      },
      business: {
        summaryKey: "wear_biz_cold",
        summaryFallback:
          "Fitted layers that will not flap; a snug hat beats a wide-brim one in wind.",
        chips: [CHIP.windbreaker, CHIP.pants, CHIP.beanie, CHIP.sunglasses],
      },
      sport: {
        summaryKey: "wear_sport_cold",
        summaryFallback:
          "Windproof running layer — start into the wind so the run home has it at your back.",
        chips: [CHIP.windbreaker, CHIP.beanie, CHIP.sunglasses, CHIP.longSleeve],
      },
    },
  },
  hot: {
    condition: "hot",
    rows: {
      casual: {
        summaryKey: "outfit_summary_hot",
        summaryFallback:
          "Extreme heat warning! Minimal breathable clothing, maximum sun protection, and constant hydration.",
        chips: [
          CHIP.wideHat,
          CHIP.uvSunglasses,
          CHIP.linenShirt,
          CHIP.shorts,
          CHIP.spf50,
          CHIP.waterBottle,
        ],
      },
      business: {
        summaryKey: "outfit_biz_hot_clear",
        summaryFallback:
          "Breathable suit trousers and a short-sleeve shirt; skip the jacket indoors.",
        chips: [CHIP.linenShirt, CHIP.chinos, CHIP.uvSunglasses, CHIP.sunscreen, CHIP.waterBottle],
      },
      sport: {
        summaryKey: "outfit_outdoor_hot_clear",
        summaryFallback:
          "UV-blocking athletic shirt and moisture-wicking shorts — train early or late, carry water.",
        chips: [CHIP.uvSunglasses, CHIP.shorts, CHIP.waterBottle, CHIP.spf50, CHIP.cap],
      },
    },
  },
  warm: {
    condition: "warm",
    rows: {
      casual: {
        summaryKey: "outfit_summary_warm",
        summaryFallback:
          "Warm and pleasant. Light fabrics, sun protection, and comfortable footwear for all-day wear.",
        chips: [
          CHIP.tshirt,
          CHIP.shorts,
          CHIP.summerDress,
          CHIP.sunglasses,
          CHIP.sunscreen,
          CHIP.breathableShoes,
        ],
      },
      business: {
        summaryKey: "wear_biz_warm",
        summaryFallback:
          "Light cotton or linen shirt and lightweight slacks — breathable without losing the line.",
        chips: [
          CHIP.linenShirt,
          CHIP.chinos,
          CHIP.sunglasses,
          CHIP.sunscreen,
          CHIP.breathableShoes,
        ],
      },
      sport: {
        summaryKey: "wear_sport_warm",
        summaryFallback:
          "Breathable top and running shorts — anti-blister fabric for the longer effort.",
        chips: [CHIP.tshirt, CHIP.shorts, CHIP.sunglasses, CHIP.sunscreen, CHIP.breathableShoes],
      },
    },
  },
  mild: {
    condition: "mild",
    rows: {
      casual: {
        summaryKey: "outfit_summary_mild",
        summaryFallback:
          "Mild temperatures. Versatile layers work best - easy to add or remove as needed.",
        chips: [CHIP.longSleeve, CHIP.cardigan, CHIP.chinos, CHIP.sneakers, CHIP.lightScarf],
      },
      business: {
        summaryKey: "outfit_biz_mild",
        summaryFallback: "Standard business suit with a light blazer — easy to shed indoors.",
        chips: [CHIP.longSleeve, CHIP.cardigan, CHIP.chinos, CHIP.sneakers],
      },
      sport: {
        summaryKey: "outfit_outdoor_mild",
        summaryFallback:
          "Long-sleeve performance top and a wind layer — the easiest conditions to train in.",
        chips: [CHIP.longSleeve, CHIP.sneakers, CHIP.cap, CHIP.windbreaker],
      },
    },
  },
  cool: {
    condition: "cool",
    rows: {
      casual: {
        summaryKey: "outfit_summary_cool",
        summaryFallback:
          "Cool weather. Medium-weight layers, closed shoes, and a warm mid-layer recommended.",
        chips: [CHIP.sweater, CHIP.fleece, CHIP.jeans, CHIP.boots, CHIP.scarf],
      },
      business: {
        summaryKey: "wear_biz_cold",
        summaryFallback: "Structured blazer over a warm mid-layer; closed shoes, not sneakers.",
        chips: [CHIP.sweater, CHIP.jeans, CHIP.boots, CHIP.lightScarf],
      },
      sport: {
        summaryKey: "wear_sport_cold",
        summaryFallback: "Base layer plus a windproof jacket — warm up before the first stride.",
        chips: [CHIP.fleece, CHIP.longSleeve, CHIP.jeans, CHIP.sneakers],
      },
    },
  },
  cold: {
    condition: "cold",
    rows: {
      casual: {
        summaryKey: "outfit_summary_cold",
        summaryFallback:
          "Cold conditions. Insulated jacket, thermal base layers, and warm accessories essential.",
        chips: [
          CHIP.insulatedJacket,
          CHIP.thermalBase,
          CHIP.thermalPants,
          CHIP.scarf,
          CHIP.gloves,
          CHIP.woolSocks,
          CHIP.winterBoots,
        ],
      },
      business: {
        summaryKey: "outfit_biz_cold",
        summaryFallback:
          "Wool suit, tailored trench coat and dress boots — thermal shirt underneath.",
        chips: [CHIP.insulatedJacket, CHIP.thermalBase, CHIP.jeans, CHIP.gloves, CHIP.winterBoots],
      },
      sport: {
        summaryKey: "outfit_outdoor_cold",
        summaryFallback: "Thermal base layer under an insulated jacket and windproof trousers.",
        chips: [CHIP.insulatedJacket, CHIP.thermalBase, CHIP.gloves, CHIP.woolSocks],
      },
    },
  },
  freezing: {
    condition: "freezing",
    rows: {
      casual: {
        summaryKey: "outfit_summary_freezing",
        summaryFallback:
          "Freezing temperatures! Maximum insulation, covered skin, and frostbite prevention critical.",
        chips: [
          CHIP.parka,
          CHIP.downLayer,
          CHIP.thermalBase,
          CHIP.thermalPants,
          CHIP.thickScarf,
          CHIP.mittens,
          CHIP.thermalSocks,
          CHIP.insulatedBoots,
          CHIP.faceMask,
        ],
      },
      business: {
        summaryKey: "wear_biz_cold",
        summaryFallback:
          "Wool overcoat with thermal undershirt — cover the neck and hands, not just the torso.",
        chips: [CHIP.parka, CHIP.thermalBase, CHIP.thickScarf, CHIP.mittens, CHIP.insulatedBoots],
      },
      sport: {
        summaryKey: "wear_sport_cold",
        summaryFallback:
          "Compression base layer and a windproof shell — cover exposed skin and shorten the session.",
        chips: [
          CHIP.thermalBase,
          CHIP.mittens,
          CHIP.thermalSocks,
          CHIP.insulatedBoots,
          CHIP.faceMask,
        ],
      },
    },
  },
};

export function computeOutfitRecommendation(
  weatherCode: number,
  isRaining: boolean,
  tempC: number,
  windKmh: number,
): ConditionOutfit {
  return OUTFIT_TABLE[getWeatherCondition(weatherCode, isRaining, tempC, windKmh)];
}

/** Tab labels: the three keys the dictionaries already ship for these contexts. */
const STYLE_TAB_META: Record<
  OutfitStyleKey,
  { labelKey: string; labelFallback: string; categoryKey: string; categoryFallback: string }
> = {
  casual: {
    labelKey: "tab_casual",
    labelFallback: "Casual",
    categoryKey: "wear_cat_casual",
    categoryFallback: "Daily Casual",
  },
  business: {
    labelKey: "tab_business",
    labelFallback: "Business",
    categoryKey: "wear_cat_business",
    categoryFallback: "Work & Formal",
  },
  sport: {
    labelKey: "tab_outdoor",
    labelFallback: "Outdoor",
    categoryKey: "wear_cat_sports",
    categoryFallback: "Sports & Outdoor",
  },
};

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
  /** B4: card theme from useWeatherView. */
  theme: CardTheme;
  /**
   * Optional override for the selected context. When provided, the card is fully
   * controlled by the caller (useWeatherView owns the state so other components
   * can preselect a context). When omitted the card owns its own persisted state.
   */
  outfitStyle?: OutfitStyleKey;
  onOutfitStyleChange?: (style: OutfitStyleKey) => void;
}

export function OutfitRecommendation({
  tempC,
  weatherCode,
  isRaining,
  windKmh,
  theme,
  outfitStyle,
  onOutfitStyleChange,
}: OutfitRecommendationProps) {
  const { t } = useTranslation();

  // Controlled when the caller passes a value, otherwise self-managed and persisted.
  const [ownStyle, setOwnStyle] = useState<OutfitStyleKey>(() => {
    try {
      return readStoredOutfitStyle("OutfitRecommendation");
    } catch {
      return DEFAULT_OUTFIT_STYLE;
    }
  });
  const selected = outfitStyle ?? ownStyle;

  // Keep in step with changes made from outside this component.
  useEffect(() => subscribeToOutfitStyle(setOwnStyle), []);

  const outfit = useMemo(
    () => computeOutfitRecommendation(weatherCode, isRaining, tempC, windKmh),
    [weatherCode, isRaining, tempC, windKmh],
  );
  const row = outfit.rows[selected] ?? outfit.rows[DEFAULT_OUTFIT_STYLE];
  const meta = STYLE_TAB_META[selected];

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectStyle = (style: OutfitStyleKey) => {
    if (onOutfitStyleChange) onOutfitStyleChange(style);
    else {
      setOwnStyle(style);
      publishOutfitStyle(style, "OutfitRecommendation");
    }
  };

  // Roving tabindex: one tab stop for the group, arrows move the selection.
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const order = OUTFIT_STYLES;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % order.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + order.length) % order.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = order.length - 1;
    if (next === null) return;
    e.preventDefault();
    // noUncheckedIndexedAccess: indexing a readonly tuple yields T | undefined even
    // though next is always in range, so narrow explicitly rather than sprinkle !.
    const style = order[next];
    if (!style) return;
    selectStyle(style);
    tabRefs.current[style]?.focus();
  };

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden="true">
            👔
          </span>
          <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
            {t("what_to_wear", "What to Wear")}
          </span>
        </div>
        {/* The context name, not the weather word — this is what the tabs select. */}
        <span className={cn("text-[11px] font-medium", theme.accent)}>
          {t(meta.categoryKey, meta.categoryFallback)}
        </span>
      </div>

      {/* C1: activity context tabs. */}
      <div
        role="tablist"
        aria-label={t("outfit_style_tabs_label", "Outfit context")}
        className={cn("mb-3 flex gap-1.5 rounded-2xl p-1", theme.surface)}
      >
        {OUTFIT_STYLES.map((style, i) => {
          const tabMeta = STYLE_TAB_META[style];
          const isActive = style === selected;
          return (
            <button
              key={style}
              ref={(el) => {
                tabRefs.current[style] = el;
              }}
              type="button"
              role="tab"
              id={`outfit-tab-${style}`}
              aria-selected={isActive}
              aria-controls={`outfit-panel-${style}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => selectStyle(style)}
              onKeyDown={(e) => handleTabKeyDown(e, i)}
              className={cn(
                "flex-1 rounded-xl px-2.5 py-2 text-[11px] font-bold transition cursor-pointer",
                isActive
                  ? cn(theme.chip, "shadow-sm")
                  : cn(theme.surface, theme.muted, theme.rowHover, "border border-transparent"),
              )}
            >
              {t(tabMeta.labelKey, tabMeta.labelFallback)}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`outfit-panel-${selected}`}
        aria-labelledby={`outfit-tab-${selected}`}
        aria-live="polite"
      >
        <p className={cn("text-xs mb-3 leading-relaxed", theme.muted)}>
          {t(row.summaryKey, row.summaryFallback)}
        </p>
        <div className="flex flex-wrap gap-2">
          {row.chips.map((chip) => (
            <div
              key={`${selected}-${chip.labelKey}`}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs backdrop-blur-md",
                theme.chip,
              )}
            >
              <span aria-hidden="true">{chip.icon}</span>
              <span className="font-medium">{t(chip.labelKey, chip.fallback)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default OutfitRecommendation;
