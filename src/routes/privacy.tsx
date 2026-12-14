// src/routes/privacy.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import i18nSingleton, { applyPersistedLanguage } from "@/lib/i18n";
import { getCanonicalUrl } from "@/lib/constants";
import { ErrorBoundary } from "@/components/ErrorBoundary";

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
    const setMeta = (selector: string, content: string) => {
      const el = document.head.querySelector(selector);
      if (el) el.setAttribute("content", content);
    };
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
  }, [t, i18n.language]);

  return (
    <ErrorBoundary section="Privacy Policy">
      <main className="mx-auto max-w-2xl px-4 py-8 text-foreground">
        <Link
          to="/"
          className="inline-flex items-center text-sm text-muted-foreground hover:underline"
        >
          {t("privacy_back", "← Back to weather")}
        </Link>

        <h1 className="mt-4 text-3xl font-bold tracking-tight">
          {t("privacy_title", "Privacy Policy")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("privacy_updated", "Last updated: November 15, 2026")}
        </p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-foreground/90">
          <p>
            {t(
              "privacy_intro",
              "This Privacy Policy explains how My Weather Pal handles information. We are committed to private-by-default software: no mandatory accounts, no surveillance, and transparent on-device storage.",
            )}{" "}
            (Android package{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
              {ANDROID_PACKAGE}
            </code>
            )
          </p>

          {/* Section 1 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s1_title", "1. No Account Required")}
            </h2>
            <p>
              {t(
                "privacy_s1_body",
                "You can use all features of My Weather Pal without signing up, logging in, or providing personal details such as your name, email address, phone number, or social logins.",
              )}
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s2_title", "2. Weather & Location Data")}
            </h2>
            <p>
              {t(
                "privacy_s2_body",
                "When you tap the location button, the App requests your device's GPS coordinates solely to fetch live local forecasts, air quality indices, and disaster alerts for your area:",
              )}
            </p>
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
              <li>
                <strong>{t("privacy_s2_item1_label", "On-Demand Only:")}</strong>{" "}
                {t(
                  "privacy_s2_item1",
                  "Location is only accessed when you explicitly tap the GPS button. You can always choose to search for a city manually instead.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s2_item2_label", "Reverse Geocoding:")}</strong>{" "}
                {t(
                  "privacy_s2_item2",
                  "Coordinates are resolved to a readable place name using the privacy-focused Photon service.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s2_item3_label", "Zero Movement Tracking:")}</strong>{" "}
                {t(
                  "privacy_s2_item3",
                  "We do not log your movement, record travel history, or store GPS coordinates on our servers.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s2_item4_label", "Permission Controls:")}</strong>{" "}
                {t(
                  "privacy_s2_item4",
                  "You can revoke location access at any time in your device or browser settings.",
                )}
              </li>
            </ul>
          </section>

          {/* Section 3 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s3_title", "3. AI Gallery & Image Processing")}
            </h2>
            <p>
              {t(
                "privacy_s3_body",
                "My Weather Pal features an AI Watercolor Gallery that displays city landmark art, allows generating custom watercolor scenes, and supports personal background photos:",
              )}
            </p>
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
              <li>
                <strong>{t("privacy_s3_item1_label", "AI Scene Generation:")}</strong>{" "}
                {t(
                  "privacy_s3_item1",
                  "Text prompts are transmitted securely over HTTPS to synthesize artwork and are not linked to any user identity.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s3_item2_label", "User-Uploaded Photos:")}</strong>{" "}
                {t(
                  "privacy_s3_item2",
                  "Uploaded photos are processed entirely on-device and are never uploaded to cloud storage.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s3_item3_label", "Local IndexedDB Storage:")}</strong>{" "}
                {t(
                  "privacy_s3_item3",
                  "All created watercolor scenes and background photos are stored exclusively on your device inside WeatherPalArtDB.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s3_item4_label", "Device Storage Cleanup:")}</strong>{" "}
                {t(
                  "privacy_s3_item4",
                  "You can clear or export your custom artwork library at any time directly within the gallery screen.",
                )}
              </li>
            </ul>
          </section>

          {/* Section 4 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s4_title", "4. Third-Party Services")}
            </h2>
            <p>
              {t(
                "privacy_s4_body",
                "To deliver live forecasts, radar imagery, and AI artwork, the App connects over encrypted HTTPS to the following external providers:",
              )}
            </p>
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
              <li>
                <strong>Open-Meteo:</strong>{" "}
                {t(
                  "privacy_s5_openmeteo",
                  "Weather, hourly forecasts, and air quality indices. Account-free and logs no personal IP data.",
                )}
              </li>
              <li>
                <strong>Photon (Komoot):</strong>{" "}
                {t("privacy_s4_photon", "City search and reverse geocoding of coordinates.")}
              </li>
              <li>
                <strong>RainViewer:</strong>{" "}
                {t("privacy_s4_rainviewer", "Live radar map tile overlays.")}
              </li>
              <li>
                <strong>Google Pay / PayPal / Buy Me a Coffee:</strong>{" "}
                {t(
                  "privacy_s5_payments",
                  "Optional supporter donations. Payment processing is handled entirely by these providers under their own privacy policies. We do not collect or store credit card details.",
                )}
              </li>
            </ul>
          </section>

          {/* Section 5 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s5_title", "5. Google Play Data Safety Compliance")}
            </h2>
            <p>
              {t("privacy_s5_body", "In compliance with Google Play Data Safety requirements:")}
            </p>
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
              <li>
                <strong>{t("privacy_s5_item1_label", "Data Shared:")}</strong>{" "}
                {t(
                  "privacy_s5_item1",
                  "None. No personal data is shared with third parties for advertising or tracking.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s5_item2_label", "Data Collected:")}</strong>{" "}
                {t(
                  "privacy_s5_item2",
                  "Approximate or precise location is used transiently solely for weather retrieval, never linked to user identity, and never stored off-device.",
                )}
              </li>
              <li>
                <strong>{t("privacy_s5_item3_label", "Security Practices:")}</strong>{" "}
                {t(
                  "privacy_s5_item3",
                  "All network communications occur over encrypted HTTPS connections.",
                )}
              </li>
            </ul>
          </section>

          {/* Section 6 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s6_title", "6. Local Storage")}
            </h2>
            <p>
              {t(
                "privacy_s4_body",
                "The App uses your device's local storage (localStorage and IndexedDB) solely for convenience features:",
              )}
            </p>
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
              <li>{t("privacy_s6_item1", "Saved favorite cities and last searched location.")}</li>
              <li>
                {t(
                  "privacy_s6_item2",
                  "Preferred units (Celsius/Fahrenheit, km/h/mph) and interface language.",
                )}
              </li>
              <li>{t("privacy_s6_item3", "Offline cached forecast to speed up startup.")}</li>
              <li>
                {t(
                  "privacy_s6_item4",
                  "Locally saved watercolor backgrounds and unlocked artwork slots.",
                )}
              </li>
            </ul>
            <p>
              {t(
                "privacy_s4_footer",
                "You can wipe this data at any time by clearing your browser cache or resetting app storage in Android settings.",
              )}
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s7_title", "7. Children's Privacy")}
            </h2>
            <p>
              {t(
                "privacy_s7_body",
                "My Weather Pal does not knowingly collect or solicit personal information from children under 13. Because the App requires no registration and stores no personal data, no children's data is retained.",
              )}
            </p>
          </section>

          {/* Section 8 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s8_title", "8. Contact Us")}
            </h2>
            <p>
              {t(
                "privacy_s8_body",
                "If you have questions or feedback about this Privacy Policy or your data, please contact the developer via GitHub or project issue tracker.",
              )}
            </p>
          </section>

          {/* Section 9 */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s9_title", "9. Changes to This Policy")}
            </h2>
            <p>
              {t(
                "privacy_s9_body",
                "We may occasionally update this Privacy Policy as new features or data providers are integrated. Any changes will be published directly on this page.",
              )}
            </p>
          </section>

          {/* Section 10 */}
          <section className="space-y-2 border-t border-border/40 pt-4">
            <h2 className="text-lg font-semibold text-foreground">
              {t("privacy_s10_title", "10. Closing Note")}
            </h2>
            <p>
              {t(
                "privacy_s10_body",
                "My Weather Pal is built to be private by default. Your cities, settings, and artwork stay on your device, so there is no account to delete and no personal record to request.",
              )}
            </p>
          </section>
        </div>
      </main>
    </ErrorBoundary>
  );
}
