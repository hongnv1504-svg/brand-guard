/**
 * lib/claude.ts
 *
 * Canonical Anthropic SDK setup for BrandGuard.
 * Import `claude` (client) and the typed response interfaces from here
 * rather than initialising the SDK in individual route files.
 */

import Anthropic from "@anthropic-ai/sdk";

// ── Client singleton ──────────────────────────────────────────────────────────

if (!process.env.ANTHROPIC_API_KEY) {
  throw new Error(
    "ANTHROPIC_API_KEY is not set. " +
      "Add it to .env.local (never commit that file)."
  );
}

export const claude = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ── Model constants ───────────────────────────────────────────────────────────

export const CLAUDE_MODEL          = "claude-opus-4-6"        as const;
export const CLAUDE_ANALYSIS_MODEL = "claude-opus-4-6" as const;
export const MAX_TOKENS            = 4096 as const;

// ── TypeScript types for Claude API responses ─────────────────────────────────

/** A single compliance violation or warning found in the content. */
export interface ComplianceIssue {
  element:     string;                  // e.g. "Primary colour", "Logo spacing"
  description: string;                  // human-readable explanation
  severity:    "fail" | "warning";
}

/** A brand element that passed the compliance check. */
export interface CompliantItem {
  element:     string;
  description: string;
}

/**
 * Structured result parsed from Claude's markdown compliance report.
 * The `rawMarkdown` field always holds the original streamed text so
 * callers can render it directly if parsing is skipped.
 */
export interface ComplianceResult {
  score:           number;           // 0–100
  issues:          ComplianceIssue[];
  compliant:       CompliantItem[];
  recommendations: string[];
  rawMarkdown:     string;
}

/** Shape of the JSON body sent to /api/check-compliance */
export interface ComplianceRequestBody {
  guidelines: string;   // full text extracted from the brand-guidelines PDF
  content:    string;   // the design content / copy to check
}

/** Shape of a non-streaming error response from /api/check-compliance */
export interface ComplianceErrorResponse {
  error: string;
}

// ── Brand guideline analysis types ───────────────────────────────────────────

/** A single extracted rule from a brand guideline document. */
export interface BrandRule {
  rule:      string;                               // clear, specific description
  value?:    string;                               // measurements / colour codes / numbers
  pageRef?:  string;                               // page reference in the source PDF
  severity:  "critical" | "important" | "guideline";
}

/**
 * Full set of structured rules returned by /api/analyze-guideline.
 * Each key maps to an array of BrandRule objects.
 */
export interface AnalyzedGuidelines {
  logo:       BrandRule[];
  colors:     BrandRule[];
  typography: BrandRule[];
  layout:     BrandRule[];
  other:      BrandRule[];
}

/** Shape of the JSON body sent to /api/analyze-guideline */
export interface AnalyzeGuidelineRequestBody {
  guidelineText: string;
}

/** Success response from /api/analyze-guideline */
export interface AnalyzeGuidelineSuccessResponse {
  success: true;
  rules:   AnalyzedGuidelines;
}

/** Error response from /api/analyze-guideline */
export interface AnalyzeGuidelineErrorResponse {
  success: false;
  error:   string;
}

// ── SDK event type aliases ─────────────────────────────────────────────────────

export type SDKMessageStreamEvent = Anthropic.MessageStreamEvent;
export type SDKTextDelta          = Anthropic.Messages.TextDelta;
export type SDKMessage            = Anthropic.Message;
