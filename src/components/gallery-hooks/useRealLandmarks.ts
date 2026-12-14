// src/components/gallery-hooks/useRealLandmarks.ts
//
// Fetch state for the "real photos" half of the gallery's Landmarks tab.
//
// The tab used to render one list. It now shows the same city two ways: the
// curated watercolors (bundled, offline) and real Commons photographs of the
// landmarks (network, attributed). Which one is displayed is a persisted
// preference owned by useAiGalleryModal — this hook only answers "what did
// Commons say about this city", because that is the only part that can fail.
//
// Status is explicit ("idle" | "loading" | "ready" | "failed") rather than a
// boolean, so the tab can tell "still fetching" apart from "fetched, and this
// city genuinely has nothing on Commons" apart from "the request failed". Those
// three need different messages, and a single `loading` flag collapses them.
import { useCallback, useEffect, useState } from "react";
import { getRealLandmarkPhotos } from "@/lib/realLandmarks";
import type { RealLandmarkPhoto } from "@/lib/realLandmarks";

export interface UseRealLandmarksOptions {
  /** Fetch only while the Landmarks tab is showing the real-photo style. */
  isActive: boolean;
  city: string;
  country?: string;
  lat?: number;
  lon?: number;
}

export function useRealLandmarks({ isActive, city, country, lat, lon }: UseRealLandmarksOptions) {
  const [photos, setPhotos] = useState<RealLandmarkPhoto[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  // Bumped by retry() so a failed lookup can be re-run without any prop changing.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isActive) return;
    if (!city) {
      setPhotos([]);
      setStatus("ready");
      return;
    }

    // A cached city resolves synchronously inside getRealLandmarkPhotos, but the
    // promise still resolves a tick later, so "loading" is set first and the tab
    // never renders an empty grid for a city whose photos it already has.
    let cancelled = false;
    setStatus("loading");
    getRealLandmarkPhotos(city, country, lat, lon)
      .then((result) => {
        if (cancelled) return;
        setPhotos(result);
        setStatus("ready");
      })
      .catch(() => {
        // getRealLandmarkPhotos is documented never to reject. This is the floor,
        // not the plan: a rejected gallery fetch must not surface as a crash.
        if (cancelled) return;
        setPhotos([]);
        setStatus("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [isActive, city, country, lat, lon, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { photos, status, retry };
}
