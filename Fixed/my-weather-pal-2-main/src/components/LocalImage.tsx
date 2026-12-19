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
//
// 2026-12-17: optional `fallbackGlyph` — if even the bare original cannot load
// (e.g. an older PWA image cache still lacks the file after a re-encode),
// render the glyph in place of the broken-image box the browser would draw.
// Without this a missing asset renders an empty framed rectangle, which is
// what the user saw on the guide's condition icons. The glyph degrades
// gracefully: pass an emoji and it stays meaningful, pass nothing and you get
// the same behaviour as before.

import React, { useState } from "react";
import { getPictureSources, resolveAssetUrl } from "@/lib/cdn";

interface LocalImageProps {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  /** Set false for above-the-fold images that should load immediately. */
  lazy?: boolean;
  sizes?: string;
  /**
   * Text shown when the image fails to load at all. Rendered as a centred
   * <span> with the caller's className so sizing keeps matching. Omit for
   * legacy behaviour (the raw broken <img>).
   */
  fallbackGlyph?: string;
}

export function LocalImage({
  src,
  alt,
  className,
  width,
  height,
  lazy = true,
  sizes,
  fallbackGlyph,
}: LocalImageProps) {
  const original = resolveAssetUrl(src);
  const sources = getPictureSources(src);
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // Total failure: the original did not load either. With a glyph, swap the
  // broken box for it. Without one, keep the bare <img> (old behaviour) so
  // callers that don't pass a glyph see no change.
  if (loadFailed && fallbackGlyph) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={className}
        style={
          width && height
            ? {
                width: `${width}px`,
                height: `${height}px`,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }
            : undefined
        }
      >
        {fallbackGlyph}
      </span>
    );
  }

  // Once a format source fails, render the bare original with NO <source>
  // children. Keeping them would let the browser reselect the format that just
  // 404ed, so clearing them is what actually recovers the image.
  if (fallbackToOriginal) {
    return (
      <img
        src={original}
        alt={alt}
        className={className}
        width={width}
        height={height}
        sizes={sizes}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        onError={() => setLoadFailed(true)}
      />
    );
  }

  return (
    <picture>
      {sources.map((source, index) => (
        <source key={index} srcSet={source.srcSet} type={source.type} />
      ))}
      <img
        src={original}
        alt={alt}
        className={className}
        width={width}
        height={height}
        sizes={sizes}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        onError={() => setFallbackToOriginal(true)}
      />
    </picture>
  );
}

export default LocalImage;
