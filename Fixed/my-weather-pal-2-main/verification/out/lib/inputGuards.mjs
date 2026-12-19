// src/lib/inputGuards.ts
//
// Validation for input that arrives from OUTSIDE the device: the body of a
// createServerFn call. The sibling module lib/storageSchema.ts guards what comes
// back out of localStorage; this one guards what comes in over the network.
//
// WHY THE AI ENDPOINT NEEDED ITS OWN VALIDATOR
// lib/aiWatercolor.functions.ts used `.validator((input) => input)`, i.e. it
// accepted literally anything and passed it straight to `data.city` /
// `data.userPrompt`, which are then concatenated into the prompt sent to the Lovable
// AI gateway. Two separate problems followed:
//   1. No shape check. `data` could be a string, a number, null, an Array or a
//      deeply nested object, and destructuring it produced `undefined` values that
//      only the later `if (!city || !userPrompt)` guard caught by accident.
//      Extra fields were forwarded too.
//   2. No size cap. `userPrompt` had no length limit at all, so any visitor could
//      POST a megabyte of text per request, or simply loop the gallery button.
//      Each accepted request costs the site owner real money against the Lovable
//      AI-gateway quota. That is a cost denial-of-service, not a theoretical one:
//      the CSRF middleware in src/start.ts blocks CROSS-SITE posts but has nothing
//      to say about a page talking to its own endpoint.
//
// WHAT "VALIDATED" MEANS HERE
// - The payload must be a plain object. Strings, numbers, booleans, null, Arrays
//   and class instances are rejected.
// - Only the declared fields survive. Unknown keys are dropped rather than
//   forwarded, so a client cannot smuggle extra parameters into the request body
//   the handler serialises.
// - Strings are required, trimmed, and length-capped. Length is measured in
//   Unicode CODE POINTS ([...str].length), not UTF-16 units: `str.length` counts
//   an emoji as 2, so a prompt cap expressed in "characters" would otherwise let
//   2x the intended content through. Control characters are stripped.
// - Numbers must be finite and are clamped to a range. `Number("1e308")` and
//   `Infinity` cannot become a count, a size or a timeout.
// - Rejection is an error, never a silent fallback: for a server function the
//   caller must learn that the request was refused, because silently truncating a
//   user's prompt looks like the model ignored them.
//
// The limits are exported so the client can enforce the SAME numbers before
// sending, and so a test can assert on them instead of copying literals.
// =============================================================================
// Limits
// =============================================================================
/** Free-text scene description the gallery sends to the image model. */
export const MAX_USER_PROMPT_CHARS = 500;
/** City / place name. Real place names are short; 120 is generous. */
export const MAX_CITY_CHARS = 120;
/** Weather description string folded into the prompt. */
export const MAX_WEATHER_DESC_CHARS = 160;
/** Hard ceiling on the whole assembled prompt, after the style scaffolding. */
export const MAX_ENHANCED_PROMPT_CHARS = 1_400;
/** Ceiling on the JSON body of a server-function call, in characters. */
export const MAX_REQUEST_BODY_CHARS = 8_192;
// =============================================================================
// primitives
// =============================================================================
/** True only for `{}`-shaped objects: not null, not an Array, not a class instance. */
export function isPlainObject(value) {
    if (value === null || typeof value !== "object")
        return false;
    if (Array.isArray(value))
        return false;
    if (value instanceof Date ||
        value instanceof RegExp ||
        value instanceof Map ||
        value instanceof Set) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}
/** Code-point length, so astral-plane characters (emoji) count as 1 each. */
export function codePointLength(value) {
    // Fast path: no surrogate pair present, so `length` is already the code-point count.
    if (!/[\uD800-\uDFFF]/.test(value))
        return value.length;
    return [...value].length;
}
/**
 * Remove control characters (including NUL) that break log lines and prompts.
 * Exported because the same stripping belongs on any user-visible string that
 * came out of storage, not only on server-function input — lib/wallpaperStorage.ts
 * uses it on artwork titles, which land in `alt` text and in download filenames.
 */
export function stripControlChars(value) {
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\u0000-\u001F\u007F]/g, "");
}
/**
 * Read one required text field from a payload: type check, control-character
 * strip, trim, then a code-point length cap.
 * Returns `{ error }` rather than throwing so a validator can collect every
 * problem at once and the caller can report them together.
 */
export function readTextField(payload, options) {
    const { field, max, optional = false } = options;
    const raw = payload[field];
    if (raw === undefined || raw === null) {
        return optional ? {} : { error: `${field} is required` };
    }
    if (typeof raw !== "string") {
        // Never echo the value back: it is attacker-controlled and would end up in logs.
        return { error: `${field} must be a string` };
    }
    const cleaned = stripControlChars(raw).trim();
    if (cleaned.length === 0) {
        return optional ? {} : { error: `${field} must not be empty` };
    }
    const length = codePointLength(cleaned);
    if (length > max) {
        return {
            error: `${field} is too long (${length} characters; the limit is ${max})`,
        };
    }
    return { value: cleaned };
}
/**
 * Read a numeric field, clamped to [min, max].
 * A missing value takes `fallback`. A non-finite or non-numeric value is an
 * error - `Number("1e999")` is Infinity and `Number("abc")` is NaN, and both
 * used to be accepted by callers that only checked truthiness.
 */
export function readNumericField(payload, options) {
    const { field, min, max, fallback, optional = true } = options;
    const raw = payload[field];
    if (raw === undefined || raw === null) {
        return { value: fallback };
    }
    let num;
    if (typeof raw === "number") {
        num = raw;
    }
    else if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (trimmed.length === 0) {
            return optional ? { value: fallback } : { error: `${field} must be a number` };
        }
        num = Number(trimmed);
    }
    else {
        return { error: `${field} must be a number` };
    }
    if (!Number.isFinite(num)) {
        return { error: `${field} must be a finite number` };
    }
    if (num < min || num > max) {
        return { error: `${field} must be between ${min} and ${max}` };
    }
    return { value: num };
}
/**
 * Total size gate for a server-function body, checked BEFORE any parsing work.
 * Returns the payload unchanged, or null when it is over the ceiling.
 */
export function withinBodyLimit(payload, maxChars = MAX_REQUEST_BODY_CHARS) {
    if (payload === undefined || payload === null)
        return false;
    let text;
    try {
        const serialized = JSON.stringify(payload);
        if (typeof serialized !== "string")
            return false;
        text = serialized;
    }
    catch {
        // Cyclic or non-serialisable payload: refuse it rather than trust it.
        return false;
    }
    return codePointLength(text) <= maxChars;
}
/**
 * Concatenate validated pieces into the final prompt and enforce a total cap, so
 * the cap holds no matter how many pieces are added later.
 * Throws when the assembled prompt is over the limit - the caller has already
 * capped each piece, so exceeding here is a programming error, not user input.
 */
export function assembleCappedPrompt(pieces, maxChars = MAX_ENHANCED_PROMPT_CHARS) {
    const joined = pieces.filter((p) => p.length > 0).join(" ");
    if (codePointLength(joined) > maxChars) {
        throw new Error(`assembled prompt exceeds ${maxChars} characters - check the per-field caps`);
    }
    return joined;
}
/** In-memory fallback used when sessionStorage is unavailable. */
const memoryThrottle = new Map();
function readLastAttempt(key) {
    if (typeof window === "undefined")
        return null;
    try {
        const stored = window.sessionStorage.getItem(key);
        if (stored === null)
            return null;
        const num = Number(stored);
        if (!Number.isFinite(num) || num < 0)
            return null;
        // A stored timestamp in the future means someone edited sessionStorage (or the
        // device clock moved). Treat it as "no history" rather than freezing the user.
        if (num > Date.now() + 60_000)
            return null;
        return num;
    }
    catch {
        return null;
    }
}
function writeLastAttempt(key, at) {
    memoryThrottle.set(key, at);
    if (typeof window === "undefined")
        return;
    try {
        window.sessionStorage.setItem(key, String(at));
    }
    catch {
        // Quota or privacy mode: the in-memory copy above still throttles this tab.
    }
}
/**
 * Reserve a slot, or refuse. Call this BEFORE the request; when it returns
 * `allowed: true` the attempt is recorded, so a second call inside the cooldown
 * is refused even if the first request has not finished.
 */
export function tryAcquireThrottle(options) {
    const { key, cooldownMs } = options;
    const now = options.now ? options.now() : Date.now();
    const stored = readLastAttempt(key);
    const last = stored ?? memoryThrottle.get(key) ?? null;
    if (last !== null) {
        const elapsed = now - last;
        // elapsed < 0: the clock went backwards. Allow, and re-record below.
        if (elapsed >= 0 && elapsed < cooldownMs) {
            const remaining = cooldownMs - elapsed;
            return { allowed: false, retryAfterSeconds: Math.ceil(remaining / 1000) };
        }
    }
    writeLastAttempt(key, now);
    return { allowed: true, retryAfterSeconds: 0 };
}
/** Read the remaining cooldown without consuming a slot (for button labels). */
export function readThrottleRemaining(options) {
    const { key, cooldownMs } = options;
    const now = options.now ? options.now() : Date.now();
    const stored = readLastAttempt(key);
    const last = stored ?? memoryThrottle.get(key) ?? null;
    if (last === null)
        return 0;
    const elapsed = now - last;
    if (elapsed < 0 || elapsed >= cooldownMs)
        return 0;
    return Math.ceil((cooldownMs - elapsed) / 1000);
}
/** The storage key used for the AI-generate throttle, exported so tests and the
 * client share one spelling. */
export const AI_GENERATE_THROTTLE_KEY = "weather:ai-generate-last-attempt";
/** Minimum spacing between AI generation calls a single tab may make. */
export const AI_GENERATE_COOLDOWN_MS = 20_000;
