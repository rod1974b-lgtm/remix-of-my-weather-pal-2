// src/lib/contentSecurityPolicy.ts
//
// WARNING: nothing in this app applies the policy this function builds. `server.ts`
// imports buildCspHeader and never calls it — grep the repo and the only other
// caller is contentSecurityPolicy.test.ts, which exercises the function alone. The
// policy that actually reaches a browser is built in lib/securityHeaders.ts: as a
// <meta> in routes/__root.tsx and as a real header from src/start.ts.
//
// Hosts are still kept in step with securityHeaders.ts. If this ever gets wired up,
// a stale connect-src here would break a feature that works today, and it would
// look like a network fault. The drift itself — this file's `img-src … https:`
// wildcard (which securityHeaders.ts deliberately removed), its script/style/font
// hosts that no code loads, and the unused import — is a decision to make, not a
// fix to slip into a feature round, so it is reported in
// Fixed/REAL_LANDMARKS_2026-12-13.md instead.
//
// Trust only exact inline scripts emitted by this response, not arbitrary inline code.
export function buildCspHeader(scriptHashes) {
    return [
        "default-src 'self'",
        `script-src 'self' ${scriptHashes.map((hash) => `'sha256-${hash}'`).join(" ")} 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
        // Hosts here mirror lib/securityHeaders.ts CONNECT_HOSTS — commons.wikimedia.org
        // is the real-landmark photo search in lib/realLandmarks.ts. See the header:
        // this policy is not currently applied to any response.
        "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://air-quality-api.open-meteo.com https://photon.komoot.io https://api.bigdatacloud.net https://api.rainviewer.com https://data.tmd.go.th https://en.wikipedia.org https://commons.wikimedia.org https://pay.google.com https://www.paypal.com https://www.sandbox.paypal.com https://buymeacoffee.com wss:",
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
