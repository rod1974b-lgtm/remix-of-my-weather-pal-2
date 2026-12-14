// src/lib/storageSchema.ts
//
// Dependency-free validation for anything read back out of localStorage.
//
// WHY THIS EXISTS
// The app has ~200 localStorage reads. Most are already safe because the call
// site restricts the value to an allow-list (isValidPlace, isValidTierId,
// normalizeSkyPref, Number + NaN checks, MASCOTS.find). A handful were not:
// they took the stored string, cast it to the type the call site wanted, and
// used it - in one case writing it straight into
// document.documentElement.style.fontSize, in another into a
// `background-image: url(...)` value, and in another spreading it over a
// config object (which silently discarded the user's saved alert settings -
// see components/AlertConfigStorage.tsx).
//
// WHAT "VALIDATION" MEANS HERE
// 1. The value must be a string of the expected SHAPE (allow-list, number in
//    range, boolean, JSON array of allowed items).
// 2. Anything that ends up as a URL or in a CSS value must additionally pass a
//    PROTOCOL check: relative path, blob:, data:image/*, or https:. `javascript:`,
//    `http:`, `data:text/html` and object garbage are rejected.
//    This is protocol validation, not host allow-listing - host allow-listing is
//    the CSP's job (see lib/securityHeaders.ts, IMG_HOSTS) and is enforced by the
//    browser when the resource loads. Keeping the two separate means a new
//    artwork host only has to be added in one place, and a bad stored value can
//    never become a script-execution URL.
// 3. A rejected value never throws and never crashes a render. It returns the
//    caller's fallback, and logs once so the failure is visible instead of silent.
//
// No new packages: bun.lock cannot currently install (see Fixed/ notes), and
// Lovable's build must resolve everything from the existing dependency set.

import { logWarn } from "@/lib/errorHandling";

/** Keys whose values are written by this app and nothing else. */
const STORAGE_PREFIX = "weather:";

let readCount = 0;
/** Bounded so a bad key read in a render loop cannot flood the console. */
const MAX_LOGS = 25;

function reject(context: string, key: string, reason: string): void {
  if (readCount < MAX_LOGS) {
    readCount += 1;
    logWarn(`storageSchema:${context}`, `Rejected stored value for "${key}"`, { reason });
  }
}

/**
 * Raw read, SSR-safe. Returns null when there is no window (TanStack Start
 * renders on the server too) or when storage access is blocked.
 */
export function readRaw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Read a value that must be one of `allowed`. Anything else returns `fallback`.
 * `trim()` is applied before the comparison but the ORIGINAL allowed spelling is
 * returned, so callers can compare against their own constants.
 */
export function readString(
  key: string,
  allowed: readonly string[],
  fallback: string,
  context = "readString",
): string {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  const trimmed = raw.trim();
  for (const value of allowed) {
    if (trimmed === value) return value;
  }
  reject(context, key, `value not in allow-list of ${allowed.length}`);
  return fallback;
}

/** Write only if the value is in the allow-list. Returns whether it was stored. */
export function writeAllowedString(
  key: string,
  value: string,
  allowed: readonly string[],
): boolean {
  if (typeof window === "undefined") return false;
  if (!allowed.includes(value)) return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read a boolean. This app stores booleans as the literal strings "true" /
 * "false"; anything else falls back. (`missing` decides what an absent key means,
 * because some features default to on and others to off.)
 */
export function readBoolean(key: string, fallback: boolean, context = "readBoolean"): boolean {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  reject(context, key, `expected "true" or "false"`);
  return fallback;
}

export interface NumberRange {
  min: number;
  max: number;
  /** Treat a stored value in the future as invalid. Defaults to false. */
  rejectFuture?: boolean;
}

/**
 * Read a finite number inside [min, max].
 * `Number("")` is 0, `Number(null)` is 0 and `Number("12abc")` is NaN - all of
 * which the previous call sites accepted or silently coerced.
 */
export function readNumberInRange(
  key: string,
  range: NumberRange,
  context = "readNumberInRange",
): number | null {
  const raw = readRaw(key);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    reject(context, key, "empty value");
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    reject(context, key, "not a finite number");
    return null;
  }
  if (num < range.min || num > range.max) {
    reject(context, key, `outside range [${range.min}, ${range.max}]`);
    return null;
  }
  if (range.rejectFuture === true && num > Date.now()) {
    reject(context, key, "timestamp in the future");
    return null;
  }
  return num;
}

/** Write a number only when it is finite and inside the range.
 * `rejectFuture` is enforced on the write path too, so a value that readNumberInRange
 * would reject can never be stored in the first place (the read-side check still
 * matters - other code and older builds write this key). */
export function writeNumberInRange(key: string, value: number, range: NumberRange): boolean {
  if (typeof window === "undefined") return false;
  if (!Number.isFinite(value)) return false;
  if (value < range.min || value > range.max) return false;
  if (range.rejectFuture === true && value > Date.now()) return false;
  try {
    window.localStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export interface JsonStringArrayOptions {
  maxItems?: number;
  /** Defaults to "any string". Pass a predicate to restrict the contents. */
  isAllowedItem?: (item: unknown) => boolean;
}

/**
 * Read a JSON array of strings. The stored payload is parsed, so a caller can no
 * longer receive a string where it expects an object or array.
 * Returns [] for anything malformed - never null, so callers can spread it safely.
 */
export function readJsonStringArray(
  key: string,
  options: JsonStringArrayOptions = {},
  context = "readJsonStringArray",
): string[] {
  const raw = readRaw(key);
  if (raw === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    reject(context, key, "stored value is not valid JSON");
    return [];
  }

  if (!Array.isArray(parsed)) {
    reject(context, key, "stored value is not an array");
    return [];
  }

  const maxItems = options.maxItems ?? 50;
  const isAllowed = options.isAllowedItem ?? ((item: unknown) => typeof item === "string");
  const out: string[] = [];
  for (const item of parsed) {
    if (out.length >= maxItems) break;
    if (isAllowed(item) && typeof item === "string") out.push(item);
  }
  if (out.length !== parsed.length) {
    reject(context, key, `${parsed.length - out.length} of ${parsed.length} items rejected`);
  }
  return out;
}

// =============================================================================
// Image / URL references
// =============================================================================

const MAX_REF_LENGTH = 5_000_000; // generous: base64 artwork lives here
const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;

/**
 * Is this value safe to hand to <img src>, a `url(...)` CSS value, or
 * window.open for an image?
 *
 * Accepted:
 *   - relative paths ("/backgrounds/x.jpg", "icons/x.png")
 *   - blob: URLs (user-uploaded previews)
 *   - data:image/* (AI-generated artwork, canvas output)
 *   - https: URLs
 *
 * Rejected:
 *   - javascript:, data:text/html, file:, http: and any other scheme
 *   - values containing ")" or unbalanced quotes, which would break out of a
 *     `url(...)` CSS value even though React serialises the style
 *   - whitespace-padded schemes (" javascript:alert(1)")
 *
 * Host allow-listing is deliberately NOT done here - see the file header.
 */
export function isSafeImageRef(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length === 0) return false;
  if (trimmed.length > MAX_REF_LENGTH) return false;

  // A ")" or a quote terminates url(...) early; a leading control character can
  // hide a scheme. Reject before any parsing.
  if (trimmed.includes(")") || trimmed.includes('"') || trimmed.includes("'")) return false;
  // Control characters (U+0000-U+001F) rejected by explicit code-point check.
  // A regex range like /[\u0000-\u001f]/ is functionally the same but eslint's
  // no-control-regex flags it, and the loop makes the intent unmistakable.
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed.charCodeAt(i) < 0x20) return false;
  }

  const match = SCHEME_RE.exec(trimmed);
  if (!match) {
    // No scheme: a relative path. Safe (same-origin), and the common case for
    // bundled artwork.
    return !trimmed.startsWith("//"); // protocol-relative -> treat as remote, reject
  }

  const scheme = match[1]!.toLowerCase();
  if (scheme === "https") return true;
  if (scheme === "blob") return true;
  if (scheme === "data") return trimmed.toLowerCase().startsWith("data:image/");
  return false; // javascript:, http:, file:, data:text/..., ws:, etc.
}

/** Read one stored image reference, or null when it is missing or unsafe. */
export function readImageRef(key: string, context = "readImageRef"): string | null {
  const raw = readRaw(key);
  if (raw === null) return null;
  if (!isSafeImageRef(raw)) {
    reject(context, key, "not a safe image reference");
    return null;
  }
  return raw.trim();
}

/** Read a cached array of image URLs (gallery artwork, Wikipedia landmarks). */
export function readImageRefArray(
  key: string,
  maxItems = 20,
  context = "readImageRefArray",
): string[] {
  return readJsonStringArray(key, { maxItems, isAllowedItem: isSafeImageRef }, context);
}

export interface JsonObjectArrayOptions {
  maxItems?: number;
  /**
   * Required. Unlike `readJsonSafe`, whose type parameter is only what the caller
   * hopes for, this decides what survives: an item that fails the predicate is
   * dropped, so the caller really does get `T[]` and not "whatever was stored".
   */
  isAllowedItem: (item: unknown) => boolean;
}

/**
 * Read a JSON array of OBJECTS. `readJsonStringArray` only ever returns strings,
 * so a cache of richer records (a real-photo entry needs its url AND its license
 * and author together - splitting them into parallel arrays would let them drift
 * apart) needs its own reader.
 *
 * Same contract as every other reader here: malformed JSON, a non-array payload,
 * or items failing the predicate return what is valid (usually []), never throw,
 * and log once.
 */
export function readJsonObjectArray<T>(
  key: string,
  options: JsonObjectArrayOptions,
  context = "readJsonObjectArray",
): T[] {
  const raw = readRaw(key);
  if (raw === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    reject(context, key, "stored value is not valid JSON");
    return [];
  }

  if (!Array.isArray(parsed)) {
    reject(context, key, "stored value is not an array");
    return [];
  }

  const maxItems = options.maxItems ?? 50;
  const out: T[] = [];
  for (const item of parsed) {
    if (out.length >= maxItems) break;
    if (options.isAllowedItem(item)) out.push(item as T);
  }
  if (out.length !== parsed.length) {
    reject(context, key, `${parsed.length - out.length} of ${parsed.length} items rejected`);
  }
  return out;
}

// =============================================================================
// Font size
// =============================================================================

/**
 * The two spellings this app actually writes, in one place:
 *   - AppMenu's Size buttons write px values (14/16/18px).
 *   - __root's persisted-font effect reads % values (100/115/130%) that older
 *     builds and UI.FONT_SIZES used.
 * __root.tsx previously restricted itself to the % list with a comment claiming
 * it was "the same allow-list as AppMenu" - it was not, so a user who had chosen
 * 18px got 100% on every non-home route. Both spellings are allowed here so the
 * stored value stays valid everywhere it is applied.
 */
export const FONT_SIZE_VALUES = ["14px", "16px", "18px", "100%", "115%", "130%"] as const;
export const DEFAULT_FONT_SIZE = "16px";

export function isFontSizeValue(value: unknown): boolean {
  return typeof value === "string" && (FONT_SIZE_VALUES as readonly string[]).includes(value);
}

export function readFontSize(key: string, context = "readFontSize"): string {
  return readString(key, FONT_SIZE_VALUES, DEFAULT_FONT_SIZE, context);
}

// =============================================================================
// JSON payloads
// =============================================================================

/**
 * Read a stored JSON value, PARSED. The type parameter is what the caller hopes
 * for; it is not a check, so callers must validate the result (see
 * components/AlertConfigStorage.tsx validateAlertConfig, or readJsonStringArray
 * above for arrays of strings).
 *
 * This exists because lib/storage.ts `safeGetItem` returns the raw string while
 * being generic, so `safeGetItem<AlertWatcherConfig>(key)` type-checks and hands
 * back a string. That mismatch is what silently reset users' alert settings.
 * Prefer this for anything stored with JSON.stringify.
 */
export function readJsonSafe<T>(key: string, context = "readJsonSafe"): T | null {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    reject(context, key, "stored value is not valid JSON");
    return null;
  }
}

/**
 * Parse a JSON string that is already in hand (as opposed to stored under a key).
 * Needed when a stored payload turns out to be double-encoded: readJsonSafe(key)
 * hands back a string, and unwrapping it must parse THAT STRING - calling
 * readJsonSafe with the string as if it were a key silently returns null.
 */
export function parseJsonString<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Store a value as JSON. Returns false when the value cannot be serialised. */
export function writeJsonSafe(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  let payload: string;
  try {
    payload = JSON.stringify(value);
  } catch {
    return false;
  }
  if (payload === undefined) return false;
  try {
    window.localStorage.setItem(key, payload);
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Storage hygiene helpers
// =============================================================================

/** True for keys this app owns, so a helper can never wipe someone else's data. */
export function isOwnStorageKey(key: string): boolean {
  return key.startsWith(STORAGE_PREFIX);
}

/**
 * Delete a value only if the current value matches `expected`. Used where a
 * feature wants to clear its own cache but must not clear a value written by a
 * newer version of the app.
 */
export function removeIfMatches(key: string, expected: string): boolean {
  if (!isOwnStorageKey(key)) return false;
  if (readRaw(key) !== expected) return false;
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
