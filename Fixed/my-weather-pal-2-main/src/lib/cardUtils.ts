import { cn } from "./utils";
import { readString } from "@/lib/storageSchema";

export { cn } from "./utils";

// Base card styles that are consistent across all themes
const BASE_CARD_STYLES = "rounded-3xl backdrop-blur-md border shadow-xl";

// Theme-specific card styles
export const cardStyles = {
  "glass-dark": {
    card: cn(BASE_CARD_STYLES, "bg-black/35 border-white/15"),
    button: "bg-white/10 hover:bg-white/20 border-white/15 text-white",
    surface: "bg-black/40 border-white/10",
    surfaceHover: "bg-black/50",
  },
  "glass-deep": {
    card: cn(BASE_CARD_STYLES, "bg-black/60 border-white/10"),
    button: "bg-black/50 hover:bg-black/70 border-white/15 text-white",
    surface: "bg-black/70 border-white/5",
    surfaceHover: "bg-black/80",
  },
  "glass-light": {
    card: cn(BASE_CARD_STYLES, "bg-white/20 border-white/30"),
    button: "bg-white/20 hover:bg-white/30 border-white/30 text-white",
    surface: "bg-white/15 border-white/20",
    surfaceHover: "bg-white/25",
  },
  "glass-vibrant": {
    card: cn(
      BASE_CARD_STYLES,
      "bg-gradient-to-br from-amber-500/20 via-sky-500/20 to-purple-500/20 border-white/25",
    ),
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
    surface: "bg-white/10 border-white/15",
    surfaceHover: "bg-white/20",
  },
  "glass-clear": {
    card: cn(BASE_CARD_STYLES, "bg-transparent border-white/20"),
    button: "bg-white/10 hover:bg-white/20 border-white/20 text-white",
    surface: "bg-white/5 border-white/10",
    surfaceHover: "bg-white/10",
  },
} as const;

export type CardStyleKey = keyof typeof cardStyles;

/**
 * The stored card-style key and its allow-list, kept next to `cardStyles` so the
 * list cannot drift from the styles that actually exist.
 *
 * Two components read `weather:card-style` (AppMenu and WeatherView) and both
 * previously did `localStorage.getItem(...) as CardStyleOption`, i.e. no check at
 * all - it only looked safe because getCardClasses() happens to fall back. They
 * now both go through readCardStyle(), so an unexpected stored value resolves the
 * same way in both places and is logged once instead of rendering unpredictably.
 */
export const CARD_STYLE_KEY = "weather:card-style";
export const ALLOWED_CARD_STYLES = Object.keys(cardStyles) as CardStyleKey[];
export const DEFAULT_CARD_STYLE: CardStyleKey = "glass-dark";

export function isCardStyleKey(value: unknown): value is CardStyleKey {
  return typeof value === "string" && (ALLOWED_CARD_STYLES as string[]).includes(value);
}

export function readCardStyle(
  key: string = CARD_STYLE_KEY,
  context = "readCardStyle",
): CardStyleKey {
  return readString(key, ALLOWED_CARD_STYLES, DEFAULT_CARD_STYLE, context) as CardStyleKey;
}

// Default card style (glass-dark)
export const defaultCardStyle = cardStyles["glass-dark"];

// Helper to get card classes for a specific theme
export function getCardClasses(style: CardStyleKey = "glass-dark") {
  return cardStyles[style] || cardStyles["glass-dark"];
}

// Consistent card variants
export const cardVariants = {
  // Main content cards (WeatherHero, DailyForecast, etc.)
  content: (style: CardStyleKey = "glass-dark") => getCardClasses(style).card,

  // Small metric cards (UV, AQI in CurrentMetricsGrid)
  metric: (style: CardStyleKey = "glass-dark") =>
    cn(
      "rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50",
      getCardClasses(style).card,
    ),

  // Activity cards
  activity:
    "p-3.5 rounded-xl bg-background/60 border border-border/60 hover:border-border transition flex flex-col justify-between gap-2.5",

  // Wallpaper card
  wallpaper:
    "group relative overflow-hidden rounded-3xl p-3 border transition-all cursor-pointer shadow-lg hover:border-amber-400/60",

  // Quick action buttons
  quickAction: (style: CardStyleKey = "glass-dark") =>
    cn(
      "flex flex-col items-center justify-center p-2.5 rounded-2xl active:scale-95 backdrop-blur-md border transition-all cursor-pointer shadow-sm",
      getCardClasses(style).button,
    ),

  // Hourly forecast items
  hourlyItem:
    "flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl hover:bg-white/10 cursor-pointer transition-colors",

  // Daily forecast items
  dailyItem:
    "flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer",

  // Modal content cards
  modal: "bg-zinc-900 border border-white/20 rounded-3xl shadow-2xl",

  // Gallery item cards
  gallery:
    "group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col",

  // Slot cards
  slot: (unlocked: boolean) =>
    cn(
      "relative aspect-square rounded-2xl overflow-hidden border p-3 flex flex-col items-center justify-center text-center transition",
      unlocked ? "border-white/20 bg-black/40" : "border-white/5 bg-black/20 opacity-60",
    ),

  // Input/select styling
  input:
    "w-full rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer",

  // Button base
  button: (style: CardStyleKey = "glass-dark") =>
    cn(
      "flex items-center justify-center gap-2 p-2.5 rounded-xl transition cursor-pointer",
      getCardClasses(style).button,
    ),

  // Tag/badge
  tag: "inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20",
};

export default {
  cardStyles,
  getCardClasses,
  cardVariants,
  defaultCardStyle,
};
