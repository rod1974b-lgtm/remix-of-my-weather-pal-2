import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/routes/privacy.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import i18nSingleton, { applyPersistedLanguage } from "../lib/i18n.mjs";
import { getCanonicalUrl } from "../lib/constants.mjs";
import { ErrorBoundary } from "../components/ErrorBoundary.mjs";
// Read the user's saved language at head() time (runs on server + client) so the
// static meta tags are not permanently English for non-English users. The Privacy
// component below re-syncs them via useEffect on language change.
function persistedMeta() {
  try {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("weather:lang") || localStorage.getItem("i18nextLng");
      if (stored && stored !== "en") return stored;
    }
  } catch {
    /* intentionally ignored */
  }
  return "en";
}
export const Route = createFileRoute("/privacy")({
  head: () => {
    const lang = persistedMeta();
    // Prefer the translated locale key if present; fall back to English.
    let title = "Privacy Policy — My Weather Pal";
    let desc =
      "Privacy Policy for My Weather Pal: private local weather, AI watercolor generation, on-device IndexedDB storage, and Google Play Data Safety.";
    const canonicalUrl = getCanonicalUrl("/privacy");
    try {
      // i18n is initialized synchronously at import time in src/lib/i18n.ts.
      if (i18nSingleton && typeof i18nSingleton.t === "function") {
        title = i18nSingleton.t("privacy_meta_title", title);
        desc = i18nSingleton.t("privacy_meta_desc", desc);
      }
    } catch {
      /* intentionally ignored */
    }
    void lang;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description: desc,
      url: canonicalUrl,
      publisher: {
        "@type": "Organization",
        name: "My Weather Pal",
        url: canonicalUrl,
      },
      mainEntity: {
        "@type": "CreativeWork",
        name: "My Weather Pal Privacy Policy",
        description: desc,
      },
    };
    return {
      title,
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "My Weather Pal" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "robots", content: "index, follow" },
        { name: "theme-color", content: "#0284c7" },
      ],
      links: [
        { rel: "canonical", href: canonicalUrl },
        { rel: "alternate", hrefLang: "en", href: canonicalUrl },
      ],
      scripts: [
        {
          type: "application/ld+json",
          innerHTML: JSON.stringify(jsonLd),
        },
      ],
    };
  },
  component: Privacy,
});
const ANDROID_PACKAGE = "co.median.android.odeqrey";
function Privacy() {
  const { t, i18n } = useTranslation();
  // The route's static head() is English-only, so keep the browser tab title and
  // social preview text in step with the chosen language.
  useEffect(() => {
    applyPersistedLanguage();
    const title = t("privacy_meta_title", "Privacy Policy — My Weather Pal");
    const desc = t(
      "privacy_meta_desc",
      "Privacy Policy for My Weather Pal: private local weather, AI watercolor generation, on-device IndexedDB storage, and Google Play Data Safety.",
    );
    document.title = title;
    const setMeta = (selector, content) => {
      const el = document.head.querySelector(selector);
      if (el) el.setAttribute("content", content);
    };
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
  }, [t, i18n.language]);
  return _jsx(ErrorBoundary, {
    section: "Privacy Policy",
    children: _jsxs("main", {
      className: "mx-auto max-w-2xl px-4 py-8 text-foreground",
      children: [
        _jsx(Link, {
          to: "/",
          className: "inline-flex items-center text-sm text-muted-foreground hover:underline",
          children: t("privacy_back", "← Back to weather"),
        }),
        _jsx("h1", {
          className: "mt-4 text-3xl font-bold tracking-tight",
          children: t("privacy_title", "Privacy Policy"),
        }),
        _jsx("p", {
          className: "mt-2 text-sm text-muted-foreground",
          children: t("privacy_updated", "Last updated: November 15, 2026"),
        }),
        _jsxs("div", {
          className: "mt-6 space-y-6 text-sm leading-relaxed text-foreground/90",
          children: [
            _jsxs("p", {
              children: [
                t(
                  "privacy_intro",
                  "This Privacy Policy explains how My Weather Pal handles information. We are committed to private-by-default software: no mandatory accounts, no surveillance, and transparent on-device storage.",
                ),
                " ",
                "(Android package",
                " ",
                _jsx("code", {
                  className: "rounded bg-muted px-1.5 py-0.5 text-xs font-mono",
                  children: ANDROID_PACKAGE,
                }),
                ")",
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s1_title", "1. No Account Required"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s1_body",
                    "You can use all features of My Weather Pal without signing up, logging in, or providing personal details such as your name, email address, phone number, or social logins.",
                  ),
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s2_title", "2. Weather & Location Data"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s2_body",
                    "When you tap the location button, the App requests your device's GPS coordinates solely to fetch live local forecasts, air quality indices, and disaster alerts for your area:",
                  ),
                }),
                _jsxs("ul", {
                  className: "list-disc space-y-1 pl-6 text-muted-foreground",
                  children: [
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s2_item1_label", "On-Demand Only:"),
                        }),
                        " ",
                        t(
                          "privacy_s2_item1",
                          "Location is only accessed when you explicitly tap the GPS button. You can always choose to search for a city manually instead.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s2_item2_label", "Reverse Geocoding:"),
                        }),
                        " ",
                        t(
                          "privacy_s2_item2",
                          "Coordinates are resolved to a readable place name using the privacy-focused Photon service.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s2_item3_label", "Zero Movement Tracking:"),
                        }),
                        " ",
                        t(
                          "privacy_s2_item3",
                          "We do not log your movement, record travel history, or store GPS coordinates on our servers.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s2_item4_label", "Permission Controls:"),
                        }),
                        " ",
                        t(
                          "privacy_s2_item4",
                          "You can revoke location access at any time in your device or browser settings.",
                        ),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s3_title", "3. AI Gallery & Image Processing"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s3_body",
                    "My Weather Pal features an AI Watercolor Gallery that displays city landmark art, allows generating custom watercolor scenes, and supports personal background photos:",
                  ),
                }),
                _jsxs("ul", {
                  className: "list-disc space-y-1 pl-6 text-muted-foreground",
                  children: [
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s3_item1_label", "AI Scene Generation:"),
                        }),
                        " ",
                        t(
                          "privacy_s3_item1",
                          "Text prompts are transmitted securely over HTTPS to synthesize artwork and are not linked to any user identity.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s3_item2_label", "User-Uploaded Photos:"),
                        }),
                        " ",
                        t(
                          "privacy_s3_item2",
                          "Uploaded photos are processed entirely on-device and are never uploaded to cloud storage.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s3_item3_label", "Local IndexedDB Storage:"),
                        }),
                        " ",
                        t(
                          "privacy_s3_item3",
                          "All created watercolor scenes and background photos are stored exclusively on your device inside WeatherPalArtDB.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s3_item4_label", "Device Storage Cleanup:"),
                        }),
                        " ",
                        t(
                          "privacy_s3_item4",
                          "You can clear or export your custom artwork library at any time directly within the gallery screen.",
                        ),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s4_title", "4. Third-Party Services"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s4_body",
                    "To deliver live forecasts, radar imagery, and AI artwork, the App connects over encrypted HTTPS to the following external providers:",
                  ),
                }),
                _jsxs("ul", {
                  className: "list-disc space-y-1 pl-6 text-muted-foreground",
                  children: [
                    _jsxs("li", {
                      children: [
                        _jsx("strong", { children: "Open-Meteo:" }),
                        " ",
                        t(
                          "privacy_s4_openmeteo",
                          "Weather, hourly forecasts, and air quality indices. Account-free and logs no personal IP data.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", { children: "Photon (Komoot):" }),
                        " ",
                        t("privacy_s4_photon", "City search and reverse geocoding of coordinates."),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", { children: "RainViewer:" }),
                        " ",
                        t("privacy_s4_rainviewer", "Live radar map tile overlays."),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", { children: "Google Pay / PayPal / Buy Me a Coffee:" }),
                        " ",
                        t(
                          "privacy_s4_payments",
                          "Optional supporter donations. Payment processing is handled entirely by these providers under their own privacy policies. We do not collect or store credit card details.",
                        ),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s5_title", "5. Google Play Data Safety Compliance"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s5_body",
                    "In compliance with Google Play Data Safety requirements:",
                  ),
                }),
                _jsxs("ul", {
                  className: "list-disc space-y-1 pl-6 text-muted-foreground",
                  children: [
                    _jsxs("li", {
                      children: [
                        _jsx("strong", { children: t("privacy_s5_item1_label", "Data Shared:") }),
                        " ",
                        t(
                          "privacy_s5_item1",
                          "None. No personal data is shared with third parties for advertising or tracking.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s5_item2_label", "Data Collected:"),
                        }),
                        " ",
                        t(
                          "privacy_s5_item2",
                          "Approximate or precise location is used transiently solely for weather retrieval, never linked to user identity, and never stored off-device.",
                        ),
                      ],
                    }),
                    _jsxs("li", {
                      children: [
                        _jsx("strong", {
                          children: t("privacy_s5_item3_label", "Security Practices:"),
                        }),
                        " ",
                        t(
                          "privacy_s5_item3",
                          "All network communications occur over encrypted HTTPS connections.",
                        ),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s6_title", "6. Local Storage"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s6_body",
                    "The App uses your device's local storage (localStorage and IndexedDB) solely for convenience features:",
                  ),
                }),
                _jsxs("ul", {
                  className: "list-disc space-y-1 pl-6 text-muted-foreground",
                  children: [
                    _jsx("li", {
                      children: t(
                        "privacy_s6_item1",
                        "Saved favorite cities and last searched location.",
                      ),
                    }),
                    _jsx("li", {
                      children: t(
                        "privacy_s6_item2",
                        "Preferred units (Celsius/Fahrenheit, km/h/mph) and interface language.",
                      ),
                    }),
                    _jsx("li", {
                      children: t(
                        "privacy_s6_item3",
                        "Offline cached forecast to speed up startup.",
                      ),
                    }),
                    _jsx("li", {
                      children: t(
                        "privacy_s6_item4",
                        "Locally saved watercolor backgrounds and unlocked artwork slots.",
                      ),
                    }),
                  ],
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s6_clear",
                    "You can wipe this data at any time by clearing your browser cache or resetting app storage in Android settings.",
                  ),
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s7_title", "7. Children's Privacy"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s7_body",
                    "My Weather Pal does not knowingly collect or solicit personal information from children under 13. Because the App requires no registration and stores no personal data, no children's data is retained.",
                  ),
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s8_title", "8. Contact Us"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s8_body",
                    "If you have questions or feedback about this Privacy Policy or your data, please contact the developer via GitHub or project issue tracker.",
                  ),
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s9_title", "9. Changes to This Policy"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s9_body",
                    "We may occasionally update this Privacy Policy as new features or data providers are integrated. Any changes will be published directly on this page.",
                  ),
                }),
              ],
            }),
            _jsxs("section", {
              className: "space-y-2 border-t border-border/40 pt-4",
              children: [
                _jsx("h2", {
                  className: "text-lg font-semibold text-foreground",
                  children: t("privacy_s10_title", "10. Closing Note"),
                }),
                _jsx("p", {
                  children: t(
                    "privacy_s10_body",
                    "My Weather Pal is built to be private by default. Your cities, settings, and artwork stay on your device, so there is no account to delete and no personal record to request.",
                  ),
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  });
}
