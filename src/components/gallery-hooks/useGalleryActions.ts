// src/components/gallery-hooks/useGalleryActions.ts
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  applyCustomWallpaper,
  saveArtImageToDevice,
  saveSavedArtworks,
} from "@/lib/wallpaperStorage";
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
      } catch {
        showToast(t("wallpaper_apply_failed", "Failed to apply wallpaper."));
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
      await saveSavedArtworks(updated);
      setSavedArtworks(updated);
      showToast(t("slot_saved", "Saved to Wallpaper Slot {{slot}}! 🖼️", { slot: slotIdx + 1 }));
    },
    [savedArtworks, setSavedArtworks, showToast, t],
  );

  return { applySelectedWallpaper, handleDownload, handleSaveToSlot };
}
