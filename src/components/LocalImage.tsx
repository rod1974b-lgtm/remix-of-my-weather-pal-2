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
}

export function LocalImage({
  src,
  alt,
  className,
  width,
  height,
  lazy = true,
  sizes,
}: LocalImageProps) {
  const original = resolveAssetUrl(src);
  const sources = getPictureSources(src);
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);

  const img = (
    <img
      src={original}
      alt={alt}
      className={className}
      width={width}
      height={height}
      sizes={sizes}
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
    />
  );

  // Once a format source fails, render the bare original with NO <source>
  // children. Keeping them would let the browser reselect the format that just
  // 404ed, so clearing them is what actually recovers the image.
  if (fallbackToOriginal) return img;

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
