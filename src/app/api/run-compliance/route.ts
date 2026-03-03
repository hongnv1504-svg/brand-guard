import { NextRequest, NextResponse } from "next/server";
import { claude, CLAUDE_ANALYSIS_MODEL } from "@/lib/claude";
import {
  Errors,
  classifyClaudeError,
  toApiError,
  AppError,
} from "@/lib/errors";
import type { AnalyzedGuidelines } from "@/lib/claude";
import type { ComplianceReport } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Claude Vision: 5 MB per image recommended ceiling
const MAX_IMAGE_MB = 5;

// ── Types ─────────────────────────────────────────────────────────────────────

type SupportedMime = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

interface RunComplianceBody {
  analyzedRules:     AnalyzedGuidelines;
  designImageBase64: string;
  designMimeType:    SupportedMime;
  guidelineName?:    string;
  designFileName?:   string;
}

type RunComplianceSuccess = {
  success: true;
  report:  Omit<ComplianceReport, "id" | "createdAt">;
};

// ── System prompt ─────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert brand compliance analyst with a keen eye for visual design.

You will receive:
1. A set of brand rules extracted from brand guidelines (as a structured text list)
2. A design image to evaluate visually

Your task is to check the design image against every brand rule and produce a detailed compliance report.

Scoring:
- Start at 100
- Deduct per violation based on severity:
  critical  → −15 points each
  warning   → −8  points each
  info      → −3  points each
- Floor at 0

Assessment guidance:
- Only flag violations you can actually observe in the image
- If a rule cannot be verified from the image alone, mark it as PASSED and note it in the description
- Be specific: name exact colors, exact pixel measurements you observe, exact font names if readable
- Use direct language: "The button uses #2563EB, the spec requires #1A56DB"

Return ONLY valid JSON — no markdown, no code fences, no extra text. Use this exact schema:
{
  "score": <integer 0–100>,
  "violations": [
    {
      "id":        "<short unique id: v1, v2, ...>",
      "severity":  "<critical|warning|info>",
      "category":  "<Logo|Colors|Typography|Layout|Other>",
      "rule":      "<verbatim rule text from the input>",
      "issue":     "<specific observation: what is wrong in this design>",
      "fix":       "<actionable step the designer must take>",
      "reference": "<guideline section name, if available>",
      "pageRef":   "<page number as a string, if available>"
    }
  ],
  "passed": [
    {
      "category":    "<same categories>",
      "rule":        "<verbatim rule text>",
      "description": "<brief reason why it passes>"
    }
  ],
  "recommendations": [
    "<top 3–5 high-priority, actionable sentences>"
  ]
}`;

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── 1. Parse body ──────────────────────────────────────────────────────────
  let body: RunComplianceBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(toApiError(Errors.missingField("body")), { status: 400 });
  }

  const {
    analyzedRules,
    designImageBase64,
    designMimeType,
    guidelineName,
    designFileName,
  } = body;

  // ── 2. Validate ────────────────────────────────────────────────────────────
  if (!analyzedRules || !designImageBase64 || !designMimeType) {
    const missing = !analyzedRules
      ? "analyzedRules"
      : !designImageBase64
      ? "designImageBase64"
      : "designMimeType";
    const err = Errors.missingField(missing);
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 3. Image size guard ────────────────────────────────────────────────────
  // base64 is ~4/3× the binary size; estimate the raw byte count
  const estimatedMB = (designImageBase64.length * 0.75) / (1024 * 1024);
  if (estimatedMB > MAX_IMAGE_MB) {
    const err = Errors.imageTooLargeForVision(estimatedMB);
    console.warn(`[run-compliance] Image too large: ~${estimatedMB.toFixed(1)} MB`);
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // Validate base64 string is not obviously corrupt
  if (!/^[A-Za-z0-9+/]+=*$/.test(designImageBase64.slice(0, 100))) {
    const err = Errors.imageInvalid();
    console.warn("[run-compliance] Invalid base64 image data");
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 4. Build rules text ───────────────────────────────────────────────────
  const CATEGORY_MAP: Record<keyof AnalyzedGuidelines, string> = {
    logo: "Logo", colors: "Colors", typography: "Typography",
    layout: "Layout", other: "Other",
  };

  const rulesLines: string[] = [];
  for (const [catKey, catLabel] of Object.entries(CATEGORY_MAP)) {
    const rules = analyzedRules[catKey as keyof AnalyzedGuidelines] ?? [];
    for (const r of rules) {
      const parts = [`[${catLabel}/${r.severity.toUpperCase()}]`, r.rule];
      if (r.value)   parts.push(`(value: ${r.value})`);
      if (r.pageRef) parts.push(`(p.${r.pageRef})`);
      rulesLines.push(parts.join(" "));
    }
  }

  const totalRules = rulesLines.length;
  const rulesText  = rulesLines.join("\n");

  console.log(
    `[run-compliance] Checking ${totalRules} rules · image ~${estimatedMB.toFixed(1)} MB ` +
    `(${designMimeType})`
  );

  // ── 5. Call Claude Vision ──────────────────────────────────────────────────
  let rawContent: string;
  try {
    const message = await claude.messages.create({
      model:      CLAUDE_ANALYSIS_MODEL,
      max_tokens: 8000,
      system:     SYSTEM_PROMPT,
      messages: [
        {
          role:    "user",
          content: [
            {
              type: "text",
              text: `Brand Rules (${totalRules} total):\n\n${rulesText}\n\n` +
                    `Now analyze the design image against these rules:`,
            },
            {
              type:   "image",
              source: {
                type:       "base64",
                media_type: designMimeType,
                data:       designImageBase64,
              },
            },
          ],
        },
      ],
    });

    const block = message.content[0];
    if (!block || block.type !== "text") {
      throw Errors.claudeResponseInvalid();
    }
    rawContent = block.text;

    console.log(
      `[run-compliance] Response: ${rawContent.length.toLocaleString()} chars · ` +
      `stop_reason=${message.stop_reason}`
    );
  } catch (err) {
    const appErr = err instanceof AppError ? err : classifyClaudeError(err);
    console.error(`[run-compliance] ${appErr.code}:`, appErr.details ?? appErr.message);
    return NextResponse.json(toApiError(appErr), { status: appErr.httpStatus });
  }

  // ── 6. Parse JSON ──────────────────────────────────────────────────────────
  let parsed: {
    score:           number;
    violations:      ComplianceReport["violations"];
    passed:          ComplianceReport["passed"];
    recommendations: string[];
  };

  try {
    const cleaned = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    parsed = JSON.parse(cleaned);

    // Normalise and clamp
    if (typeof parsed.score !== "number")   parsed.score = 50;
    parsed.score = Math.max(0, Math.min(100, Math.round(parsed.score)));

    if (!Array.isArray(parsed.violations))      parsed.violations = [];
    if (!Array.isArray(parsed.passed))           parsed.passed = [];
    if (!Array.isArray(parsed.recommendations))  parsed.recommendations = [];

    // Ensure IDs
    parsed.violations = parsed.violations.map((v, i) => ({
      ...v,
      id: v.id ?? `v${i + 1}`,
    }));
  } catch (e) {
    const appErr = Errors.claudeResponseInvalid();
    console.error("[run-compliance] JSON parse error:", e);
    console.error("[run-compliance] Raw (first 600):", rawContent.slice(0, 600));
    return NextResponse.json(toApiError(appErr), { status: appErr.httpStatus });
  }

  // ── 7. Success ─────────────────────────────────────────────────────────────
  console.log(
    `[run-compliance] OK — score=${parsed.score} · ` +
    `violations=${parsed.violations.length} · passed=${parsed.passed.length}`
  );

  const report: Omit<ComplianceReport, "id" | "createdAt"> = {
    score:           parsed.score,
    guidelineName,
    designFileName,
    violations:      parsed.violations,
    passed:          parsed.passed,
    recommendations: parsed.recommendations,
  };

  const response: RunComplianceSuccess = { success: true, report };
  return NextResponse.json(response);
}

export async function GET() {
  return NextResponse.json(toApiError(Errors.missingField("method")), { status: 405 });
}
