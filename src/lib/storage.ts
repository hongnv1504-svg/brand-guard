"use client";

// ── Storage key helpers ───────────────────────────────────────────────────────

const KEYS = {
  index: "brand-guard:guidelines",
  entry: (id: string) => `brand-guard:guideline:${id}`,
} as const;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface GuidelineMeta {
  id: string;
  fileName: string;
  charCount: number;
  savedAt: string; // ISO-8601
}

export interface GuidelineEntry extends GuidelineMeta {
  text: string;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

function readIndex(): GuidelineMeta[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.index) ?? "[]");
  } catch {
    return [];
  }
}

function writeIndex(index: GuidelineMeta[]): void {
  localStorage.setItem(KEYS.index, JSON.stringify(index));
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Persist extracted guideline text to localStorage.
 * Generates a unique ID and returns it.
 */
export function saveGuideline(text: string, fileName: string): string {
  const id = crypto.randomUUID();

  const meta: GuidelineMeta = {
    id,
    fileName,
    charCount: text.length,
    savedAt: new Date().toISOString(),
  };

  // Store the full text under its own key to keep the index small
  localStorage.setItem(KEYS.entry(id), text);

  const index = readIndex();
  index.push(meta);
  writeIndex(index);

  return id;
}

/**
 * Retrieve a stored guideline by ID.
 * Returns null if the ID is not found in the index or the text is missing.
 */
export function getGuideline(id: string): GuidelineEntry | null {
  const meta = readIndex().find((g) => g.id === id);
  if (!meta) return null;

  const text = localStorage.getItem(KEYS.entry(id));
  if (text === null) return null;

  return { ...meta, text };
}

/**
 * List all stored guidelines (metadata only — no text).
 * Sorted newest-first.
 */
export function listGuidelines(): GuidelineMeta[] {
  return readIndex().sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

// ── Compliance report types ───────────────────────────────────────────────────

export interface ComplianceViolation {
  id: string;
  category: string;
  rule: string;
  issue: string;
  fix: string;
  reference?: string;
  pageRef?: string;
  severity: "critical" | "warning" | "info";
}

export interface PassedRule {
  category: string;
  rule: string;
  description: string;
}

export interface ComplianceReport {
  id: string;
  score: number;
  guidelineName?: string;
  designFileName?: string;
  designThumbnail?: string; // base64 data-url
  createdAt: string;        // ISO-8601
  projectId?: string;       // UUID of the linked project (if check was run from dashboard)
  violations: ComplianceViolation[];
  passed: PassedRule[];
  recommendations: string[];
}

// ── Report storage ────────────────────────────────────────────────────────────

const REPORT_KEYS = {
  latest: "brand-guard:latest-report",
  index:  "brand-guard:reports",
  entry:  (id: string) => `brand-guard:report:${id}`,
} as const;

/** Save a compliance report; also marks it as the latest. Returns its ID. */
export function saveReport(report: Omit<ComplianceReport, "id" | "createdAt">): string {
  const id = crypto.randomUUID();
  const full: ComplianceReport = { ...report, id, createdAt: new Date().toISOString() };
  localStorage.setItem(REPORT_KEYS.entry(id), JSON.stringify(full));
  localStorage.setItem(REPORT_KEYS.latest, id);

  // Keep a lightweight index (id + createdAt + score)
  const idx: { id: string; createdAt: string; score: number }[] = JSON.parse(
    localStorage.getItem(REPORT_KEYS.index) ?? "[]"
  );
  idx.unshift({ id, createdAt: full.createdAt, score: full.score });
  localStorage.setItem(REPORT_KEYS.index, JSON.stringify(idx.slice(0, 50)));

  return id;
}

/** Get a report by ID. Returns null if not found. */
export function getReport(id: string): ComplianceReport | null {
  try {
    const raw = localStorage.getItem(REPORT_KEYS.entry(id));
    return raw ? (JSON.parse(raw) as ComplianceReport) : null;
  } catch {
    return null;
  }
}

/** Get the most recently saved report. Returns null if none exist. */
export function getLatestReport(): ComplianceReport | null {
  const id = localStorage.getItem(REPORT_KEYS.latest);
  return id ? getReport(id) : null;
}
