/**
 * Type definition for all translation keys
 * This is derived from the English (base) locale - all other languages must have the same keys
 */
import en from "./en";

// Export the type for use in components
export type TranslationKeys = typeof en;

// Export all locale modules for dynamic imports
export const locales = {
  en: () => import("./en"),
  th: () => import("./th"),
  es: () => import("./es"),
  ja: () => import("./ja"),
  zh: () => import("./zh"),
  hi: () => import("./hi"),
  fr: () => import("./fr"),
  de: () => import("./de"),
  pt: () => import("./pt"),
  ru: () => import("./ru"),
  ar: () => import("./ar"),
  ko: () => import("./ko"),
  id: () => import("./id"),
  vi: () => import("./vi"),
} as const;

export type LocaleCode = keyof typeof locales;

// Supported language codes
export const SUPPORTED_LOCALES: LocaleCode[] = [
  "en",
  "th",
  "es",
  "ja",
  "zh",
  "hi",
  "fr",
  "de",
  "pt",
  "ru",
  "ar",
  "ko",
  "id",
  "vi",
];

// Language display names
export const localeNames: Record<LocaleCode, string> = {
  en: "English",
  th: "ไทย",
  es: "Español",
  ja: "日本語",
  zh: "中文",
  hi: "हिन्दी",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ru: "Русский",
  ar: "العربية",
  ko: "한국어",
  id: "Bahasa Indonesia",
  vi: "Tiếng Việt",
};
