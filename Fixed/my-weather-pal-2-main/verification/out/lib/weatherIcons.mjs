import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/lib/weatherIcons.tsx
import { useState } from "react";
import {
  resolveAssetUrl,
  getWmoIconPath,
  getWmoIconSources,
  DEFAULT_FALLBACK_ICON,
} from "./weatherIconHelpers.mjs";
// This file exports ONLY the WeatherIcon component. All constants and pure
// functions live in weatherIconHelpers.ts so react-refresh/only-export-components
// does not warn.
/**
 * WeatherIcon is the ONLY component export from this file.
 * All constants and pure functions live in weatherIconHelpers.ts so
 * react-refresh/only-export-components is satisfied.
 */
export const WeatherIcon = ({ code, isDay = 1, className = "w-8 h-8", size }) => {
  const iconPath = getWmoIconPath(code, isDay);
  const pictureSources = getWmoIconSources(code, isDay);
  const sizeStyle = size ? { width: `${size}px`, height: `${size}px` } : undefined;
  const [imageError, setImageError] = useState(false);
  // Use a fallback that avoids infinite loop
  const displayPath = imageError
    ? resolveAssetUrl(`/icons/watercolor/${DEFAULT_FALLBACK_ICON}`)
    : iconPath;
  return _jsxs("picture", {
    children: [
      pictureSources.map((source, index) =>
        _jsx("source", { srcSet: source.srcSet, type: source.type }, index),
      ),
      _jsx("img", {
        src: displayPath,
        alt: "Weather condition",
        className: `inline-block object-contain pointer-events-none select-none ${className}`,
        style: sizeStyle,
        loading: "lazy",
        onError: () => {
          if (!imageError) {
            setImageError(true);
          }
        },
      }),
    ],
  });
};
export default WeatherIcon;
