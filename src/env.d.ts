/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_URL: string;
  readonly VITE_GOOGLE_PAY_MERCHANT_ID: string;
  readonly VITE_GOOGLE_PAY_GATEWAY: string;
  readonly VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID: string;
  readonly VITE_GA_MEASUREMENT_ID?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_ENABLE_PWA?: string;
  readonly VITE_ENABLE_OFFLINE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}