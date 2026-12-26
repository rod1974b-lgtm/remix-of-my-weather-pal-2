// src/components/gallery-hooks/useGalleryActions.ts
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  applyCustomWallpaper,
  saveArtImageToDevice,
  saveSavedArtworks,
} from "@/lib/wallpaperStorage";
import { StorageQuotaError } from "@/lib/storageQuota";
import { realPhotoTitle } from "@/lib/realLandmarks";
import type { SavedItem } from "@/lib/wallpaperStorage";
import type { RealLandmarkPhoto } from "@/lib/realLandmarks";

interface UseGalleryActionsOptions {
  activeCity: string;
  activeCountry: string;
  savedArtworks: SavedItem[];
  setSavedArtworks: React.Dispatch<React.SetStateAction<SavedItem[]>>;
  onApplyBackground?: (url: string) => void;
  showToast: (msg: string) => void;
}

type WallpaperInput = RealLandmarkPhoto | SavedItem | string;

function isRealLandmarkPhoto(value: WallpaperInput): value is RealLandmarkPhoto {
  return typeof value === "object" && value !== null && "fileTitle" in value;
}
function isSavedItem(value: WallpaperInput): value is SavedItem {
  return typeof value === "object" && value !== null && "slotIndex" in value;
}

export function useGalleryActions({
  activeCity,
  activeCountry,
  savedArtworks,
  setSavedArtworks,
  onApplyBackground,
  showToast,
}: UseGalleryActionsOptions) {
  const { t } = useTranslation();

  const extractUrl = (photo: WallpaperInput): string =>
    typeof photo === "string" ? photo : photo.url;

  const extractTitle = (photo: WallpaperInput): string => {
    if (typeof photo === "string") return photo;
    if (isRealLandmarkPhoto(photo) && photo.fileTitle) return realPhotoTitle(photo.fileTitle);
    if (isSavedItem(photo) && photo.title) return photo.title;
    return photo.url;
  };

  const applySelectedWallpaper = useCallback(
    async (photo: WallpaperInput): Promise<void> => {
      const url = extractUrl(photo);
      try {
        await applyCustomWallpaper(activeCity, activeCity, url);
        if (onApplyBackground) {
          onApplyBackground(url);
        }
        showToast(t("wallpaper_applied", "Wallpaper updated successfully! ✨"));
      } catch (err) {
        // 2026-12-26: the device quota guard (lib/storageQuota.ts) throws a
        // StorageQuotaError when a real navigator.storage.estimate() shows no
        // headroom. Surface that specifically, pointing at the Clear Cache
        // escape hatch in AppMenu. Reuse keys already translated in all 14
        // locales (storage_warning + clear_cache_btn) so no new i18n keys are
        // introduced and the i18n key-count test stays green.
        if (err instanceof StorageQuotaError) {
          showToast(`${t("storage_warning")} → ${t("clear_cache_btn")}`);
        } else {
          showToast(t("wallpaper_apply_failed", "Failed to apply wallpaper."));
        }
      }
    },
    [activeCity, onApplyBackground, showToast, t],
  );

  const handleDownload = useCallback(
    async (photo: WallpaperInput) => {
      const url = extractUrl(photo);
      const title = extractTitle(photo);
      try {
        await saveArtImageToDevice(
          url,
          `${title.toLowerCase().replace(/\s+/g, "_")}_wallpaper.jpg`,
        );
        showToast(t("wallpaper_downloaded", "Image saved to device! 📥"));
      } catch {
        showToast(t("download_failed", "Could not download image."));
      }
    },
    [showToast, t],
  );

  const handleSaveToSlot = useCallback(
    async (url: string, title: string, slotIdx: number): Promise<void> => {
      const newItem: SavedItem = {
        id: `slot-${slotIdx}-${Date.now()}`,
        url,
        title,
        timestamp: Date.now(),
        slotIndex: slotIdx,
      };
      const updated = [...savedArtworks.filter((item) => item.slotIndex !== slotIdx), newItem];
      try {
        // 2026-12-26: saveSavedArtworks now runs the quota guard before writing
        // the multi-MB saved-artworks payload; a refused write throws
        // StorageQuotaError and must not leave the optimistic state in place.
        await saveSavedArtworks(updated);
      } catch (err) {
        if (err instanceof StorageQuotaError) {
          showToast(`${t("storage_warning")} → ${t("clear_cache_btn")}`);
        } else {
          showToast(t("wallpaper_apply_failed", "Failed to apply wallpaper."));
        }
        return;
      }
      setSavedArtworks(updated);
      showToast(t("slot_saved", "Saved to Wallpaper Slot {{slot}}! 🖼️", { slot: slotIdx + 1 }));
    },
    [savedArtworks, setSavedArtworks, showToast, t],
  );

  return { applySelectedWallpaper, handleDownload, handleSaveToSlot };
}
