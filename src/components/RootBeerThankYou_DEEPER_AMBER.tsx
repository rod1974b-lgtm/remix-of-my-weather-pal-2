// src/components/RootBeerThankYou_DEEPER_AMBER.tsx
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE,
  saveThankYouBackgroundForever,
  isThankYouBackgroundUnlocked,
} from "@/lib/monetization";
import { resolveAssetUrl } from "@/lib/cdn";

interface ThankYouProps {
  tierId:
    | "small_root_beer_tier"
    | "medium_root_beer_tier"
    | "large_root_beer_tier"
    | "party_pack_root_beer_tier";
  onClose?: () => void;
}

const BASE = "/tier plans";

/**
 * Format base (no extension) rather than a single .png path. AVIF and WebP
 * derivatives of every tier image already ship in public/, but the <img> tag was
 * loading the PNG - 8.3 MB across the four tiers versus 0.5 MB for AVIF.
 * <picture> lets the browser pick the smallest format it supports and falls back
 * to PNG for browsers that support neither.
 */
const TIER_ASSETS: Record<
  ThankYouProps["tierId"],
  { imageBase: string; width: number; height: number; video?: string }
> = {
  small_root_beer_tier: {
    imageBase: `${BASE}/static_transparent_deeper_amber/small_amber_transparent`,
    width: 1920,
    height: 1280,
  },
  medium_root_beer_tier: {
    imageBase: `${BASE}/static_transparent_deeper_amber/medium_amber_transparent`,
    width: 1920,
    height: 1280,
  },
  large_root_beer_tier: {
    imageBase: `${BASE}/static_transparent_deeper_amber/large_amber_transparent`,
    width: 1600,
    height: 1600,
    video: `${BASE}/animated_videos_no_price/large_root_beer_tier_thank_you_no_price_deeper_amber.mp4`,
  },
  party_pack_root_beer_tier: {
    imageBase: `${BASE}/static_transparent_deeper_amber/party_amber_transparent`,
    width: 1920,
    height: 1280,
    video: `${BASE}/animated_videos_no_price/party_pack_root_beer_tier_thank_you_no_price_deeper_amber.mp4`,
  },
};

export function RootBeerThankYou({ tierId, onClose }: ThankYouProps) {
  const { t } = useTranslation();
  const [unlocked, setUnlocked] = useState<boolean>(() => isThankYouBackgroundUnlocked(tierId));
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const tier = ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.find((tierItem) => tierItem.id === tierId);
  const assets = TIER_ASSETS[tierId];

  // Strictly lazy load video only after component mount, and never on a
  // metered connection: these MP4s are 4.9 MB and 8.0 MB, and the static tier
  // image already carries the visual. navigator.connection is Chromium-only, so
  // its absence is treated as "may load" rather than as a reason to block.
  useEffect(() => {
    // The `if (!tier) return null` guard used to sit ABOVE this useEffect, which
    // made the hook conditional: a render with a recognised tierId called 4 hooks,
    // a render with an unknown one called 3. React matches hooks by call order, not
    // name, so a tierId change between renders would desynchronise every hook after
    // this point — the react-hooks/rules-of-hooks error this file reported. The
    // guard now lives inside the effect so the hook count is constant, and `assets?`
    // also covers TIER_ASSETS[tierId] being undefined, which `assets.video` alone
    // would have thrown on.
    if (!assets?.video || !videoRef.current) return;

    const connection = (
      navigator as Navigator & {
        connection?: { effectiveType?: string; saveData?: boolean };
      }
    ).connection;
    const metered =
      connection?.saveData === true ||
      connection?.effectiveType === "slow-2g" ||
      connection?.effectiveType === "2g" ||
      connection?.effectiveType === "3g";

    if (metered) {
      // Keep the still image; skip the multi-megabyte animation entirely.
      setVideoError(true);
      return undefined;
    }

    const video = videoRef.current;
    video.preload = "none";

    const handleCanPlay = () => setVideoLoaded(true);
    const handleError = () => setVideoError(true);

    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("error", handleError);

    // Trigger buffered fetch only after visible mount delay
    const timer = setTimeout(() => {
      video.preload = "metadata";
      video.load();
    }, 350);

    return () => {
      clearTimeout(timer);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("error", handleError);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [assets?.video]);

  // Every hook above now runs on every render, whatever tierId arrives, and this
  // guard sits after them. That is what keeps the hook order stable.
  if (!tier) return null;

  const thankYouText = t(`thank_you_${tierId}`, `Thank you for the ${tier.name}! 🍺`);

  const handleUnlock = () => {
    saveThankYouBackgroundForever(tierId);
    setUnlocked(true);
    if (onClose) {
      setTimeout(onClose, 800);
    }
  };

  return (
    <div className="relative w-full max-w-sm sm:max-w-md mx-auto rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-br from-amber-50 to-orange-100 border border-amber-800/30">
      {/* Background Video overlay (Large and Party Pack tiers) — Preload None & Zero Idle Data */}
      {assets.video && !videoError && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-25 pointer-events-none transition-opacity duration-500 ${
            videoLoaded ? "opacity-25" : "opacity-0"
          }`}
          preload="none"
        >
          <source src={resolveAssetUrl(assets.video)} type="video/mp4" />
        </video>
      )}

      {/* Mascot & Mug Graphic — lazy, async-decoded, smallest supported format */}
      <div className="p-4 sm:p-6 flex items-center justify-center min-h-[180px] sm:min-h-[220px]">
        <picture>
          <source srcSet={resolveAssetUrl(`${assets.imageBase}.avif`)} type="image/avif" />
          <source srcSet={resolveAssetUrl(`${assets.imageBase}.webp`)} type="image/webp" />
          <img
            src={resolveAssetUrl(`${assets.imageBase}.png`)}
            alt={thankYouText}
            loading="lazy"
            decoding="async"
            width={assets.width}
            height={assets.height}
            className="max-h-56 w-auto object-contain drop-shadow-md transition-transform duration-300 hover:scale-105"
          />
        </picture>
      </div>

      {/* Floating Sparkles */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-3 left-4 text-amber-500 animate-pulse text-lg">✨</div>
        <div className="absolute top-8 right-6 text-yellow-500 animate-pulse text-base delay-150">
          ⭐
        </div>
        <div className="absolute bottom-16 left-6 text-amber-600 animate-bounce text-sm">🍺</div>
      </div>

      {/* Keep background forever action */}
      <div className="px-4 sm:px-6 pb-4 sm:pb-6 text-center">
        <button
          onClick={handleUnlock}
          className="w-full bg-white/95 hover:bg-white text-amber-950 px-4 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-semibold shadow-md transition active:scale-95 border border-amber-200 cursor-pointer min-h-[44px]"
        >
          {unlocked
            ? t("bg_kept_forever", "✓ Background Kept Forever ✨")
            : t("keep_bg_forever", "Keep this background forever ✨")}
        </button>
      </div>

      {/* Deeper Amber Ribbon Tag */}
      <div className="bg-gradient-to-r from-[#7a3b0e] via-[#8B4513] to-[#7a3b0e] text-amber-100 px-4 sm:px-6 py-2 text-center shadow-inner">
        <p className="text-xs sm:text-sm font-bold tracking-wide">{thankYouText}</p>
      </div>
    </div>
  );
}

export default RootBeerThankYou;
