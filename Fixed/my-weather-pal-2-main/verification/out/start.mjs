import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";
import { renderErrorPage } from "./lib/error-page.mjs";
import { logError } from "./lib/errorHandling.mjs";
import { applySecurityHeaders, buildSecurityHeaders } from "./lib/securityHeaders.mjs";
// Outermost middleware: every response this server produces - pages, server
// function results, and error pages - carries the CSP/frame-ancestors headers.
// A <meta> CSP cannot express frame-ancestors, so without this the policy in
// routes/__root.tsx has no clickjacking enforcement at all.
const securityHeadersMiddleware = createMiddleware().server(async ({ next }) => {
    // next() normally resolves to { request, pathname, context, response }; an
    // inner middleware that short-circuits (a CSRF rejection, a hand-built error
    // Response) can hand back a Response directly. Handle both shapes.
    const result = await next();
    if (result instanceof Response)
        return applySecurityHeaders(result);
    return { ...result, response: applySecurityHeaders(result.response) };
});
const errorMiddleware = createMiddleware().server(async ({ next }) => {
    try {
        return await next();
    }
    catch (error) {
        if (error != null && typeof error === "object" && "statusCode" in error) {
            throw error;
        }
        logError("start:errorMiddleware", error);
        return new Response(renderErrorPage(), {
            status: 500,
            // Constructed by hand, so it needs the headers explicitly - it bypasses the
            // middleware above on its way out.
            headers: { "content-type": "text/html; charset=utf-8", ...buildSecurityHeaders() },
        });
    }
});
// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
    filter: (ctx) => ctx.handlerType === "serverFn",
});
export const startInstance = createStart(() => ({
    // Order matters: securityHeaders wraps the others, so a response produced by
    // csrfMiddleware or by errorMiddleware's catch block still gets the headers.
    requestMiddleware: [securityHeadersMiddleware, errorMiddleware, csrfMiddleware],
}));
