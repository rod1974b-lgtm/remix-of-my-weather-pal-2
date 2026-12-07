/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_URL: string;
  readonly VITE_GOOGLE_PAY_MERCHANT_ID: string;
  readonly VITE_GOOGLE_PAY_GATEWAY: string;
  readonly VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID: string;
  readonly VITE_GA_MEASUREMENT_ID?: string;
  readonly VITE_SENTRY_DSN?: string;
  /**
   * Read by src/lib/constants.ts. PWA / service-worker support is ON unless
   * this is explicitly the string "false" — leave it unset (Lovable sets no env
   * vars) and the app stays installable.
   */
  readonly VITE_ENABLE_PWA?: string;
  /** Same opt-out rule as VITE_ENABLE_PWA: only an explicit "false" disables it. */
  readonly VITE_ENABLE_OFFLINE?: string;
  /** Read by src/lib/cdn.ts — "true" enables the CDN base-URL prefix. */
  readonly VITE_CDN_ENABLED?: string;
  /** Read by src/lib/cdn.ts — e.g. "https://cdn.example.com". */
  readonly VITE_CDN_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
