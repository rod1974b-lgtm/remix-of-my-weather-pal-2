import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/lib/weatherIcons.tsx
import { useState } from "react";
import { resolveAssetUrl, getWmoIconPath, getWmoIconSources, getWmoFallbackGlyph, DEFAULT_FALLBACK_ICON, } from "./weatherIconHelpers.mjs";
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
export const WeatherIcon = ({ code, isDay = 1, className = "w-8 h-8", size, }) => {
    const iconPath = getWmoIconPath(code, isDay);
    const pictureSources = getWmoIconSources(code, isDay);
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
            // empty broken-image rectangle.
            return (_jsx("span", { role: "img", "aria-label": `Weather condition WMO ${code}`, className: `inline-flex items-center justify-center pointer-events-none select-none ${className}`, style: sizeStyle ? { ...sizeStyle, display: "inline-flex" } : undefined, children: _jsx("span", { style: size ? { fontSize: `${Math.max(12, size * 0.6)}px` } : undefined, children: getWmoFallbackGlyph(code, isDay) }) }));
        }
        return (_jsx("img", { src: fallbackPath, alt: `Weather condition WMO ${code}`, className: `inline-block object-contain pointer-events-none select-none ${className}`, style: sizeStyle, loading: "lazy", onError: () => setFallbackError(true) }));
    }
    return (_jsxs("picture", { children: [pictureSources.map((source, index) => (_jsx("source", { srcSet: source.srcSet, type: source.type }, index))), _jsx("img", { src: iconPath, alt: `Weather condition WMO ${code}`, className: `inline-block object-contain pointer-events-none select-none ${className}`, style: sizeStyle, loading: "lazy", onError: () => setImageError(true) })] }));
};
export default WeatherIcon;
