import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getAllAvailableArtworks, landmarkTitleFor } from "../lib/aiWatercolorGenerator.mjs";
import { getLocalizedCity } from "../lib/placeLocalization.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";
export function GalleryCityTab({
  activeCity,
  activeCountry,
  activeCode,
  onApplyWallpaper,
  onDownload,
  i18nLanguage,
}) {
  const { t } = useTranslation();
  const cityArtworks = getAllAvailableArtworks(activeCity, activeCode);
  return _jsxs("div", {
    className: "space-y-4",
    role: "list",
    "aria-label": t("curated_landmarks_label", "Curated Landmark Wallpapers"),
    children: [
      _jsx("p", {
        className: "text-xs text-white/70",
        children: t(
          "city_gallery_desc",
          "Authentic watercolor paintings and scenic backdrops matching the current atmospheric conditions in {{city}}.",
          { city: getLocalizedCity(activeCity, i18nLanguage) },
        ),
      }),
      _jsx("div", {
        className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
        children: cityArtworks.map((url, idx) => {
          const title =
            landmarkTitleFor(url) ?? `${getLocalizedCity(activeCity, i18nLanguage)} #${idx + 1}`;
          const cdnUrl = resolveAssetUrl(url);
          const pictureSources = getPictureSources(url);
          const fallbackUrl = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
          return _jsxs(
            "div",
            {
              role: "listitem",
              className:
                "group relative rounded-2xl overflow-hidden bg-black/40 border border-white/10 hover:border-white/30 transition shadow-lg flex flex-col",
              children: [
                _jsxs("div", {
                  className: "relative aspect-video w-full overflow-hidden bg-zinc-800",
                  children: [
                    _jsxs("picture", {
                      children: [
                        pictureSources.map((source, si) =>
                          _jsx("source", { srcSet: source.srcSet, type: source.type }, si),
                        ),
                        _jsx("img", {
                          src: cdnUrl,
                          alt: title,
                          className:
                            "w-full h-full object-cover group-hover:scale-105 transition-transform duration-500",
                          loading: "lazy",
                          onError: (e) => {
                            const target = e.currentTarget;
                            if (!target.src.includes("/backgrounds/vibrant/")) {
                              target.src = fallbackUrl;
                            }
                          },
                        }),
                      ],
                    }),
                    _jsx("div", {
                      className:
                        "absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80",
                      "aria-hidden": "true",
                    }),
                    _jsx("div", {
                      className: "absolute bottom-2 left-2 right-2",
                      children: _jsx("h4", {
                        className: "text-xs font-bold text-white drop-shadow-md",
                        children: title,
                      }),
                    }),
                  ],
                }),
                _jsxs("div", {
                  className: "p-2.5 flex items-center gap-2 bg-black/50 mt-auto",
                  children: [
                    _jsx("button", {
                      type: "button",
                      onClick: () => onApplyWallpaper(url),
                      className:
                        "flex-1 py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold text-white transition cursor-pointer",
                      "aria-label": t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", {
                        title,
                      }),
                      children: t("btn_apply_wallpaper", "Apply"),
                    }),
                    _jsxs("button", {
                      type: "button",
                      onClick: () => onDownload(url, title),
                      className:
                        "p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs transition cursor-pointer",
                      "aria-label": t("download_aria", "Download {{title}}", { title }),
                      children: [
                        _jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCE5" }),
                        _jsx("span", { className: "sr-only", children: t("download", "Download") }),
                      ],
                    }),
                  ],
                }),
              ],
            },
            `${url}-${idx}`,
          );
        }),
      }),
    ],
  });
}
export default GalleryCityTab;
