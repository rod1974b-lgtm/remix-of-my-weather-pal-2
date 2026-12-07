// src/lib/errorHandling.ts
// Standardized error handling utilities for My Weather Pal

export interface AppError extends Error {
  code?: string;
  status?: number;
  cause?: unknown;
  userMessage?: string;
  /** Seconds from Retry-After header (delta-seconds or HTTP-date parsed), if present */
  retryAfter?: number;
}

/**
 * Creates a standardized application error with optional user-facing message
 */
export function createAppError(
  message: string,
  options: {
    code?: string;
    status?: number;
    cause?: unknown;
    userMessage?: string;
    retryAfter?: number;
  } = {},
): AppError {
  const error = new Error(message) as AppError;
  error.name = "AppError";
  if (options.code !== undefined) error.code = options.code;
  if (options.status !== undefined) error.status = options.status;
  if (options.cause !== undefined) error.cause = options.cause;
  if (options.userMessage !== undefined) error.userMessage = options.userMessage;
  if (options.retryAfter !== undefined) error.retryAfter = options.retryAfter;
  return error;
}

/**
 * Checks if an error is an AppError
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof Error && error.name === "AppError";
}

/**
 * Safely extracts a user-friendly message from any error
 */
export function getUserMessage(error: unknown, fallback = "Something went wrong"): string {
  if (isAppError(error) && error.userMessage) {
    return error.userMessage;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return fallback;
}

/**
 * Standardized error logging - only logs in development mode
 */
export function logError(context: string, error: unknown, meta?: Record<string, unknown>): void {
  if (typeof import.meta !== "undefined" && import.meta.env?.DEV) {
    const errorInfo =
      error instanceof Error ? { message: error.message, stack: error.stack } : error;
    console.error(`[${context}]`, errorInfo, meta ?? "");
  }
}

/**
 * Standardized warning logging - only logs in development mode
 */
export function logWarn(context: string, message: string, meta?: Record<string, unknown>): void {
  if (typeof import.meta !== "undefined" && import.meta.env?.DEV) {
    console.warn(`[${context}]`, message, meta ?? "");
  }
}

/**
 * Safe async execution with standardized error handling
 * Returns [error, null] on failure, [null, result] on success
 */
export async function safeAsync<T>(
  fn: () => Promise<T>,
  context: string,
): Promise<[AppError | null, T | null]> {
  try {
    const result = await fn();
    return [null, result];
  } catch (error) {
    const appError =
      error instanceof Error
        ? createAppError(error.message, { cause: error })
        : createAppError(String(error));
    logError(context, appError);
    return [appError, null];
  }
}

/**
 * Safe sync execution with standardized error handling
 */
export function safeSync<T>(fn: () => T, context: string): [AppError | null, T | null] {
  try {
    const result = fn();
    return [null, result];
  } catch (error) {
    const appError =
      error instanceof Error
        ? createAppError(error.message, { cause: error })
        : createAppError(String(error));
    logError(context, appError);
    return [appError, null];
  }
}

/**
 * Retry helper with exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    retries?: number;
    delayMs?: number;
    context?: string;
    shouldRetry?: (error: unknown) => boolean;
  } = {},
): Promise<T> {
  const { retries = 2, delayMs = 600, context = "retry", shouldRetry } = options;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isLastAttempt = attempt === retries;
      const shouldRetryThis = shouldRetry ? shouldRetry(error) : true;

      if (isLastAttempt || !shouldRetryThis) {
        const appError =
          error instanceof Error
            ? createAppError(error.message, { cause: error })
            : createAppError(String(error));
        logError(context, appError, { attempt: attempt + 1, retries });
        throw appError;
      }

      logWarn(context, `Attempt ${attempt + 1} failed, retrying...`, {
        error: getUserMessage(error),
      });
      await new Promise((resolve) =>
        setTimeout(resolve, delayMs * Math.pow(2, attempt) + Math.random() * 200),
      );
    }
  }

  // This should never be reached due to the throw above
  throw createAppError("Retry exhausted");
}

/**
 * Standardized fetch wrapper with error handling
 */
export async function safeFetch(
  url: string,
  options: RequestInit & { context?: string } = {},
): Promise<[AppError | null, Response | null]> {
  const { context = "fetch", ...fetchOptions } = options;

  try {
    const response = await fetch(url, fetchOptions);
    if (!response.ok) {
      // Parse Retry-After so callers (e.g. geocoding) can honour it without
      // needing access to the Response object (which is discarded here).
      let retryAfter: number | undefined;
      const ra = response.headers.get("Retry-After");
      if (ra) {
        const secs = Number(ra);
        if (Number.isFinite(secs) && secs >= 0) {
          retryAfter = secs;
        } else {
          const date = Date.parse(ra);
          if (!Number.isNaN(date)) retryAfter = Math.max(0, Math.ceil((date - Date.now()) / 1000));
        }
      }

      const error = createAppError(`HTTP ${response.status}`, {
        code: "HTTP_ERROR",
        status: response.status,
        userMessage: "Request failed. Please try again.",
        ...(retryAfter !== undefined ? { retryAfter } : {}),
      });
      logError(context, error, { url, status: response.status, retryAfter });
      return [error, null];
    }
    return [null, response];
  } catch (error) {
    const appError =
      error instanceof Error
        ? createAppError(error.message, { cause: error, code: "NETWORK_ERROR" })
        : createAppError(String(error), { code: "NETWORK_ERROR" });
    logError(context, appError, { url });
    return [appError, null];
  }
}

/**
 * Safe JSON parsing
 */
export function safeJsonParse<T>(json: string, context: string): [AppError | null, T | null] {
  try {
    const parsed = JSON.parse(json) as T;
    return [null, parsed];
  } catch (error) {
    const appError = createAppError("Failed to parse JSON", {
      code: "PARSE_ERROR",
      cause: error,
    });
    logError(context, appError, { jsonPreview: json.slice(0, 100) });
    return [appError, null];
  }
}

/**
 * Safe localStorage access
 */
export function safeStorageGet<T>(key: string, context: string): [AppError | null, T | null] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [null, null];
    return safeJsonParse<T>(raw, context);
  } catch (error) {
    const appError = createAppError("Storage read failed", { code: "STORAGE_ERROR", cause: error });
    logError(context, appError, { key });
    return [appError, null];
  }
}

export function safeStorageSet(
  key: string,
  value: unknown,
  context: string,
): [AppError | null, boolean] {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return [null, true];
  } catch (error) {
    const appError = createAppError("Storage write failed", {
      code: "STORAGE_ERROR",
      cause: error,
    });
    logError(context, appError, { key });
    return [appError, false];
  }
}

export function safeStorageRemove(key: string, context: string): [AppError | null, boolean] {
  try {
    localStorage.removeItem(key);
    return [null, true];
  } catch (error) {
    const appError = createAppError("Storage remove failed", {
      code: "STORAGE_ERROR",
      cause: error,
    });
    logError(context, appError, { key });
    return [appError, false];
  }
}
