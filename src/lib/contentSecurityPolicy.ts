// Trust only exact inline scripts emitted by this response, not arbitrary inline code.
export function buildCspHeader(scriptHashes: readonly string[]): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${scriptHashes.map((hash) => `'sha256-${hash}'`).join(" ")} 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
    "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://air-quality-api.open-meteo.com https://photon.komoot.io https://api.bigdatacloud.net https://api.rainviewer.com https://data.tmd.go.th https://en.wikipedia.org https://pay.google.com https://www.paypal.com https://www.sandbox.paypal.com https://buymeacoffee.com wss:",
    "frame-src 'self' https://pay.google.com https://www.paypal.com https://www.sandbox.paypal.com https://buymeacoffee.com",
    "frame-ancestors 'none'",
    "form-action 'self' https://www.paypal.com",
    "base-uri 'self'",
    "object-src 'none'",
    "media-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
  ].join("; ");
}
