// src/lib/cdn.ts
// CDN configuration for My Weather Pal
// Handles asset URL resolution with CDN support for production

type CDNConfig = {
  enabled: boolean;
  baseUrl: string;
  imageOptimization?: {
    formats: ("webp" | "avif")[];
    quality: number;
  };
};

const DEFAULT_CONFIG: CDNConfig = {
  enabled: false, // Set to true in production with VITE_CDN_ENABLED=true
  baseUrl: "", // e.g., "https://cdn.example.com" or "https://my-weather-pal.cdn.cloudflare.net"
  imageOptimization: {
    formats: ["avif", "webp"],
    quality: 80,
  },
};

/**
 * Get CDN configuration from environment variables
 */
function getCDNConfig(): CDNConfig {
  if (typeof import.meta === "undefined") return DEFAULT_CONFIG;

  const env = import.meta.env as Record<string, string | undefined>;
  const enabled = env["VITE_CDN_ENABLED"] === "true";
  const baseUrl = env["VITE_CDN_BASE_URL"] || "";

  return {
    ...DEFAULT_CONFIG,
    enabled,
    baseUrl: baseUrl.replace(/\/$/, ""), // Remove trailing slash
  };
}

/**
 * Resolve an asset URL with CDN support
 * @param path - Asset path relative to public folder (e.g., "/icons/watercolor/01d_clear_sky.png")
 * @returns Full URL with CDN prefix if enabled
 */
export function resolveAssetUrl(path: string): string {
  // Absolute URLs and browser-internal URLs (blob:, data:) must pass through
  // untouched. Prepending "/" produced "/https://..." and "/blob:...", which
  // broke remote artwork, user-uploaded blob previews and inline data URLs.
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path;

  // Normalize path
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const config = getCDNConfig();

  if (!config.enabled || !config.baseUrl) {
    return normalizedPath;
  }

  return `${config.baseUrl}${normalizedPath}`;
}

/**
 * Get optimized image URL with format hints
 * @param path - Base image path
 * @param preferredFormat - Preferred format (avif > webp > original)
 * @returns Optimized URL or original if CDN not configured
 */
export function getOptimizedImageUrl(
  path: string,
  preferredFormat: "avif" | "webp" | "auto" = "auto",
): string {
  const config = getCDNConfig();
  const baseUrl = resolveAssetUrl(path);

  if (!config.enabled || preferredFormat === "auto") {
    return baseUrl;
  }

  // If CDN supports format conversion via query params (Cloudflare Images, Cloudinary, etc.)
  // This is a placeholder - actual implementation depends on CDN provider
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext && ["jpg", "jpeg", "png"].includes(ext)) {
    return `${baseUrl}?format=${preferredFormat}&quality=${config.imageOptimization?.quality || 80}`;
  }

  return baseUrl;
}

/**
 * Local images that ship AVIF and WebP siblings in public/.
 * Maps "path without extension" -> the original extension on disk.
 *
 * Generated from public/ on 2026-12-05. Without this list, getPictureSources()
 * returned the same original path three times when the CDN is disabled, so
 * every <picture> in the app loaded the PNG: 4.3 MB of watercolor icons against
 * 422 KB of AVIF, and 8.3 MB of tier images against 0.5 MB.
 *
 * Only paths listed here get rewritten, so dynamic URLs (radar tiles, saved
 * wallpapers, user uploads, remote artwork) are passed through untouched.
 */
export const LOCAL_IMAGE_STEMS: Record<string, string> = {
  "icons/watercolor/01d_clear_sky": "png",
  "icons/watercolor/01n_clear_night": "png",
  "icons/watercolor/02d_few_clouds": "png",
  "icons/watercolor/02n_few_clouds_night": "png",
  "icons/watercolor/03d_scattered": "png",
  "icons/watercolor/03n_scattered_night": "png",
  "icons/watercolor/04d_broken": "png",
  "icons/watercolor/04d_overcast": "png",
  "icons/watercolor/04n_broken_night": "png",
  "icons/watercolor/04n_overcast_night": "png",
  "icons/watercolor/09d_drizzle": "png",
  "icons/watercolor/09d_shower_rain": "png",
  "icons/watercolor/09n_shower_night": "png",
  "icons/watercolor/10d_heavy_rain": "png",
  "icons/watercolor/10d_light_rain": "png",
  "icons/watercolor/10n_rain_night": "png",
  "icons/watercolor/11d_thunderstorm": "png",
  "icons/watercolor/11n_thunderstorm_night": "png",
  "icons/watercolor/13d_snow": "png",
  "icons/watercolor/13n_snow_night": "png",
  "icons/watercolor/50d_dust": "png",
  "icons/watercolor/50d_fog": "png",
  "icons/watercolor/50d_haze_pure": "png",
  "icons/watercolor/50d_haze_ratchaburi": "png",
  "icons/watercolor/50d_mist": "png",
  "icons/watercolor/50d_smoke": "png",
  "icons/watercolor/50d_tornado": "png",
  "icons/watercolor/50d_wind": "png",
  "backgrounds/vibrant/bangkok_sunny": "jpg",
  "backgrounds/vibrant/kyoto_sunny": "jpg",
  "backgrounds/vibrant/rain_skopje": "jpg",
  "backgrounds/vibrant/ratchaburi_haze": "jpg",
  "backgrounds/vibrant/snow_swiss": "jpg",
  "backgrounds/vibrant/storm": "jpg",
  "tier plans/static_transparent_deeper_amber/large_amber_transparent": "png",
  "tier plans/static_transparent_deeper_amber/medium_amber_transparent": "png",
  "tier plans/static_transparent_deeper_amber/party_amber_transparent": "png",
  "tier plans/static_transparent_deeper_amber/small_amber_transparent": "png",
};

/** Maps a public asset path back to its manifest stem, or null if unknown. */
function localStemFor(path: string): string | null {
  const normalized = path.startsWith("/") ? path.slice(1) : path;
  const dot = normalized.lastIndexOf(".");
  if (dot < 0) return null;
  const stem = normalized.slice(0, dot);
  return LOCAL_IMAGE_STEMS[stem] ? stem : null;
}

/**
 * Get responsive image URLs for different formats
 * Returns object with original, webp, and avif URLs
 */
export function getResponsiveImageUrls(path: string): {
  original: string;
  webp: string;
  avif: string;
} {
  const config = getCDNConfig();

  // Local asset with real siblings on disk: point at those files.
  const stem = localStemFor(path);
  if (stem) {
    return {
      original: resolveAssetUrl(`${stem}.${LOCAL_IMAGE_STEMS[stem]}`),
      webp: resolveAssetUrl(`${stem}.webp`),
      avif: resolveAssetUrl(`${stem}.avif`),
    };
  }

  const baseUrl = resolveAssetUrl(path);

  if (!config.enabled) {
    // No CDN and no known siblings: the only format we can promise is the one
    // the caller already has.
    return { original: baseUrl, webp: baseUrl, avif: baseUrl };
  }

  return {
    original: baseUrl,
    webp: getOptimizedImageUrl(path, "webp"),
    avif: getOptimizedImageUrl(path, "avif"),
  };
}

/**
 * Get picture element sources for responsive images
 * Usage: <picture>{getPictureSources("/icons/watercolor/01d_clear_sky.png").map(s => <source {...s} />)}<img src={...} /></picture>
 */
export function getPictureSources(path: string): Array<{
  srcSet: string;
  type: string;
  media?: string;
}> {
  const { original, webp, avif } = getResponsiveImageUrls(path);

  return [
    { srcSet: avif, type: "image/avif" },
    { srcSet: webp, type: "image/webp" },
    { srcSet: original, type: getMimeType(path) },
  ];
}

function getMimeType(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "avif":
      return "image/avif";
    case "svg":
      return "image/svg+xml";
    case "gif":
      return "image/gif";
    default:
      return "image/*";
  }
}

/**
 * Preload critical assets
 */
export function preloadCriticalAssets(paths: string[]): void {
  if (typeof window === "undefined") return;

  for (const path of paths) {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = resolveAssetUrl(path);
    link.type = getMimeType(path);
    document.head.appendChild(link);
  }
}

/**
 * Check if CDN is enabled
 */
export function isCDNEnabled(): boolean {
  return getCDNConfig().enabled;
}

/**
 * Get CDN base URL
 */
export function getCDNBaseUrl(): string {
  return getCDNConfig().baseUrl;
}

export default {
  resolveAssetUrl,
  getOptimizedImageUrl,
  getResponsiveImageUrls,
  getPictureSources,
  preloadCriticalAssets,
  isCDNEnabled,
  getCDNBaseUrl,
};
