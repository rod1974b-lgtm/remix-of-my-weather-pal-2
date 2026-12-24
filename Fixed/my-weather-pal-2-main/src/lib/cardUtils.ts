import { cn } from "./utils";
import { readString } from "@/lib/storageSchema";

export { cn } from "./utils";

// Base card styles that are consistent across all themes
const BASE_CARD_STYLES = "rounded-3xl backdrop-blur-md border shadow-xl";

/**
 * One theme object per style, and every class a card needs is in it.
 *
 * Before 2026-12-12 only `card` / `button` / `surface` existed, and even those
 * reached just two components (WeatherWallpaper and QuickActions). Everything
 * else on the main screen - the city header, hero, hourly strip, outfit card,
 * metric tiles, 7-day card - hardcoded `bg-black/35 border border-white/15`
 * in its own JSX, so picking "Vibrant Tint" or "Frosted Light" in the AppMenu
 * repainted the wallpaper and the five buttons and left six cards untouched.
 * The text tints (`muted`, `faint`, `label`) and the chip/divider classes are
 * in here now for the same reason: a theme that changes the card background
 * but not the type on top of it is half a theme.
 */
export const cardStyles = {
  "glass-dark": {
    card: cn(BASE_CARD_STYLES, "bg-black/35 border-white/15"),
    button: "bg-white/10 hover:bg-white/20 border-white/15 text-white",
    surface: "bg-black/40 border-white/10",
    surfaceHover: "bg-black/50",
    // text
    text: "text-white",
    muted: "text-white/75",
    faint: "text-white/50",
    label: "text-white/80",
    accent: "text-amber-300",
    divider: "border-white/15",
    // inner chips, rows and hover fills
    chip: "bg-white/15 border border-white/20 text-white",
    rowHover: "hover:bg-white/10",
    // chrome that sits on top of a card (badges, controls, toolbars)
    overlay: "bg-black/50 border border-white/20 backdrop-blur-md",
    overlayStrong: "bg-black/60 border border-white/20 backdrop-blur-md",
    input: "bg-white/10 border border-white/20 text-white placeholder-white/50",
  },
  "glass-deep": {
    card: cn(BASE_CARD_STYLES, "bg-black/60 border-white/10"),
    button: "bg-black/50 hover:bg-black/70 border-white/15 text-white",
    surface: "bg-black/70 border-white/5",
    surfaceHover: "bg-black/80",
    text: "text-white",
    muted: "text-white/75",
    faint: "text-white/45",
    label: "text-white/80",
    accent: "text-amber-300",
    divider: "border-white/10",
    chip: "bg-white/10 border border-white/15 text-white",
    rowHover: "hover:bg-white/10",
    overlay: "bg-black/70 border border-white/15 backdrop-blur-md",
    overlayStrong: "bg-black/80 border border-white/15 backdrop-blur-md",
    input: "bg-black/40 border border-white/15 text-white placeholder-white/40",
  },
  // Frosted Light: a LIGHT card with DARK text. The card fill has to stay
  // largely opaque (white/75+) or the dark text disappears against a dark
  // night sky seen through a thin white/20 fill — the old glass-light used
  // white/20 + white text and was invisible on a bright day. Dark-on-light
  // throughout, with the fill opaque enough to guarantee contrast on any sky.
  "glass-light": {
    card: cn(BASE_CARD_STYLES, "bg-white/80 border-white/60 shadow-black/20"),
    button: "bg-black/5 hover:bg-black/10 border-black/10 text-black/80",
    surface: "bg-black/5 border-black/10",
    surfaceHover: "bg-black/10",
    text: "text-black/85",
    muted: "text-black/65",
    faint: "text-black/45",
    label: "text-black/90",
    accent: "text-amber-700",
    divider: "border-black/10",
    chip: "bg-black/5 border border-black/10 text-black/85",
    rowHover: "hover:bg-black/5",
    overlay: "bg-white/85 border border-white/60 backdrop-blur-md",
    overlayStrong: "bg-white/95 border border-white/60 backdrop-blur-md",
    input: "bg-black/5 border border-black/10 text-black/85 placeholder-black/45",
  },
  "glass-vibrant": {
    card: cn(
      BASE_CARD_STYLES,
      "bg-gradient-to-br from-amber-500/20 via-sky-500/20 to-purple-500/20 border-white/25",
    ),
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-black/80",
    surface: "bg-white/10 border-white/15",
    surfaceHover: "bg-white/20",
    text: "text-black/80",
    muted: "text-black/65",
    faint: "text-black/45",
    label: "text-black/90",
    accent: "text-amber-700",
    divider: "border-white/25",
    chip: "bg-white/20 border border-white/30 text-black/80",
    rowHover: "hover:bg-white/15",
    overlay: "bg-black/45 border border-white/25 backdrop-blur-md",
    overlayStrong: "bg-black/55 border border-white/25 backdrop-blur-md",
    input: "bg-white/15 border border-white/25 text-black/80 placeholder-black/50",
  },
  // Ultra Clear: a near-transparent card. Because the card has no fill, the
  // text has to hold up over BOTH a bright day sky and a dark night sky, so it
  // cannot be a single fixed colour like the other themes. We give it a light
  // frosted scrim + strong text shadow in the card shell (so white text stays
  // legible even on the pale "snow-day"/"mist-day" skies) rather than flipping
  // the text to dark, which would then vanish on every night sky.
  "glass-clear": {
    card: cn(
      BASE_CARD_STYLES,
      "bg-black/25 border-white/25 [text-shadow:0_1px_2px_rgba(0,0,0,0.65)]",
    ),
    button: "bg-white/10 hover:bg-white/20 border-white/20 text-white",
    surface: "bg-black/20 border-white/10",
    surfaceHover: "bg-black/30",
    text: "text-white",
    muted: "text-white/80",
    faint: "text-white/60",
    label: "text-white/85",
    accent: "text-amber-300",
    divider: "border-white/20",
    chip: "bg-white/10 border border-white/20 text-white",
    rowHover: "hover:bg-white/10",
    overlay: "bg-black/50 border border-white/20 backdrop-blur-md",
    overlayStrong: "bg-black/60 border border-white/20 backdrop-blur-md",
    input: "bg-white/10 border border-white/20 text-white placeholder-white/50",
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

/**
 * Everything a component needs to render in the user's chosen theme, derived
 * from one style key. `useWeatherView` calls this once and hands the result
 * down; components no longer repeat `bg-black/35 border border-white/15` in
 * their own className.
 */
export interface CardTheme {
  /** Whole-card shell: radius, blur, border, tint, shadow. */
  card: string;
  /** Small tiles inside a grid (UV / AQI). */
  metric: string;
  /** Secondary panels inside a card (drawers, toolbars, inner surfaces). */
  surface: string;
  /** Action buttons that are not quick-action tiles. */
  button: string;
  text: string;
  muted: string;
  faint: string;
  /** Small uppercase card titles. */
  label: string;
  /** Highlight colour (amber), used for "tap for more" affordances. */
  accent: string;
  /** Border-only class for dividers. */
  divider: string;
  /** Pills/badges sitting inside a card. */
  chip: string;
  /** Hover fill for tappable rows. */
  rowHover: string;
  /** Controls that sit on top of an image. */
  overlay: string;
  overlayStrong: string;
  /** text inputs / selects inside a card. */
  input: string;
  /** The style key itself, so a component can log or branch on it. */
  style: CardStyleKey;
}

export function makeCardTheme(style: CardStyleKey = DEFAULT_CARD_STYLE): CardTheme {
  const s = getCardClasses(style);
  return {
    card: s.card,
    metric: cn(
      "rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50",
      s.card,
    ),
    surface: cn("rounded-2xl border", s.surface),
    button: cn(
      "flex items-center justify-center gap-2 p-2.5 rounded-xl border transition cursor-pointer",
      s.button,
    ),
    text: s.text,
    muted: s.muted,
    faint: s.faint,
    label: s.label,
    accent: s.accent,
    divider: s.divider,
    chip: s.chip,
    rowHover: s.rowHover,
    overlay: s.overlay,
    overlayStrong: s.overlayStrong,
    input: s.input,
    style,
  };
}

// Consistent card variants. Every variant that carries theme takes the style
// key; the structural ones (layout only) stay plain strings.
export const cardVariants = {
  // Main content cards (DailyForecast, HourlyForecastStrip, outfit card…)
  content: (style: CardStyleKey = DEFAULT_CARD_STYLE) => getCardClasses(style).card,

  // Small metric cards (UV, AQI in CurrentMetricsGrid)
  metric: (style: CardStyleKey = DEFAULT_CARD_STYLE) => makeCardTheme(style).metric,

  // Activity cards
  activity:
    "p-3.5 rounded-xl bg-background/60 border border-border/60 hover:border-border transition flex flex-col justify-between gap-2.5",

  // Wallpaper card shell
  wallpaper: (style: CardStyleKey = DEFAULT_CARD_STYLE) =>
    cn(
      "rounded-3xl p-3 border transition-all shadow-lg hover:border-amber-400/60",
      getCardClasses(style).card,
    ),

  // Quick action buttons
  quickAction: (style: CardStyleKey = DEFAULT_CARD_STYLE) =>
    cn(
      "flex flex-col items-center justify-center p-2.5 rounded-2xl active:scale-95 backdrop-blur-md border transition-all cursor-pointer shadow-sm",
      getCardClasses(style).button,
    ),

  // Hourly forecast items
  hourlyItem: (style: CardStyleKey = DEFAULT_CARD_STYLE) =>
    cn(
      "flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl cursor-pointer transition-colors",
      getCardClasses(style).rowHover,
    ),

  // Daily forecast items
  dailyItem: (style: CardStyleKey = DEFAULT_CARD_STYLE) =>
    cn(
      "flex items-center justify-between py-2 px-2.5 rounded-xl transition-colors cursor-pointer",
      getCardClasses(style).rowHover,
    ),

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
  button: (style: CardStyleKey = DEFAULT_CARD_STYLE) => makeCardTheme(style).button,

  // Tag/badge
  tag: "inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20",
};

// ONE default export. This file had two, which tsc reported as
// TS2528 "A module cannot have multiple default exports" — 2 of the 4 errors that
// made CI's `bunx tsc --noEmit` stage fail — and it is not only a type error: tsc
// emits both `export default` statements, so the compiled module is a syntax error
// and anything importing it cannot load at all. The second block was the older one
// (it predates makeCardTheme and omits it); the merged set below is a superset of
// both, so nothing that imported either version loses a member.
export default {
  cardStyles,
  getCardClasses,
  makeCardTheme,
  cardVariants,
  defaultCardStyle,
};
