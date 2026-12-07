import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { logError } from "./lib/errorHandling";

import type { ServerEntry } from "@tanstack/react-start/server-entry";
import { buildCspHeader } from "./lib/contentSecurityPolicy";

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// Additional security headers
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": [
    "accelerometer=()",
    "camera=()",
    "geolocation=(self)",
    "gyroscope=()",
    "magnetometer=()",
    "microphone=()",
    "payment=(self)",
    "usb=()",
  ].join(", "),
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
} as const;

async function applySecurityHeaders(response: Response): Promise<Response> {
  const newHeaders = new Headers(response.headers);
  let body: BodyInit | null = response.body;
  const scriptHashes: string[] = [];
  if (newHeaders.get("content-type")?.includes("text/html")) {
    const html = await response.text();
    body = html;
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      const script = match[1];
      if (!script) continue;
      // CSP hashes use the HTML parser's text: CRLF becomes LF and NUL becomes U+FFFD.
      const parsedScript = script.replace(/\r\n?/g, "\n").replace(/\0/g, "\uFFFD");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parsedScript));
      scriptHashes.push(btoa(String.fromCharCode(...new Uint8Array(digest))));
    }
    newHeaders.set("Cache-Control", "no-store");
    newHeaders.delete("Content-Length");
  }
  newHeaders.set("Content-Security-Policy", buildCspHeader(scriptHashes));
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    newHeaders.set(key, value);
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  });
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return applySecurityHeaders(response);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return applySecurityHeaders(response);

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return applySecurityHeaders(response);

  const capturedError = consumeLastCapturedError();
  if (capturedError) {
    logError("server:normalizeCatastrophicSsrResponse", capturedError);
  }
  return applySecurityHeaders(
    new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
  );
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      logError("server:fetch", error);
      return applySecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
