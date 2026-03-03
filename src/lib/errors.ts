/**
 * lib/errors.ts
 *
 * Centralised error system for BrandGuard.
 *
 * Works on BOTH client and server — no framework/SDK imports.
 *
 * Exports:
 *   AppErrorCode         — union of all machine-readable error codes
 *   AppError             — typed Error subclass with code + suggestion + retryable
 *   Errors               — factory for every pre-defined error
 *   classifyClaudeError  — converts raw Anthropic SDK throws → AppError
 *   classifyFetchError   — converts raw fetch throws → AppError
 *   toApiError           — converts any error → Next.js API response body
 *   StepError            — frontend state type (message, suggestion, code, retryable)
 *   parseApiError        — parses API error JSON → StepError
 *   asStepError          — converts any thrown value → StepError
 *   fetchWithTimeout     — fetch() wrapper with AbortController timeout
 *   formatDropzoneError  — cleans react-dropzone messages
 *   getErrorMessage      — safe message extractor
 */

// ── Error codes ───────────────────────────────────────────────────────────────

export type AppErrorCode =
  // Network
  | "NETWORK_TIMEOUT"
  | "NETWORK_OFFLINE"
  | "NETWORK_SERVER_ERROR"
  // File validation
  | "FILE_TOO_LARGE"
  | "FILE_TYPE_INVALID"
  | "FILE_EMPTY"
  // PDF parsing
  | "PDF_ENCRYPTED"
  | "PDF_IMAGE_ONLY"
  | "PDF_PARSE_FAILED"
  | "PDF_NO_TEXT"
  // Image processing
  | "IMAGE_TOO_LARGE"
  | "IMAGE_INVALID"
  | "IMAGE_PROCESSING_FAILED"
  // Claude API
  | "CLAUDE_RATE_LIMIT"
  | "CLAUDE_TOKEN_LIMIT"
  | "CLAUDE_OVERLOADED"
  | "CLAUDE_AUTH_FAILED"
  | "CLAUDE_TIMEOUT"
  | "CLAUDE_RESPONSE_INVALID"
  // Validation
  | "VALIDATION_ERROR"
  // Catch-all
  | "UNKNOWN_ERROR";

/** Codes where "try again with the same input" won't help */
const NON_RETRYABLE = new Set<AppErrorCode>([
  "FILE_TOO_LARGE",
  "FILE_TYPE_INVALID",
  "FILE_EMPTY",
  "PDF_ENCRYPTED",
  "PDF_IMAGE_ONLY",
  "PDF_PARSE_FAILED",
  "PDF_NO_TEXT",
  "IMAGE_TOO_LARGE",
  "IMAGE_INVALID",
  "IMAGE_PROCESSING_FAILED",
  "CLAUDE_TOKEN_LIMIT",
  "CLAUDE_AUTH_FAILED",
  "VALIDATION_ERROR",
]);

export function isRetryable(code: AppErrorCode): boolean {
  return !NON_RETRYABLE.has(code);
}

// ── AppError class ────────────────────────────────────────────────────────────

interface ErrorPayload {
  code:        AppErrorCode;
  /** User-facing message — concise, plain English */
  message:     string;
  /** What the user should do next */
  suggestion:  string;
  /** Technical detail logged to console only, never sent to users */
  details?:    string;
  /** HTTP status code for API route responses */
  httpStatus?: number;
}

export class AppError extends Error {
  readonly code:       AppErrorCode;
  readonly suggestion: string;
  readonly retryable:  boolean;
  readonly details?:   string;
  readonly httpStatus: number;

  constructor(payload: ErrorPayload) {
    super(payload.message);
    this.name       = "AppError";
    this.code       = payload.code;
    this.suggestion = payload.suggestion;
    this.retryable  = isRetryable(payload.code);
    this.details    = payload.details;
    this.httpStatus = payload.httpStatus ?? 500;
  }
}

// ── Error factory ─────────────────────────────────────────────────────────────

export const Errors = {

  // ── Network ───────────────────────────────────────────────────────────────

  networkTimeout: () => new AppError({
    code:       "NETWORK_TIMEOUT",
    message:    "The request timed out.",
    suggestion: "Check your internet connection and try again.",
    httpStatus: 504,
  }),

  networkOffline: () => new AppError({
    code:       "NETWORK_OFFLINE",
    message:    "Network connection failed.",
    suggestion: "Check your internet connection and reload the page.",
    httpStatus: 503,
  }),

  networkServer: (status: number) => new AppError({
    code:       "NETWORK_SERVER_ERROR",
    message:    `Server error (${status}).`,
    suggestion: "Refresh the page and try again.",
    httpStatus: 500,
  }),

  // ── File validation ───────────────────────────────────────────────────────

  fileTooLarge: (maxMB: number, actualMB?: number) => new AppError({
    code:    "FILE_TOO_LARGE",
    message: actualMB != null
      ? `File is too large (${actualMB.toFixed(1)} MB). Maximum allowed is ${maxMB} MB.`
      : `File exceeds the ${maxMB} MB limit.`,
    suggestion: "Compress the file or split it into smaller parts.",
    httpStatus: 413,
  }),

  fileTypeInvalid: (accepted: string) => new AppError({
    code:       "FILE_TYPE_INVALID",
    message:    `Invalid file type. Only ${accepted} files are accepted.`,
    suggestion: `Convert your file to ${accepted} format and try again.`,
    httpStatus: 415,
  }),

  fileEmpty: () => new AppError({
    code:       "FILE_EMPTY",
    message:    "The uploaded file is empty.",
    suggestion: "Choose a file with content and try again.",
    httpStatus: 400,
  }),

  // ── PDF parsing ───────────────────────────────────────────────────────────

  pdfEncrypted: () => new AppError({
    code:       "PDF_ENCRYPTED",
    message:    "This PDF is password-protected.",
    suggestion: "Open the PDF, remove the password protection, and upload the unlocked version.",
    httpStatus: 422,
  }),

  pdfImageOnly: () => new AppError({
    code:       "PDF_IMAGE_ONLY",
    message:    "This PDF appears to contain only scanned images with no extractable text.",
    suggestion: "Export a text-based PDF from your design tool, or use OCR software to add a text layer first.",
    httpStatus: 422,
  }),

  pdfCorrupted: (detail?: string) => new AppError({
    code:       "PDF_PARSE_FAILED",
    message:    "Could not read this PDF. The file may be corrupted or use an unsupported version.",
    suggestion: "Re-export the PDF from your original application (Figma, Adobe, etc.) and try again.",
    details:    detail,
    httpStatus: 422,
  }),

  pdfNoText: () => new AppError({
    code:       "PDF_NO_TEXT",
    message:    "No readable text was found in this PDF.",
    suggestion: "Ensure the document has a text layer. Scanned PDFs are not supported.",
    httpStatus: 422,
  }),

  // ── Image ─────────────────────────────────────────────────────────────────

  imageTooLargeForVision: (actualMB: number) => new AppError({
    code:       "IMAGE_TOO_LARGE",
    message:    `Design image is too large for AI analysis (${actualMB.toFixed(1)} MB). Maximum is 5 MB.`,
    suggestion: "Resize or compress the image to under 5 MB and try again.",
    httpStatus: 413,
  }),

  imageInvalid: () => new AppError({
    code:       "IMAGE_INVALID",
    message:    "This image file appears to be corrupted or in an unsupported format.",
    suggestion: "Re-export the image as PNG or JPG from your design tool and try again.",
    httpStatus: 422,
  }),

  imageProcessingFailed: () => new AppError({
    code:       "IMAGE_PROCESSING_FAILED",
    message:    "Failed to process the image.",
    suggestion: "Try a different image or re-export it as PNG from your design tool.",
    httpStatus: 422,
  }),

  // ── Claude API ────────────────────────────────────────────────────────────

  claudeRateLimit: () => new AppError({
    code:       "CLAUDE_RATE_LIMIT",
    message:    "API rate limit reached.",
    suggestion: "Please wait 60 seconds and try again.",
    httpStatus: 429,
  }),

  claudeTokenLimit: () => new AppError({
    code:       "CLAUDE_TOKEN_LIMIT",
    message:    "The document is too long for the AI to process in one request.",
    suggestion: "Upload a shorter guidelines document, or extract only the key brand rules into a new PDF.",
    httpStatus: 413,
  }),

  claudeOverloaded: () => new AppError({
    code:       "CLAUDE_OVERLOADED",
    message:    "The AI service is temporarily overloaded.",
    suggestion: "Wait 30 seconds and try again.",
    httpStatus: 503,
  }),

  claudeAuthFailed: () => new AppError({
    code:       "CLAUDE_AUTH_FAILED",
    message:    "AI service authentication failed.",
    suggestion: "Check that ANTHROPIC_API_KEY is set correctly in .env.local.",
    httpStatus: 502,
  }),

  claudeTimeout: () => new AppError({
    code:       "CLAUDE_TIMEOUT",
    message:    "The AI service took too long to respond.",
    suggestion: "Try again. For very large documents, consider uploading a more concise version.",
    httpStatus: 504,
  }),

  claudeResponseInvalid: () => new AppError({
    code:       "CLAUDE_RESPONSE_INVALID",
    message:    "The AI returned an unexpected response.",
    suggestion: "This is a temporary issue — please retry.",
    httpStatus: 502,
  }),

  // ── Validation ────────────────────────────────────────────────────────────

  missingField: (field: string) => new AppError({
    code:       "VALIDATION_ERROR",
    message:    `Missing required field: "${field}".`,
    suggestion: "Ensure all required information is provided.",
    httpStatus: 400,
  }),

  textTooShort: () => new AppError({
    code:       "VALIDATION_ERROR",
    message:    "The guideline text is too short to analyze (minimum 50 characters).",
    suggestion: "Upload a more complete brand guidelines document.",
    httpStatus: 400,
  }),

  // ── Catch-all ─────────────────────────────────────────────────────────────

  unknown: (detail?: string) => new AppError({
    code:       "UNKNOWN_ERROR",
    message:    "An unexpected error occurred.",
    suggestion: "Refresh the page and try again. If the problem persists, check the browser console.",
    details:    detail,
    httpStatus: 500,
  }),
} as const;

// ── Claude error classifier ───────────────────────────────────────────────────
// Duck-typed — no Anthropic SDK import needed, works across SDK versions.

export function classifyClaudeError(err: unknown): AppError {
  if (!(err instanceof Error)) return Errors.unknown(String(err));

  const msg    = err.message?.toLowerCase() ?? "";
  const name   = err.constructor?.name ?? "";
  const status = (err as { status?: number }).status;

  // Timeout (must check before connection error — it's a subclass)
  if (
    name === "APIConnectionTimeoutError" ||
    name.toLowerCase().includes("timeout") ||
    msg.includes("timeout")
  ) {
    return Errors.claudeTimeout();
  }

  // Network / connection failures
  if (
    name === "APIConnectionError" ||
    msg.includes("econnrefused") ||
    msg.includes("econnreset") ||
    msg.includes("network") ||
    msg.includes("fetch") ||
    msg.includes("failed to fetch")
  ) {
    return Errors.networkOffline();
  }

  // Authentication  (status 401)
  if (status === 401 || name === "AuthenticationError" || msg.includes("authentication")) {
    return Errors.claudeAuthFailed();
  }

  // Rate limited  (status 429)
  if (status === 429 || name === "RateLimitError" || msg.includes("rate limit") || msg.includes("rate_limit")) {
    return Errors.claudeRateLimit();
  }

  // Overloaded  (status 529, Anthropic-specific)
  if (status === 529 || msg.includes("overloaded")) {
    return Errors.claudeOverloaded();
  }

  // Other 5xx server errors
  if (status && status >= 500) {
    return Errors.claudeOverloaded();
  }

  // Context / token limit (400 with relevant message)
  if (
    status === 400 &&
    (msg.includes("too long") || msg.includes("token") || msg.includes("context length"))
  ) {
    return Errors.claudeTokenLimit();
  }

  // Fallback — keep the original message visible in logs
  return new AppError({
    code:       "CLAUDE_RESPONSE_INVALID",
    message:    "Claude API error.",
    suggestion: "Please try again. If the issue persists, check your API key and usage quota.",
    details:    err.message,
    httpStatus: 502,
  });
}

// ── Fetch error classifier ────────────────────────────────────────────────────

export function classifyFetchError(err: unknown): AppError {
  if (!(err instanceof Error)) return Errors.unknown(String(err));

  const msg = err.message?.toLowerCase() ?? "";

  if (err.name === "AbortError" || msg.includes("abort")) {
    return Errors.networkTimeout();
  }
  if (
    msg.includes("failed to fetch") ||
    msg.includes("load failed") ||
    msg.includes("network") ||
    msg.includes("fetch")
  ) {
    return Errors.networkOffline();
  }
  return Errors.unknown(err.message);
}

// ── API response helper (for Next.js route handlers) ─────────────────────────

/**
 * Convert any thrown value into the standard API error body.
 * Always `{ success: false, error, code, suggestion }`.
 */
export function toApiError(err: unknown): {
  success:    false;
  error:      string;
  code:       AppErrorCode;
  suggestion: string;
} {
  const appErr = err instanceof AppError ? err : Errors.unknown(getErrorMessage(err));
  return {
    success:    false,
    error:      appErr.message,
    code:       appErr.code,
    suggestion: appErr.suggestion,
  };
}

// ── Frontend helpers ──────────────────────────────────────────────────────────

/** Shape stored in React state for per-step error info */
export interface StepError {
  message:    string;
  suggestion: string;
  code:       AppErrorCode;
  retryable:  boolean;
}

/**
 * Parse an API error response `{ error, code, suggestion }` into a StepError.
 * Safe to call with partial / unknown objects.
 */
export function parseApiError(data: {
  error?:      string;
  code?:       AppErrorCode;
  suggestion?: string;
}): StepError {
  const code = data.code ?? "UNKNOWN_ERROR";
  return {
    message:    data.error      ?? "Something went wrong.",
    suggestion: data.suggestion ?? "Please try again.",
    code,
    retryable:  isRetryable(code),
  };
}

/**
 * Convert any thrown value (AppError OR raw Error) into a StepError.
 * Use this in component catch-blocks when the error is already typed.
 */
export function asStepError(err: unknown): StepError {
  if (err instanceof AppError) {
    return {
      message:    err.message,
      suggestion: err.suggestion,
      code:       err.code,
      retryable:  err.retryable,
    };
  }
  const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
  return {
    message:    msg,
    suggestion: "Refresh the page and try again.",
    code:       "UNKNOWN_ERROR",
    retryable:  true,
  };
}

// ── fetchWithTimeout ──────────────────────────────────────────────────────────

/**
 * fetch() wrapper that throws a typed AppError on timeout or network failure.
 *
 * @param url        Request URL
 * @param options    Standard RequestInit (signal is added automatically)
 * @param timeoutMs  Milliseconds before aborting (default 120 000 = 2 min)
 */
export async function fetchWithTimeout(
  url:        string,
  options:    RequestInit = {},
  timeoutMs = 120_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw Errors.networkTimeout();
    throw classifyFetchError(err);
  } finally {
    clearTimeout(timer);
  }
}

// ── Dropzone error formatter ──────────────────────────────────────────────────

/**
 * Turn react-dropzone's raw rejection messages into readable strings.
 *
 * @param raw    Message from `rejected[0].errors[0].message`
 * @param maxMB  The configured max file size in MB (for the message)
 */
export function formatDropzoneError(raw: string, maxMB: number): string {
  const lower = raw.toLowerCase();
  if (lower.includes("larger than") || lower.includes("bytes")) {
    return `File exceeds the ${maxMB} MB limit. Please use a smaller file.`;
  }
  if (lower.includes("type must be") || lower.includes("file type")) {
    return "Invalid file type — please check the accepted formats shown above.";
  }
  return raw;
}

// ── Safe message extractor ────────────────────────────────────────────────────

export function getErrorMessage(err: unknown): string {
  if (err instanceof Error)   return err.message;
  if (typeof err === "string") return err;
  return "An unexpected error occurred.";
}
