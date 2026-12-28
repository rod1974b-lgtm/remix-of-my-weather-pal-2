// src/lib/weatherIcons.tsx
import React, { useState } from "react";
import {
  resolveAssetUrl,
  getPictureSources,
  getWmoIconPath,
  getWmoIconSources,
  getWmoFallbackGlyph,
  DEFAULT_FALLBACK_ICON,
  type WeatherIconProps,
} from "./weatherIconHelpers";
// This file exports ONLY the WeatherIcon component. All constants and pure
// functions live in weatherIconHelpers.ts so react-refresh/only-export-components
// does not warn.

/**
 * WeatherIcon is the ONLY component export from this file.
 * All constants and pure functions live in weatherIconHelpers.ts so
 * react-refresh/only-export-components is satisfied.
 *
 * 2026-12-17: three-stage loading. (1) the requested watercolor icon, (2) the
 * app-wide overcast fallback if that 404s, (3) a condition emoji if even the
 * fallback cannot load — a stale deployed build or a PWA image cache can make
 * whole files unavailable, and the last step guarantees the user still sees a
 * meaningful glyph instead of the browser's broken-image box.
 */
export const WeatherIcon: React.FC<WeatherIconProps> = ({
  code,
  isDay = 1,
  className = "w-8 h-8",
  size,
  isHaze = false,
}) => {
  const iconPath = getWmoIconPath(code, isDay, isHaze);
  const pictureSources = getWmoIconSources(code, isDay, isHaze);
  const label = isHaze ? "Hazy" : `Weather condition WMO ${code}`;
  const fallbackPath = resolveAssetUrl(`/icons/watercolor/${DEFAULT_FALLBACK_ICON}`);
  const sizeStyle = size ? { width: `${size}px`, height: `${size}px` } : undefined;
  const [imageError, setImageError] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  // The <picture> only makes sense while trying the primary icon. Once the
  // primary has failed, rendering its <source> elements again would let the
  // browser reselect a format that just 404ed, so switch to the bare fallback
  // <img>.
  if (imageError) {
    if (fallbackError) {
      // Even the fallback is gone — show the condition's emoji rather than an
      // empty broken-image rectangle. Haze falls back to 🌫️ (describe()'s
      // own glyph) instead of the clear-sky sun this code would normally print.
      return (
        <span
          role="img"
          aria-label={label}
          className={`inline-flex items-center justify-center pointer-events-none select-none ${className}`}
          style={sizeStyle ? { ...sizeStyle, display: "inline-flex" } : undefined}
        >
          <span style={size ? { fontSize: `${Math.max(12, size * 0.6)}px` } : undefined}>
            {isHaze ? "🌫️" : getWmoFallbackGlyph(code, isDay)}
          </span>
        </span>
      );
    }
    return (
      <img
        src={fallbackPath}
        alt={label}
        className={`inline-block object-contain pointer-events-none select-none ${className}`}
        style={sizeStyle}
        loading="lazy"
        onError={() => setFallbackError(true)}
      />
    );
  }

  return (
    <picture>
      {pictureSources.map((source, index) => (
        <source key={index} srcSet={source.srcSet} type={source.type} />
      ))}
      <img
        src={iconPath}
        alt={label}
        className={`inline-block object-contain pointer-events-none select-none ${className}`}
        style={sizeStyle}
        loading="lazy"
        onError={() => setImageError(true)}
      />
    </picture>
  );
};

export default WeatherIcon;
