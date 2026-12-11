import { jsx as _jsx } from "react/jsx-runtime";
export function GalleryToast({ message }) {
  if (!message) return null;
  return _jsx("div", {
    className:
      "absolute bottom-4 left-4 right-4 z-50 p-3 rounded-2xl bg-black/90 border border-white/30 text-center text-xs font-bold text-white shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150",
    children: message,
  });
}
export default GalleryToast;
