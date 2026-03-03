import { NextRequest, NextResponse } from "next/server";
import { cleanText } from "@/lib/utils/cleanText";
import { Errors, toApiError } from "@/lib/errors";

// Force Node.js runtime — pdf-parse requires Node APIs (Buffer, fs)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const ACCEPTED_MIME  = "application/pdf";

// Heuristic: fewer than this many chars per page strongly suggests image-only PDF
const MIN_CHARS_PER_PAGE = 40;

interface SuccessResponse {
  success:      true;
  text:         string;
  pageCount:    number;
  fileName:     string;
  fileSizeBytes: number;
}

export async function POST(
  req: NextRequest
): Promise<NextResponse> {
  // ── 1. Parse multipart form data ───────────────────────────────────────────
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      toApiError(new Error("Could not parse form data.")),
      { status: 400 }
    );
  }

  const file = formData.get("file");

  // ── 2. Presence check ──────────────────────────────────────────────────────
  if (!file || !(file instanceof File)) {
    const err = Errors.missingField("file");
    console.warn("[upload-guideline] No file in request");
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 3. MIME + extension validation ────────────────────────────────────────
  const mimeOk = file.type === ACCEPTED_MIME;
  const extOk  = file.name.toLowerCase().endsWith(".pdf");

  if (!mimeOk || !extOk) {
    const err = Errors.fileTypeInvalid("PDF (.pdf)");
    console.warn(`[upload-guideline] Rejected file type: "${file.type}" for "${file.name}"`);
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 4. Size validation ────────────────────────────────────────────────────
  if (file.size === 0) {
    const err = Errors.fileEmpty();
    console.warn("[upload-guideline] Empty file uploaded");
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  if (file.size > MAX_SIZE_BYTES) {
    const actualMB = file.size / (1024 * 1024);
    const err      = Errors.fileTooLarge(50, actualMB);
    console.warn(`[upload-guideline] File too large: ${actualMB.toFixed(1)} MB`);
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 5. Buffer conversion ───────────────────────────────────────────────────
  let buffer: Buffer;
  try {
    const arrayBuffer = await file.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  } catch (e) {
    const err = Errors.unknown("Failed to read uploaded file buffer");
    console.error("[upload-guideline] Buffer error:", e);
    return NextResponse.json(toApiError(err), { status: 500 });
  }

  // ── 6. PDF parsing ─────────────────────────────────────────────────────────
  let rawText:   string;
  let pageCount: number;

  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    rawText   = result.text;
    pageCount = result.total;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lower = msg.toLowerCase();
    console.error("[upload-guideline] PDF parse error:", msg);

    const err =
      lower.includes("encrypt") || lower.includes("password")
        ? Errors.pdfEncrypted()
        : Errors.pdfCorrupted(msg);

    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // ── 7. Text cleaning and quality checks ───────────────────────────────────
  const text = cleanText(rawText);

  if (!text) {
    // Distinguish image-only from truly empty
    const isImageOnly =
      rawText.length > 0 && pageCount > 0 && (rawText.length / pageCount) < MIN_CHARS_PER_PAGE;

    const err = isImageOnly ? Errors.pdfImageOnly() : Errors.pdfNoText();
    console.warn(`[upload-guideline] No usable text — image-only: ${isImageOnly}, pages: ${pageCount}`);
    return NextResponse.json(toApiError(err), { status: err.httpStatus });
  }

  // Warn if text-per-page ratio is suspiciously low (partial image PDF)
  const charsPerPage = text.length / Math.max(pageCount, 1);
  if (charsPerPage < MIN_CHARS_PER_PAGE && pageCount > 1) {
    console.warn(
      `[upload-guideline] Low text density: ${charsPerPage.toFixed(0)} chars/page — ` +
      `some pages may be image-only`
    );
  }

  // ── 8. Success ─────────────────────────────────────────────────────────────
  console.log(
    `[upload-guideline] OK — "${file.name}" · ${pageCount} pages · ` +
    `${text.length.toLocaleString()} chars · ${(file.size / 1024 / 1024).toFixed(1)} MB`
  );

  const body: SuccessResponse = {
    success:       true,
    text,
    pageCount,
    fileName:      file.name,
    fileSizeBytes: file.size,
  };

  return NextResponse.json(body);
}

export async function GET() {
  return NextResponse.json(
    toApiError(Errors.missingField("method")),
    { status: 405 }
  );
}
