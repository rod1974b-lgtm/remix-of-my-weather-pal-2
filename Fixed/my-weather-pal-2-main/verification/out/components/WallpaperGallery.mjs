import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// src/components/WallpaperGallery.tsx
import { useEffect, useState, useCallback } from "react";
import { saveWallpaperToDownloads, isIOS, isMobile } from "../lib/saveWallpaper.mjs";
export function WallpaperGallery({ open, wallpapers, startIndex = 0, onClose, onSetAsBackground }) {
  const [index, setIndex] = useState(startIndex);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (open) {
      setIndex(startIndex);
      setToast(null);
      setSaving(false);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, startIndex]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % wallpapers.length);
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + wallpapers.length) % wallpapers.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, wallpapers.length]);
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };
  const handleSave = useCallback(async () => {
    const current = wallpapers[index];
    if (!current || saving) return;
    setSaving(true);
    try {
      const result = await saveWallpaperToDownloads(current.url, `weather-pal-${current.id}`);
      showToast(result.message);
    } catch {
      showToast("Could not save. Long-press the image → Save Image.");
    } finally {
      setSaving(false);
    }
  }, [wallpapers, index, saving]);
  const handleShare = useCallback(async () => {
    await handleSave();
  }, [handleSave]);
  if (!open || wallpapers.length === 0) return null;
  const current = wallpapers[index];
  if (!current) return null;
  const saveLabel = saving
    ? "Saving…"
    : isIOS()
      ? "Save to Photos / Files"
      : isMobile()
        ? "Save to Downloads"
        : "Save to Downloads";
  return _jsxs("div", {
    className: "fixed inset-0 z-[90] bg-black/95 flex flex-col",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Wallpaper gallery",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between px-4 py-3 text-white",
        children: [
          _jsxs("div", {
            className: "min-w-0",
            children: [
              _jsx("p", { className: "font-bold truncate", children: current.title }),
              _jsxs("p", {
                className: "text-xs text-white/70 truncate",
                children: [
                  current.subtitle || `${index + 1} of ${wallpapers.length}`,
                  " \u2022 Tap Save \u2014 works on iPhone + Android",
                ],
              }),
            ],
          }),
          _jsx("button", {
            onClick: onClose,
            className:
              "shrink-0 ml-3 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xl cursor-pointer",
            "aria-label": "Close gallery",
            children: "\u2715",
          }),
        ],
      }),
      _jsxs("div", {
        className: "flex-1 relative flex items-center justify-center overflow-hidden px-2",
        children: [
          _jsx("img", {
            src: current.url,
            alt: current.title,
            className: "max-h-full max-w-full object-contain rounded-xl shadow-2xl",
            draggable: false,
          }),
          wallpapers.length > 1 &&
            _jsxs(_Fragment, {
              children: [
                _jsx("button", {
                  onClick: () => setIndex((i) => (i - 1 + wallpapers.length) % wallpapers.length),
                  className:
                    "absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl flex items-center justify-center cursor-pointer",
                  "aria-label": "Previous wallpaper",
                  children: "\u2039",
                }),
                _jsx("button", {
                  onClick: () => setIndex((i) => (i + 1) % wallpapers.length),
                  className:
                    "absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl flex items-center justify-center cursor-pointer",
                  "aria-label": "Next wallpaper",
                  children: "\u203A",
                }),
              ],
            }),
        ],
      }),
      wallpapers.length > 1 &&
        _jsx("div", {
          className: "flex gap-2 overflow-x-auto px-4 py-2",
          children: wallpapers.map((w, i) =>
            _jsx(
              "button",
              {
                onClick: () => setIndex(i),
                className: `shrink-0 w-16 h-10 rounded-lg overflow-hidden ring-2 cursor-pointer ${i === index ? "ring-amber-400" : "ring-transparent opacity-60"}`,
                children: _jsx("img", {
                  src: w.url,
                  alt: w.title,
                  className: "w-full h-full object-cover",
                }),
              },
              w.id,
            ),
          ),
        }),
      _jsxs("div", {
        className: "p-4 bg-black/40 backdrop-blur",
        children: [
          _jsxs("div", {
            className: "flex gap-2 max-w-md mx-auto",
            children: [
              _jsx("button", {
                onClick: handleSave,
                disabled: saving,
                className:
                  "flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-white font-bold py-3.5 px-4 rounded-full shadow-lg active:scale-[0.98] transition cursor-pointer",
                children: saving ? "⏳ Saving…" : `⬇️ ${saveLabel}`,
              }),
              _jsx("button", {
                onClick: handleShare,
                disabled: saving,
                className:
                  "px-4 py-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer",
                children: "\u2197 Share",
              }),
              onSetAsBackground &&
                _jsx("button", {
                  onClick: () => onSetAsBackground(current),
                  className:
                    "px-4 py-3.5 rounded-full bg-white text-black font-semibold cursor-pointer",
                  children: "Set BG",
                }),
            ],
          }),
          _jsx("p", {
            className: "text-center text-[11px] text-white/60 mt-2 leading-relaxed",
            children: isIOS()
              ? "iPhone: Tap Save → Share sheet → Save Image or Save to Files. Safari cannot download directly."
              : "Android / Desktop: Saves straight to Downloads. If a new tab opens, long-press → Download image.",
          }),
          toast &&
            _jsx("div", {
              className: "mt-2 text-center text-xs text-amber-300 font-medium animate-pulse",
              children: toast,
            }),
        ],
      }),
    ],
  });
}
