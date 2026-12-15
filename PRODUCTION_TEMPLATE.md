# [PROJECT NAME] — Production Notes & AI Assistant Guide

> **Version:** [X.Y]  
> **Last Updated:** [YYYY-MM-DD]  
> **Status:** [Development / Staging / Production]  
> **Primary AI Assistant:** [Claude / Cursor / Lovable / Other]

---

## 🚀 QUICK START: HOW TO USE THIS TEMPLATE

1. **Copy this file** to your new project's root directory (rename if needed).
2. **Fill in all `[bracketed placeholders]`** — search for `[` and replace.
3. **Complete Section 1 (Architecture Snapshot)** — this informs every other section.
4. **List Protected Areas (Section 2)** — components/modules AI should not rewrite.
5. **Customize Section 4 (Env Vars)** — delete unused categories, add project-specific ones.
6. **Document Business Logic (Section 7)** — tiers, user flows, webhook endpoints.
7. **Run Section 5 (Pre-Deploy Checklist)** before every release to production.
8. **Use Section 3 (Prompting Patterns)** whenever you ask an AI assistant for help — copy/paste the precise prompts.

> **Tip:** Keep this file updated as architecture evolves. It becomes the single source of truth for onboarding, AI context, and release verification.

---

## 1️⃣ ARCHITECTURE SNAPSHOT (Fill In)

| Category                        | Details                                                                           |
| :------------------------------ | :-------------------------------------------------------------------------------- |
| **Framework**                   | [e.g., TanStack Start + React 19 + Vite, Next.js 14 App Router, Remix, SvelteKit] |
| **Language / Type Safety**      | [TypeScript strict? Python + mypy? Go? Rust?]                                     |
| **Styling**                     | [Tailwind v4, CSS Modules, Styled Components, UnoCSS]                             |
| **State Management**            | [React Query, Zustand, Redux, Context, Signals, Server State]                     |
| **Routing**                     | [File-based (TanStack/Next), SPA (React Router), SSR]                             |
| **i18n / Locales**              | [e.g., i18next: en, es, fr, ja, zh, ar (RTL)]                                     |
| **Auth / User Model**           | [None (client-only), Clerk, Auth.js, Supabase, Custom JWT]                        |
| **Database / Backend**          | [None, PostgreSQL, SQLite, Firebase, Supabase, Edge Functions]                    |
| **Payments / Monetization**     | [Stripe, Paddle, LemonSqueezy, PayPal, IAP, Custom]                               |
| **Hosting / Deployment**        | [Vercel, Netlify, Cloudflare Pages, AWS, Railway, Docker]                         |
| **CI/CD**                       | [GitHub Actions, GitLab CI, CircleCI, none yet]                                   |
| **Monitoring / Error Tracking** | [Sentry, LogRocket, Datadog, custom, none]                                        |
| **Analytics**                   | [Plausible, GA4, PostHog, Umami, none (privacy-first)]                            |

---

## 2️⃣ PROTECTED AREAS — DO NOT TOUCH WITHOUT EXPLICIT INTENT

> List components, modules, or data structures that are stable, legacy, or have complex implicit contracts. AI assistants should **read** these but not **rewrite** them unless specifically asked.

| Area                  | File / Path                         | Reason                                      | Safe Operations                           |
| :-------------------- | :---------------------------------- | :------------------------------------------ | :---------------------------------------- |
| [e.g., AI Gallery]    | `src/components/AiGalleryModal.tsx` | Complex LLM integration, curated asset URLs | Read data, add UI wrapper, lazy-load      |
| [e.g., Payment Flow]  | `src/lib/monetization.ts`           | Multi-provider, legal/compliance sensitive  | Add new tier config, update env var usage |
| [e.g., Legacy Auth]   | `src/auth/legacy.ts`                | Deprecated but still used by some users     | Add deprecation warnings, proxy calls     |
| [e.g., Design Tokens] | `src/styles/tokens.css`             | Used across 50+ components                  | Extend only, never rename existing        |

---

## 3️⃣ AI ASSISTANT PROMPTING PATTERNS (Universal)

> Copy/paste these patterns when prompting any AI coding assistant (Claude, Cursor, Lovable, Copilot, etc.). The key: **specify files, boundaries, and architecture rules**.

### 🔧 Refactoring & Component Architecture

| Goal                           | ❌ Vague Prompt               | ✅ Precise Prompt                                                                                                                                                                                      |
| :----------------------------- | :---------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Split a large component**    | "Fix the dashboard component" | `"Split Dashboard.tsx (800 lines) into: DashboardHeader, MetricsGrid, ChartSection, and ActivityFeed. Keep all state in Dashboard.tsx; pass typed props. Extract shared types to types/dashboard.ts."` |
| **Extract custom hook**        | "Move logic out of component" | `"Extract the data-fetching + caching logic from UserProfile.tsx into useUserProfile.ts. Return { data, loading, error, refetch }. Keep UI in component."`                                             |
| **Introduce Error Boundaries** | "Handle errors better"        | `"Wrap each top-level route section (Header, MainContent, Sidebar, Footer) in <ErrorBoundary fallback={<SectionFallback />}> so one crash doesn't kill the page."`                                     |
| **Add lazy loading**           | "Make it load faster"         | `"Wrap all modal components (SettingsModal, InviteModal, ConfirmDialog) in React.lazy + Suspense. Move them to components/modals/."`                                                                   |

### 🌍 Internationalization (i18n)

| Goal                                   | ❌ Vague Prompt            | ✅ Precise Prompt                                                                                                                                                                             |
| :------------------------------------- | :------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add new translation key**            | "Translate the new button" | `"Add key 'btn_export_report' to locales/en.json with value 'Export Report'. Add placeholder keys to all other locale files (es, fr, ja, zh, ar). Do NOT hardcode English in the component."` |
| **Consolidate duplicate dictionaries** | "Clean up translations"    | `"Create shared namespace 'common' in i18n/namespaces/common.ts for keys used in 3+ features (close, save, cancel, loading, error). Update all components to use t('common:close')."`         |
| **Add RTL support**                    | "Support Arabic"           | `"Add 'ar' to supported locales. Implement getDir(lang) helper returning 'rtl' for ar/he/fa/ur. Apply dir={getDir(lang)} to <html> in root layout. Test flex/grid reversal."`                 |

### ⚡ Performance

| Goal                   | ❌ Vague Prompt       | ✅ Precise Prompt                                                                                                                                                       |
| :--------------------- | :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reduce bundle size** | "Make bundle smaller" | `"Run vite build --mode analyze. Identify top 5 largest chunks. Lazy-load routes/components over 50KB. Replace heavy lib (moment.js → date-fns, lodash → es-toolkit)."` |
| **Fix caching**        | "Cache is broken"     | `"Implement stale-while-revalidate for GET /api/users. Add Cache-Control: public, max-age=60, stale-while-revalidate=300. Add ETag support."`                           |
| **Optimize images**    | "Images too big"      | `"Convert all PNG/JPG in public/assets to WebP/AVIF using sharp. Add <picture> fallbacks. Lazy-load below-fold images. Target: <200KB total."`                          |

### 🧪 Testing

| Goal                      | ❌ Vague Prompt          | ✅ Precise Prompt                                                                                                                                                                     |
| :------------------------ | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Add unit tests**        | "Write tests"            | `"Add Vitest unit tests for: lib/pricing.ts (calculateTotal, applyDiscount), lib/date-utils.ts (formatRelative, parseISO), hooks/useDebounce.ts. Target 80% coverage on pure logic."` |
| **Add integration tests** | "Test the checkout flow" | `"Add Playwright test: spec/checkout.spec.ts. Steps: add item → cart → checkout → fill form → confirm → verify success toast. Run in CI on Chromium + WebKit."`                       |

### 🔐 Security & Env

| Goal                      | ❌ Vague Prompt        | ✅ Precise Prompt                                                                                                                                                                                  |
| :------------------------ | :--------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fix hardcoded secrets** | "Remove API keys"      | `"Replace all hardcoded API URLs/keys in lib/api.ts with import.meta.env.VITE_API_BASE_URL and VITE_API_KEY. Add .env.example with placeholder values."`                                           |
| **Add CSP**               | "Add security headers" | `"Add Content-Security-Policy meta tag in root layout: script-src 'self' 'unsafe-inline' https://cdn.example.com; connect-src 'self' https://api.example.com; frame-src https://pay.example.com."` |

### 📦 CI/CD & Deployment

| Goal                        | ❌ Vague Prompt   | ✅ Precise Prompt                                                                                                                                                                            |
| :-------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Create CI pipeline**      | "Add CI"          | `"Create .github/workflows/ci.yml: on push/PR → checkout → setup-node → npm ci → npx tsc --noEmit → npm run lint → npm run test:run → npm run build. Fail on any step. Cache node_modules."` |
| **Add preview deployments** | "Deploy previews" | `"Configure Vercel/Netlify preview deployments for every PR. Add comment bot with preview URL. Run e2e tests against preview URL."`                                                          |

---

## 4️⃣ ENVIRONMENT VARIABLES TEMPLATE (`.env.example`)

> Copy this to `.env.example` in repo root. **Never commit real secrets.**

```ini
# =============================================================================
# APPLICATION
# =============================================================================
APP_NAME=[Project Name]
APP_URL=https://[your-domain].com          # Production origin (used for OAuth redirects, webhooks)
APP_URL_DEV=http://localhost:3000         # Local development

# =============================================================================
# DATABASE / BACKEND (if applicable)
# =============================================================================
DATABASE_URL=postgresql://user:pass@host:5432/db
REDIS_URL=redis://host:6379
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# =============================================================================
# AUTHENTICATION
# =============================================================================
AUTH_SECRET=[32+ char random string]
AUTH_GOOGLE_ID=xxx.apps.googleusercontent.com
AUTH_GOOGLE_SECRET=xxx
AUTH_GITHUB_ID=xxx
AUTH_GITHUB_SECRET=xxx

# =============================================================================
# PAYMENTS / MONETIZATION
# =============================================================================
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_PUBLISHABLE_KEY=pk_live_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
PADDLE_VENDOR_ID=xxx
PADDLE_API_KEY=xxx
PAYPAL_CLIENT_ID=xxx
PAYPAL_CLIENT_SECRET=xxx
GOOGLE_PAY_MERCHANT_ID=xxx
GOOGLE_PAY_GATEWAY=stripe
GOOGLE_PAY_GATEWAY_MERCHANT_ID=xxx

# =============================================================================
# EMAIL / COMMUNICATIONS
# =============================================================================
SENDGRID_API_KEY=SG.xxx
RESEND_API_KEY=re_xxx
POSTMARK_TOKEN=xxx
EMAIL_FROM=noreply@[your-domain].com

# =============================================================================
# STORAGE / CDN
# =============================================================================
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-bucket
CLOUDFLARE_R2_ACCOUNT_ID=xxx
CLOUDFLARE_R2_ACCESS_KEY=xxx
CLOUDFLARE_R2_SECRET_KEY=xxx
CDN_URL=https://cdn.[your-domain].com

# =============================================================================
# MONITORING / ANALYTICS
# =============================================================================
SENTRY_DSN=https://xxx@sentry.io/xxx
SENTRY_ORG=your-org
SENTRY_PROJECT=your-project
GA_MEASUREMENT_ID=G-XXXXXXXXXX
PLAUSIBLE_DOMAIN=[your-domain].com
POSTHOG_KEY=phc_xxx
POSTHOG_HOST=https://app.posthog.com

# =============================================================================
# FEATURE FLAGS
# =============================================================================
ENABLE_NEW_DASHBOARD=true
ENABLE_BETA_FEATURES=false
ENABLE_PWA=true
ENABLE_OFFLINE_MODE=false

# =============================================================================
# EXTERNAL APIs
# =============================================================================
OPENWEATHER_API_KEY=xxx
MAPBOX_TOKEN=xxx
ALGOLIA_APP_ID=xxx
ALGOLIA_API_KEY=xxx
```

---

## 5️⃣ PRE-DEPLOY CHECKLIST (Run Before Every Release)

```bash
# ─────────────────────────────────────────────────────────────
# 1. DEPENDENCIES & TYPE SAFETY
# ─────────────────────────────────────────────────────────────
npm ci                                  # Clean install (respects lockfile)
npx tsc --noEmit                        # TypeScript strict check (MUST pass)
npm audit --audit-level=high            # No high/critical vulns

# ─────────────────────────────────────────────────────────────
# 2. CODE QUALITY
# ─────────────────────────────────────────────────────────────
npm run lint                            # ESLint + Prettier (no errors)
npm run format:check                    # Prettier formatting check

# ─────────────────────────────────────────────────────────────
# 3. TESTS
# ─────────────────────────────────────────────────────────────
npm run test:run                        # Unit tests (Vitest/Jest)
npm run test:e2e                        # E2E tests (Playwright/Cypress)
npm run test:coverage                   # Coverage report (target: >80% on logic)

# ─────────────────────────────────────────────────────────────
# 4. BUILD & BUNDLE ANALYSIS
# ─────────────────────────────────────────────────────────────
npm run build                           # Production build succeeds
npm run build:analyze                   # Bundle analyzer (check for regressions)
# Verify: JS < 200KB gzipped, CSS < 50KB, no duplicate deps

# ─────────────────────────────────────────────────────────────
# 5. PREVIEW & SMOKE TEST
# ─────────────────────────────────────────────────────────────
npm run preview                         # Local preview of production build
# Manual smoke test:
#   ☐ Home page loads < 2s on 3G throttle
#   ☐ Core user flow works (auth → action → confirmation)
#   ☐ No console errors (except expected warnings)
#   ☐ PWA install prompt appears (if applicable)
#   ☐ RTL layout works (switch to Arabic/Hebrew)
#   ☐ All 404/error pages render in current language

# ─────────────────────────────────────────────────────────────
# 6. ACCESSIBILITY (Run periodically)
# ─────────────────────────────────────────────────────────────
npx axe-cli http://localhost:4173       # axe-core audit (zero critical/serious)
# Manual keyboard nav test: Tab through entire app
```

---

## 6️⃣ FILE CLEANUP PATTERNS (Safe to Delete)

> Patterns for files that accumulate but shouldn't be committed or shipped.

| Pattern                 | Examples                                                                | Why Delete                  |
| :---------------------- | :---------------------------------------------------------------------- | :-------------------------- |
| **Build outputs**       | `dist/`, `build/`, `.output/`, `.next/`, `out/`                         | Regenerated on build        |
| **Cache directories**   | `node_modules/.cache/`, `.vite/`, `.turbo/`, `.parcel-cache/`           | Regenerated                 |
| **OS/Editor junk**      | `.DS_Store`, `Thumbs.db`, `*.swp`, `*.swo`, `*~`, `.vscode/` (personal) | Not portable                |
| **Temp archives**       | `*.zip`, `*.tar.gz`, `*.tgz` in root                                    | One-time artifacts          |
| **Generated docs**      | `docs/api/` (if auto-generated), `coverage/`, `playwright-report/`      | Regenerated                 |
| **Duplicate assets**    | `logo@2x.png` + `logo.png`, `icon.svg` + `icon.png`                     | Keep one source             |
| **Old config**          | `webpack.config.js` (migrated to Vite), `babel.config.js` (using SWC)   | Superseded                  |
| **Local env files**     | `.env.local`, `.env.*.local`                                            | Use `.env.example` template |
| **Large test fixtures** | `__fixtures__/video-100mb.mp4`                                          | Use tiny synthetic fixtures |
| **Unused dependencies** | Check with `depcheck` or `knip`                                         | Dead code                   |

---

## 7️⃣ BUSINESS LOGIC SUMMARY (Fill In)

### Monetization / Tiers

| Tier ID  | Name      | Price | Billing          | Key Perks                | Provider      |
| :------- | :-------- | :---- | :--------------- | :----------------------- | :------------ |
| `tier_1` | [Starter] | $X    | Monthly/One-time | [Perk 1, Perk 2]         | Stripe/Paddle |
| `tier_2` | [Pro]     | $Y    | Monthly          | [Perk 1, Perk 2, Perk 3] | Stripe/Paddle |
| `tier_3` | [Team]    | $Z    | Monthly/Yearly   | [Unlimited X, SSO]       | Stripe/Paddle |

### Key User Flows

1. **[Onboarding]** → [Steps] → [Success state]
2. **[Core Action]** → [Steps] → [Confirmation]
3. **[Upgrade/Purchase]** → [Provider] → [Webhook/Return URL] → [Unlock]
4. **[Data Export/Delete]** → [GDPR/CCPA compliance]

---

## 8️⃣ LAUNCH ROADMAP TEMPLATE (Adapt to Project)

### Phase 1: Critical Fixes (Week 1)

- [ ] TypeScript strict mode passes (`tsc --noEmit`)
- [ ] All env vars configured in production (no placeholders)
- [ ] Error Boundaries on all top-level route sections
- [ ] Service Worker strategy resolved (PWA or explicit cleanup)
- [ ] Security headers (CSP, HSTS, X-Frame-Options) deployed

### Phase 2: Performance & Reliability (Week 2)

- [ ] Bundle size < target (JS gzipped < 200KB)
- [ ] Images optimized (WebP/AVIF, lazy loading, responsive)
- [ ] Caching strategy implemented (SW + HTTP headers)
- [ ] Rate limiting / retry logic on all external API calls
- [ ] Fallback providers for critical dependencies (geocoding, payments)

### Phase 3: Quality & Testing (Week 3)

- [ ] Unit tests on all pure logic (utils, pricing, validation, date)
- [ ] Integration tests on critical paths (auth, checkout, data sync)
- [ ] CI/CD pipeline runs on every PR (typecheck, lint, test, build)
- [ ] Accessibility audit (axe-core: 0 critical/serious)
- [ ] Cross-browser testing (Chrome, Firefox, Safari, Edge)

### Phase 4: Polish & Launch (Week 4)

- [ ] Cleanup: remove build artifacts, temp files, duplicate assets
- [ ] SEO: meta tags, JSON-LD, sitemap.xml, robots.txt on all routes
- [ ] PWA: manifest.json, icons, installability, offline fallback
- [ ] Monitoring: Sentry/error tracking, uptime checks, alert rules
- [ ] Deploy to production + verify smoke tests
- [ ] Post-launch: 24h monitoring, rollback plan documented

---

## 9️⃣ PROJECT-SPECIFIC NOTES (Free Form)

> Use this section for anything unique to this project that doesn't fit above.

### Known Quirks / Gotchas

- [e.g., "iOS Safari requires user gesture before Web Audio API works — handled in AudioManager.ts"]
- [e.g., "Photon geocoding has no rate limit headers; we queue requests at 10/sec"]
- [e.g., "Tailwind v4 uses new CSS-first config; old tailwind.config.js is ignored"]

### Technical Debt Tracker

| Item                                                        | File                                   | Severity | Target Fix |
| :---------------------------------------------------------- | :------------------------------------- | :------- | :--------- |
| [e.g., "UserContext re-renders entire app on theme change"] | `src/context/UserContext.tsx`          | Medium   | Q2 2025    |
| [e.g., "No test coverage on payment webhook handler"]       | `src/app/api/webhooks/stripe/route.ts` | High     | Sprint 3   |

### Useful Commands

```bash
# Run dev server with API proxy
npm run dev

# Type-check only changed files (fast)
npx tsc --noEmit --incremental

# Update all dependencies to latest compatible
npx npm-check-updates -u && npm install

# Generate new component scaffold
npx plop component

# Database migration (if applicable)
npm run db:migrate
npm run db:studio
```

---

## 📎 QUICK REFERENCE: AI PROMPT TEMPLATE

> Copy this, fill in brackets, paste to AI assistant.

```
CONTEXT:
- Project: [Name]
- Stack: [Framework + Language + Key Libs]
- Current task: [One sentence goal]

FILES INVOLVED:
- [path/to/file1.tsx] — [what it does]
- [path/to/file2.ts] — [what it does]

CONSTRAINTS:
- Do not modify: [protected files/modules]
- Follow existing patterns: [e.g., "all API calls use lib/api.ts fetch wrapper"]
- i18n: Use t('key'), add to en.json + all locales
- Types: Strict TS, no 'any', use branded types for IDs

DELIVERABLE:
- [Specific output: new component, refactored hook, test file, config change]
- Include: [types, error handling, loading states, accessibility]
```

---

_Template version: 1.0 | Adapt freely for your projects_
