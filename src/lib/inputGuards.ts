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
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return false;
  if (
    value instanceof Date ||
    value instanceof RegExp ||
    value instanceof Map ||
    value instanceof Set
  ) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Code-point length, so astral-plane characters (emoji) count as 1 each. */
export function codePointLength(value: string): number {
  // Fast path: no surrogate pair present, so `length` is already the code-point count.
  if (!/[\uD800-\uDFFF]/.test(value)) return value.length;
  return [...value].length;
}

/**
 * Remove control characters (including NUL) that break log lines and prompts.
 * Exported because the same stripping belongs on any user-visible string that
 * came out of storage, not only on server-function input — lib/wallpaperStorage.ts
 * uses it on artwork titles, which land in `alt` text and in download filenames.
 */
export function stripControlChars(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001F\u007F]/g, "");
}

export interface TextFieldOptions {
  max: number;
  field: string;
  /** When false (default) an empty/absent value is rejected. */
  optional?: boolean;
}

export interface TextFieldResult {
  value?: string;
  error?: string;
}

/**
 * Read one required text field from a payload: type check, control-character
 * strip, trim, then a code-point length cap.
 * Returns `{ error }` rather than throwing so a validator can collect every
 * problem at once and the caller can report them together.
 */
export function readTextField(
  payload: Record<string, unknown>,
  options: TextFieldOptions,
): TextFieldResult {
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

export interface NumericFieldOptions {
  max: number;
  min: number;
  field: string;
  fallback: number;
  optional?: boolean;
}

export interface NumericFieldResult {
  /**
   * Absent on every rejection, exactly like TextFieldResult above. Declaring it
   * required forced the error branches to fabricate a number - which is the
   * silent-fallback behaviour this module exists to prevent, and it made the
   * file fail `tsc` under exactOptionalPropertyTypes.
   *
   * Consumers must therefore branch on `error` (or `value === undefined`) before
   * using the number. `readNumericField(...).value!` would defeat the whole
   * point, so do not add the non-null assertion.
   */
  value?: number;
  error?: string;
}

/**
 * Read a numeric field, clamped to [min, max].
 * A missing value takes `fallback`. A non-finite or non-numeric value is an
 * error - `Number("1e999")` is Infinity and `Number("abc")` is NaN, and both
 * used to be accepted by callers that only checked truthiness.
 */
export function readNumericField(
  payload: Record<string, unknown>,
  options: NumericFieldOptions,
): NumericFieldResult {
  const { field, min, max, fallback, optional = true } = options;
  const raw = payload[field];

  if (raw === undefined || raw === null) {
    return { value: fallback };
  }

  let num: number;
  if (typeof raw === "number") {
    num = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return optional ? { value: fallback } : { error: `${field} must be a number` };
    }
    num = Number(trimmed);
  } else {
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
export function withinBodyLimit(payload: unknown, maxChars = MAX_REQUEST_BODY_CHARS): boolean {
  if (payload === undefined || payload === null) return false;
  let text: string;
  try {
    const serialized = JSON.stringify(payload);
    if (typeof serialized !== "string") return false;
    text = serialized;
  } catch {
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
export function assembleCappedPrompt(
  pieces: readonly string[],
  maxChars = MAX_ENHANCED_PROMPT_CHARS,
): string {
  const joined = pieces.filter((p) => p.length > 0).join(" ");
  if (codePointLength(joined) > maxChars) {
    throw new Error(`assembled prompt exceeds ${maxChars} characters - check the per-field caps`);
  }
  return joined;
}

// =============================================================================
// Client-side throttle
// =============================================================================

/**
 * A fixed-window throttle with an in-flight guard.
 *
 * Why this is needed even though CSRF protection exists: src/start.ts installs
 * createCsrfMiddleware, which rejects POSTs originating from another site. It has
 * no opinion about the app's own page calling its own endpoint 50 times, and the
 * gallery's generate button is right there. Every accepted call spends the owner's
 * paid AI-gateway quota, so the client has to refuse the repeat calls itself.
 *
 * Two separate protections, because they catch different things:
 *   - `inFlight` catches double-clicks and a re-entrant handler (the real-world
 *     case: user taps, nothing seems to happen, user taps again).
 *   - the cooldown window catches deliberate rapid repetition, including someone
 *     who waits for one request to finish and immediately fires the next.
 *
 * The last accepted timestamp lives in sessionStorage rather than a module
 * variable: module state is per-bundle and resets on every navigation or hot
 * reload, which is exactly what a determined user would do to reset it.
 * sessionStorage survives navigation within the tab but is cleared when the tab
 * closes, so it throttles the session without punishing a user who comes back
 * later. Storage is best-effort: if it is unavailable the throttle falls back to
 * in-memory state and still works for the session.
 */
export interface ThrottleResult {
  allowed: boolean;
  /** Seconds the caller must wait before the next attempt (0 when allowed). */
  retryAfterSeconds: number;
}

export interface ThrottleOptions {
  /** Storage key. Must be prefixed "weather:" so it cannot collide with another app. */
  key: string;
  /** Minimum spacing between accepted calls, in milliseconds. */
  cooldownMs: number;
  now?: () => number;
}

/** In-memory fallback used when sessionStorage is unavailable. */
const memoryThrottle = new Map<string, number>();

function readLastAttempt(key: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(key);
    if (stored === null) return null;
    const num = Number(stored);
    if (!Number.isFinite(num) || num < 0) return null;
    // A stored timestamp in the future means someone edited sessionStorage (or the
    // device clock moved). Treat it as "no history" rather than freezing the user.
    if (num > Date.now() + 60_000) return null;
    return num;
  } catch {
    return null;
  }
}

function writeLastAttempt(key: string, at: number): void {
  memoryThrottle.set(key, at);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, String(at));
  } catch {
    // Quota or privacy mode: the in-memory copy above still throttles this tab.
  }
}

/**
 * Reserve a slot, or refuse. Call this BEFORE the request; when it returns
 * `allowed: true` the attempt is recorded, so a second call inside the cooldown
 * is refused even if the first request has not finished.
 */
export function tryAcquireThrottle(options: ThrottleOptions): ThrottleResult {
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
export function readThrottleRemaining(options: ThrottleOptions): number {
  const { key, cooldownMs } = options;
  const now = options.now ? options.now() : Date.now();
  const stored = readLastAttempt(key);
  const last = stored ?? memoryThrottle.get(key) ?? null;
  if (last === null) return 0;
  const elapsed = now - last;
  if (elapsed < 0 || elapsed >= cooldownMs) return 0;
  return Math.ceil((cooldownMs - elapsed) / 1000);
}

/** The storage key used for the AI-generate throttle, exported so tests and the
 * client share one spelling. */
export const AI_GENERATE_THROTTLE_KEY = "weather:ai-generate-last-attempt";

/** Minimum spacing between AI generation calls a single tab may make. */
export const AI_GENERATE_COOLDOWN_MS = 20_000;
