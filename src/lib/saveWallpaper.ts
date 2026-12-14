// src/lib/saveWallpaper.ts
// FREE fix for: Gallery opens wallpaper but Save to Downloads does nothing on phone
// Fix: fetch -> blob -> try Capacitor (if installed) -> try navigator.share with File (iOS/Android) -> try <a download> blob -> fallback open in new tab + long-press

import i18n from "@/lib/i18n";

export type SaveStatus = "saved" | "shared" | "opened" | "error";

export interface SaveResult {
  status: SaveStatus;
  message: string;
}

/**
 * Minimal shapes for the Capacitor plugins this file uses. Capacitor is an
 * optional runtime dependency injected into `window`, so it is not in the
 * TypeScript lib — describing it here avoids `window as any`.
 */
interface CapacitorFilesystem {
  writeFile(opts: { path: string; data: string; directory: string }): Promise<{ uri: string }>;
}
interface CapacitorShare {
  share(opts: { title: string; url: string; dialogTitle: string }): Promise<void>;
}
interface CapacitorDirectory {
  Cache: string;
  Documents?: string;
}
interface CapacitorBridge {
  Plugins?: {
    Filesystem?: CapacitorFilesystem;
    Share?: CapacitorShare;
    /** Capacitor's Directory enum object (Directory.Cache, .Documents, …). */
    Directory?: CapacitorDirectory;
  };
}
interface CapacitorWindow extends Window {
  Capacitor?: CapacitorBridge;
}

// navigator.share / navigator.canShare are declared on Navigator by the
// TypeScript DOM lib, so no custom interface or `as any` is needed. Older
// browsers that predate Web Share still lack them at runtime, which is what
// the typeof guards in tryWebShare() handle.

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/.test(navigator.userAgent);
}

export function isMobile(): boolean {
  return (
    isIOS() ||
    isAndroid() ||
    (typeof navigator !== "undefined" && /Mobi|Mobile/.test(navigator.userAgent))
  );
}

export function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function cleanFileName(name: string, fallback = "weather-pal-wallpaper"): string {
  const cleaned =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || fallback;
  return cleaned.endsWith(".jpg") || cleaned.endsWith(".png") || cleaned.endsWith(".webp")
    ? cleaned
    : `${cleaned}.jpg`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      resolve(res.split(",")[1] || res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(",");
    const header = parts[0];
    const data = parts[1];
    if (!header || !data) return null;

    const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
    if (header.includes("base64")) {
      const bin = atob(data);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    }
    return new Blob([decodeURIComponent(data)], { type: mime });
  } catch {
    return null;
  }
}

async function canvasFallbackBlob(imageUrl: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
    setTimeout(() => resolve(null), 8000);
  });
}

export async function urlToBlob(imageUrl: string): Promise<Blob | null> {
  if (imageUrl.startsWith("data:")) {
    return dataUrlToBlob(imageUrl);
  }
  try {
    const res = await fetch(imageUrl, { mode: "cors", credentials: "omit" });
    if (res.ok) {
      const blob = await res.blob();
      if (blob.size > 0) return blob;
    }
  } catch {
    /* intentionally ignored */
  }
  return await canvasFallbackBlob(imageUrl);
}

async function tryCapacitorSave(blob: Blob, fileName: string): Promise<boolean> {
  try {
    const cap = (window as CapacitorWindow).Capacitor;
    if (!cap || !cap.Plugins?.Filesystem) return false;
    const { Filesystem, Directory } = cap.Plugins;
    // Older Capacitor builds expose Filesystem without the Directory enum.
    // Previously Directory.Cache threw and the catch returned false; guarding
    // here keeps that outcome explicit instead of relying on a thrown TypeError.
    if (!Directory) return false;
    const base64 = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
    });
    if (cap.Plugins.Share) {
      await cap.Plugins.Share.share({
        title: "Weather Pal Wallpaper",
        url: saved.uri,
        dialogTitle: "Save wallpaper",
      });
      return true;
    }
    window.open(saved.uri, "_blank");
    return true;
  } catch {
    return false;
  }
}

async function tryWebShare(blob: Blob, fileName: string): Promise<boolean> {
  try {
    // Web Share is declared on Navigator in the DOM lib but absent at runtime on
    // older browsers, so guard with typeof rather than casting.
    if (typeof navigator === "undefined") return false;
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      return false;
    }
    const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
    if (!navigator.canShare({ files: [file] })) return false;
    await navigator.share({
      files: [file],
      title: "Weather Pal Wallpaper",
      text: "My Weather Pal wallpaper",
    });
    return true;
  } catch (err) {
    // The user dismissing the share sheet is not a failure.
    if (err instanceof Error && err.name === "AbortError") return true;
    return false;
  }
}

function anchorDownload(blob: Blob, fileName: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export async function saveWallpaperToDownloads(
  imageUrl: string,
  rawFileName: string,
  options?: { mode?: "download" | "share" },
): Promise<SaveResult> {
  const fileName = cleanFileName(rawFileName);

  if (!imageUrl) {
    return { status: "error", message: i18n.t("save_no_image", "No image to save.") };
  }

  const blob = await urlToBlob(imageUrl);

  if (!blob) {
    window.open(imageUrl, "_blank", "noopener,noreferrer");
    return {
      status: "opened",
      message: isIOS()
        ? i18n.t("save_opened_ios", "Opened in new tab. Long-press the image → Save to Photos.")
        : i18n.t(
            "save_opened_android",
            "Opened in new tab. Long-press the image → Download image / Save.",
          ),
    };
  }

  if (await tryCapacitorSave(blob, fileName)) {
    return {
      status: "saved",
      message: i18n.t("save_saved_all", "Saved! Check Photos / Gallery / Downloads."),
    };
  }

  const mode = options?.mode || (isMobile() ? "share" : "download");

  if (mode === "share" || isIOS()) {
    if (await tryWebShare(blob, fileName)) {
      return {
        status: "shared",
        message: isIOS()
          ? i18n.t("save_share_sheet_ios", "Share sheet opened. Tap Save Image or Save to Files.")
          : i18n.t(
              "save_share_sheet_android",
              "Share sheet opened. Tap Save to Downloads / Save to Files.",
            ),
      };
    }
  }

  if (isInIframe()) {
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    return {
      status: "opened",
      message: isIOS()
        ? i18n.t(
            "save_opened_iframe_ios",
            "Opened in new tab (preview blocks download). Long-press → Save to Photos.",
          )
        : i18n.t(
            "save_opened_iframe_android",
            "Opened in new tab (preview blocks download). Long-press → Download image.",
          ),
    };
  }

  if (anchorDownload(blob, fileName)) {
    return {
      status: "saved",
      message: i18n.t("save_saved_downloads", "Saved to Downloads! Check your Downloads folder."),
    };
  }

  if (await tryWebShare(blob, fileName)) {
    return {
      status: "shared",
      message: isIOS()
        ? i18n.t("save_share_sheet_ios", "Share sheet opened. Tap Save Image or Save to Files.")
        : i18n.t(
            "save_share_sheet_android",
            "Share sheet opened. Tap Save to Downloads / Save to Files.",
          ),
    };
  }

  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank", "noopener,noreferrer");
  return {
    status: "opened",
    message: isIOS()
      ? i18n.t("save_opened_ios", "Opened in new tab. Long-press the image → Save to Photos.")
      : i18n.t(
          "save_opened_android",
          "Opened in new tab. Long-press the image → Download image / Save.",
        ),
  };
}
