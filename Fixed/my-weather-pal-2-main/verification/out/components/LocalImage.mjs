import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/LocalImage.tsx
// <picture> wrapper for images that live in public/.
//
// Emits AVIF then WebP then the original, so the browser picks the smallest
// format it supports. getPictureSources() only produces distinct formats for
// assets listed in cdn.ts LOCAL_IMAGE_STEMS; for anything else it returns the
// same URL three times, which is harmless (the browser uses the <img>).
//
// Falls back to the original path once if the chosen format 404s, guarded so an
// erroring fallback cannot loop.
import { useState } from "react";
import { getPictureSources, resolveAssetUrl } from "../lib/cdn.mjs";
export function LocalImage({ src, alt, className, width, height, lazy = true, sizes }) {
  const original = resolveAssetUrl(src);
  const sources = getPictureSources(src);
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
  const img = _jsx("img", {
    src: original,
    alt: alt,
    className: className,
    width: width,
    height: height,
    sizes: sizes,
    loading: lazy ? "lazy" : "eager",
    decoding: "async",
  });
  // Once a format source fails, render the bare original with NO <source>
  // children. Keeping them would let the browser reselect the format that just
  // 404ed, so clearing them is what actually recovers the image.
  if (fallbackToOriginal) return img;
  return _jsxs("picture", {
    children: [
      sources.map((source, index) =>
        _jsx("source", { srcSet: source.srcSet, type: source.type }, index),
      ),
      _jsx("img", {
        src: original,
        alt: alt,
        className: className,
        width: width,
        height: height,
        sizes: sizes,
        loading: lazy ? "lazy" : "eager",
        decoding: "async",
        onError: () => setFallbackToOriginal(true),
      }),
    ],
  });
}
export default LocalImage;
