// src/components/gallery-hooks/useGalleryPhotoUpload.ts
import { useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
export function useGalleryPhotoUpload({ targetSlotIndex, handleSaveToSlot, applySelectedWallpaper, }) {
    const { t } = useTranslation();
    const fileInputRef = useRef(null);
    const handleUploadPhoto = useCallback((e) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            const dataUrl = event.target?.result;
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
    }, [targetSlotIndex, handleSaveToSlot, applySelectedWallpaper, t]);
    return { fileInputRef, handleUploadPhoto };
}
