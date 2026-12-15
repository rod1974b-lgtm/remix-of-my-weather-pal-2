# My Weather Pal — Production Notes, Deployment & Lovable AI Guide

> **Version:** 2.0 (Lovable AI Build)  
> **Last Updated:** 2026-12-04  
> **Architecture:** TanStack Start + React 19 + TypeScript (Strict) + Tailwind v4 + i18n (14 Languages)

---

## 💡 LOVABLE AI DEVELOPMENT NOTES & PROMPTING GUIDE

When continuing development on this project using **Lovable AI**, avoid vague or underspecified prompts. Use precise technical instructions that specify file paths, component boundaries, and architecture rules.

### 🎯 Prompt Copy/Paste Cheatsheet

| Task Goal                    | ❌ Bad Prompt               | ✅ Effective Lovable Prompt                                                                                                                                                             |
| :--------------------------- | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Component Refactoring**    | "Fix the weather component" | `"Split WeatherView.tsx into separate modular components: WeatherHero, HourlyForecastStrip, DailyForecast, and Modals. Keep all state management in WeatherView and pass typed props."` |
| **Translation Clean-up**     | "Clean up translations"     | `"Create a shared i18n namespace system to eliminate duplicate translation dictionaries between alertTranslations.ts, OutdoorActivityPlanner.tsx, and locales/en.json."`                |
| **Performance Optimization** | "Make it faster"            | `"Add React.lazy() and Suspense for all modal components (AiGalleryModal, PaymentModal, WeatherGuideModal, WeatherPostcardModal) to shrink the initial bundle size."`                   |
| **Storage & Cache Fixes**    | "Fix cache issues"          | `"Implement localStorage quota monitoring with user-facing storage indicator and cache clearing function in AppMenu.tsx. Store large wallpaper assets in IndexedDB."`                   |
| **Unit Testing**             | "Add tests"                 | `"Add Vitest unit tests for weather.ts (fetchWeather, caching, normalization), monetization.ts (unlockTierDirectly, processPaymentReturnParams), and astronomy.ts using Vitest."`       |
| **Environment URLs**         | "Fix hardcoded URLs"        | `"Replace hardcoded production origins in monetization.ts with import.meta.env.VITE_APP_URL and window.location.origin fallbacks."`                                                     |
| **Error Boundaries**         | "Fix crashes"               | `"Wrap WeatherView, OutdoorActivityPlanner, and WeatherAlertWatcher in React ErrorBoundary components so a failure in one section doesn't crash the entire app."`                       |
| **CI/CD Setup**              | "Add CI"                    | `"Create a GitHub Actions workflow (.github/workflows/ci.yml) that runs tsc --noEmit, eslint, vitest, and vite build on every push."`                                                   |

---

## 🔒 PROTECTED AREAS & ARCHITECTURE RULES

### 1. AI Gallery

- **Rule:** Do NOT rewrite `src/components/AIGallery.tsx` or `AiGalleryModal.tsx` logic without explicit intent.
- **Data Source:** Gallery image URLs, filters, and grid logic must remain intact.
- **If adding features:** Read the gallery data; do not rewrite or replace it.

### 2. Translations & Internationalization (14 Languages)

- **Supported Locales:** `en`, `th`, `es`, `ja`, `zh`, `hi`, `fr`, `de`, `pt`, `ru`, `ar`, `ko`, `id`, `vi`.
- **RTL Support:** `ar` (Arabic) uses Right-to-Left layout. Controlled dynamically via `getDir(lang)` in `__root.tsx`.
- **Rules:**
  - **NEVER** hardcode user-facing text in `.tsx` files. Always use `t('key_name')`.
  - **NEVER** edit `src/locales/*.json` solely to adjust UI layout.
  - When adding a new key, add it to `en.json` AND provide fallbacks or keys for all other 13 locales.
  - **NEVER** use external runtime translation widgets. Translations must originate from committed locale files.

### 3. Client-Side & Privacy First Architecture

- No accounts, no user tracking, no backend database.
- Weather fetching uses Open-Meteo client-side APIs (`api.open-meteo.com` and `air-quality-api.open-meteo.com`).
- Geocoding uses `geocoding-api.open-meteo.com` and Photon/Komoot (`photon.komoot.io`).
- All persistent user preferences (favorites, units, custom wallpaper IDs, supporter tiers) live in `localStorage` and `IndexedDB`.

---

## ⚙️ ENVIRONMENT VARIABLES REFERENCE (`.env.local`)

Set these variables in your local `.env.local` file or in your hosting provider's environment configuration (Vercel, Netlify, Cloudflare Pages, etc.):

```ini
# =============================================================================
# PRODUCTION ORIGIN
# =============================================================================
# Primary application domain (used for PayPal IPN/return redirects)
VITE_APP_URL=https://myweatherpal.app

# =============================================================================
# GOOGLE PAY MERCHANT CONFIGURATION
# =============================================================================
# Merchant ID from Google Pay & Wallet Console (https://pay.google.com/business/console/)
VITE_GOOGLE_PAY_MERCHANT_ID=your_google_pay_merchant_id_here

# Payment gateway name (e.g., "stripe", "braintree", "adyen")
VITE_GOOGLE_PAY_GATEWAY=stripe

# Gateway Merchant ID (your account ID with payment processor)
VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID=your_gateway_merchant_id_here

# =============================================================================
# LOCAL DEVELOPMENT OVERRIDES
# =============================================================================
# VITE_APP_URL=http://localhost:5173
```

---

## 🚀 PRODUCTION PRE-FLIGHT CHECKLIST

Before deploying to production, execute the following commands and verification steps:

### 1. Build Verification

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Run TypeScript strict typecheck (MUST return 0 errors)
npx tsc --noEmit

# 3. Run ESLint & Prettier
npm run lint

# 4. Execute unit test suite
npm run test:run

# 5. Build for production
npm run build

# 6. Preview production build locally
npm run preview
```

### 2. Critical Pre-Deploy Fixes Verified

- [x] **C1: TypeScript Type Safety:** Run `npx tsc --noEmit` locally.
- [x] **C2: Environment Variables:** `VITE_APP_URL` configured dynamically via `getAppOrigin()`.
- [x] **C3: Google Pay Config:** Real merchant credentials supplied via env vars (fallback gracefully redirects to Buy Me a Coffee in web preview).
- [x] **C4: Service Worker Resolution:** Stale SWs and browser caches cleared on load in `__root.tsx`. Valid `manifest.json` present in `/public`.
- [x] **C5: Error Boundaries:** Major UI blocks (`WeatherView`, `CityComparison`, `WeatherRadar`, `AstronomyTracker`, `OutdoorActivityPlanner`, `WeatherAlertWatcher`) wrapped in `<ErrorBoundary>`.

---

## 🧹 FILE CLEANUP GUIDE

The following files and build artifacts are temporary or non-source files that can be safely removed prior to archiving or repository cleanup:

| File / Folder Path                      | Type            | Reason for Cleanup                                                         |
| :-------------------------------------- | :-------------- | :------------------------------------------------------------------------- |
| `public/sw.js`                          | Legacy File     | Unregistered dynamically by `__root.tsx` to prevent stale offline caching. |
| `FINAL_ROOT_BEER_*.zip`                 | Archive         | Temporary zip artifact from asset bundle.                                  |
| `wpl-hashes-*.txt`, `wpl-private-*.txt` | Text Files      | Generated offline hash lists for promo verification.                       |
| `Final-Hash-List-Generator.html`        | HTML Tool       | Offline generator script used during initial setup.                        |
| `MWP.txt` / `checklist.txt`             | Text Files      | Empty notes files.                                                         |
| `median-env-setup.txt`                  | Documentation   | Local Android native builder setup notes.                                  |
| `push-ci-cd.bat`                        | Script          | Windows batch script replaced by standard git workflow/GitHub Actions.     |
| `Fixed/.output/`                        | Build Folder    | Temporary Nitro build artifact.                                            |
| `modelcast_ratchaburi_dargon_jar.png`   | Duplicate Image | Typo duplicate of `modelcast_ratchaburi_dragon_jar.png`.                   |

---

## 💳 MONETIZATION & SUPPORTER TIERS SUMMARY

The app contains a 4-tier supporter system ("Buy Me a Root Beer") designed for zero-backend operation:

| Tier ID                     | Name             | Price  | Perks                                               | Duration                 |
| :-------------------------- | :--------------- | :----- | :-------------------------------------------------- | :----------------------- |
| `small_root_beer_tier`      | Small Root Beer  | $1.00  | 2 Custom Wallpaper Slots                            | Permanent slots (Ads on) |
| `medium_root_beer_tier`     | Medium Root Beer | $3.00  | 4 Custom Wallpaper Slots + 30 Days Ad-Free          | 30 Days Ad-Free          |
| `large_root_beer_tier`      | Large Root Beer  | $5.00  | 6 Custom Wallpaper Slots + 365 Days Ad-Free         | 365 Days Ad-Free         |
| `party_pack_root_beer_tier` | Party Pack       | $10.00 | Unlimited Slots + Ad-Free Forever + Supporter Badge | Permanent Ad-Free        |

### Payment Providers Supported:

1. **Buy Me a Coffee:** Opens tier-specific URL (`bmacExtraUrl`).
2. **PayPal:** Standard Web Accept with `cmd=_xclick` and dynamic return parameters (`?tier={id}&paid=true`).
3. **Google Pay:** PaymentRequest API with test/production environment toggle.
4. **Google Play In-App Purchases:** Integrated via Median/GoNative bridge (`median.iap.purchase`).

---

## 🗓️ 4-WEEK ROADMAP TO LAUNCH

- **Week 1:** Typecheck verification, Google Pay credentials, Error Boundary coverage, Service Worker cleanup.
- **Week 2:** Asset compression (WebP conversion, MP4 hosting), localStorage quota indicator, Open-Meteo geocoding fallback, component modularization.
- **Week 3:** Vitest test suite (`weather.ts`, `monetization.ts`, `astronomy.ts`), GitHub Actions CI/CD setup, accessibility audit (axe-core).
- **Week 4:** Unused file cleanup, PWA & SEO metadata polish (`og:image`, JSON-LD), final cross-device testing, production deploy.
