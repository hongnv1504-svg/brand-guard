import { NextRequest, NextResponse } from "next/server";
import { claude, CLAUDE_ANALYSIS_MODEL } from "@/lib/claude";
import {
  Errors,
  classifyClaudeError,
  toApiError,
  AppError,
} from "@/lib/errors";
import type {
  AnalyzedGuidelines,
  AnalyzeGuidelineSuccessResponse,
} from "@/lib/claude";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TOKENS        = 8000;
const MIN_GUIDELINE_LEN = 50;

// ── System prompt ─────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert brand guideline analyst.
Analyze this brand guideline document and extract ALL compliance rules in structured format.

Categorize rules into:
1. LOGO RULES
   - Minimum size requirements
   - Clear space requirements
   - Placement rules
   - Color variations allowed
2. COLOR RULES
   - Primary colors (Pantone, RGB, CMYK, HEX)
   - Secondary colors
   - Usage guidelines
   - Color combinations NOT allowed
3. TYPOGRAPHY RULES
   - Approved fonts (families, weights)
   - Font sizes for different uses
   - Line spacing / letter spacing
   - Fonts to NEVER use
4. LAYOUT/SPACING RULES
   - Margins and padding
   - Grid systems
   - Alignment rules
5. OTHER RULES
   - Any other compliance requirements

For EACH rule, extract:
- Rule description (clear, specific)
- Specific measurements/values (numbers, colors, etc)
- Page reference from guideline if available
- Severity: critical / important / guideline

Return ONLY valid JSON, no markdown formatting.
Use this structure:
{
  "logo":       [ { "rule": "...", "value": "...", "pageRef": "...", "severity": "critical" } ],
  "colors":     [ { "rule": "...", "value": "...", "pageRef": "...", "severity": "important" } ],
  "typography": [ { "rule": "...", "value": "...", "pageRef": "...", "severity": "guideline" } ],
  "layout":     [ { "rule": "...", "value": "...", "pageRef": "...", "severity": "guideline" } ],
  "other":      [ { "rule": "...", "value": "...", "pageRef": "...", "severity": "guideline" } ]
}`;

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── 1. Parse body ──────────────────────────────────────────────────────────
  let body: { guidelineText?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(toApiError(Errors.missingField("body")), { status: 400 });
  }

  // ── 2. Validate ────────────────────────────────────────────────────────────
  const { guidelineText } = body;

  if (!guidelineText || typeof guidelineText !== "string") {
    const err = Errors.missingField("guidelineText");
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  const trimmed = guidelineText.trim();

  if (trimmed.length < MIN_GUIDELINE_LEN) {
    const err = Errors.textTooShort();
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 3. Call Claude ─────────────────────────────────────────────────────────
  console.log(
    `[analyze-guideline] Sending ${trimmed.length.toLocaleString()} chars → ${CLAUDE_ANALYSIS_MODEL}`
  );

  let rawContent: string;
  try {
    const message = await claude.messages.create({
      model:      CLAUDE_ANALYSIS_MODEL,
      max_tokens: MAX_TOKENS,
      system:     SYSTEM_PROMPT,
      messages: [
        { role: "user", content: `Brand Guideline Document:\n\n${trimmed}` },
      ],
    });

    const block = message.content[0];
    if (!block || block.type !== "text") {
      throw Errors.claudeResponseInvalid();
    }
    rawContent = block.text;

    console.log(
      `[analyze-guideline] Response: ${rawContent.length.toLocaleString()} chars · ` +
      `stop_reason=${message.stop_reason}`
    );
  } catch (err) {
    const appErr = err instanceof AppError ? err : classifyClaudeError(err);
    console.error(`[analyze-guideline] ${appErr.code}:`, appErr.details ?? appErr.message);
    return NextResponse.json(toApiError(appErr), { status: appErr.httpStatus });
  }

  // ── 4. Parse JSON ──────────────────────────────────────────────────────────
  let rules: AnalyzedGuidelines;
  try {
    const cleaned = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    rules = JSON.parse(cleaned) as AnalyzedGuidelines;

    const keys = ["logo", "colors", "typography", "layout", "other"] as const;
    for (const key of keys) {
      if (!Array.isArray(rules[key])) rules[key] = [];
    }
  } catch (e) {
    const appErr = Errors.claudeResponseInvalid();
    console.error("[analyze-guideline] JSON parse error:", e);
    console.error("[analyze-guideline] Raw (first 500):", rawContent.slice(0, 500));
    return NextResponse.json(toApiError(appErr), { status: appErr.httpStatus });
  }

  // ── 5. Success ─────────────────────────────────────────────────────────────
  const totalRules =
    rules.logo.length + rules.colors.length +
    rules.typography.length + rules.layout.length + rules.other.length;

  console.log(`[analyze-guideline] OK — ${totalRules} rules extracted`);

  const response: AnalyzeGuidelineSuccessResponse = { success: true, rules };
  return NextResponse.json(response);
}

export async function GET() {
  return NextResponse.json(toApiError(Errors.missingField("method")), { status: 405 });
}
