// src/components/gallery-hooks/useGalleryPhotoUpload.ts
import { useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";

interface UseGalleryPhotoUploadOptions {
  targetSlotIndex: number;
  handleSaveToSlot: (url: string, title: string, slotIdx: number) => Promise<void>;
  applySelectedWallpaper: (url: string) => Promise<void>;
}

export function useGalleryPhotoUpload({
  targetSlotIndex,
  handleSaveToSlot,
  applySelectedWallpaper,
}: UseGalleryPhotoUploadOptions) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadPhoto = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        if (dataUrl) {
          const uploadTitle = t("custom_upload", "Custom Upload {{num}}", {
            num: targetSlotIndex + 1,
          });
          await handleSaveToSlot(dataUrl, uploadTitle, targetSlotIndex);
          await applySelectedWallpaper(dataUrl);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    },
    [targetSlotIndex, handleSaveToSlot, applySelectedWallpaper, t],
  );

  return { fileInputRef, handleUploadPhoto };
}
