"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ScanSearch, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScoreBadge, CheckStatusBadge } from "@/components/projects/ProjectActions";

// ── recharts: dynamic import to avoid SSR issues ─────────────────────────────

const LineChart     = dynamic(() => import("recharts").then((m) => m.LineChart),     { ssr: false });
const Line          = dynamic(() => import("recharts").then((m) => m.Line),          { ssr: false });
const XAxis         = dynamic(() => import("recharts").then((m) => m.XAxis),         { ssr: false });
const YAxis         = dynamic(() => import("recharts").then((m) => m.YAxis),         { ssr: false });
const CartesianGrid = dynamic(() => import("recharts").then((m) => m.CartesianGrid), { ssr: false });
const Tooltip       = dynamic(() => import("recharts").then((m) => m.Tooltip),       { ssr: false });
const ResponsiveContainer = dynamic(
  () => import("recharts").then((m) => m.ResponsiveContainer),
  { ssr: false },
);

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CheckRow {
  id:               string;
  file_name:        string | null;
  status:           string;
  score:            number | null;
  violations:       unknown;
  created_at:       string;
  brand_guidelines: { name: string } | null;
}

interface Props {
  checks:    CheckRow[];
  projectId: string;
}

// ── Date filter options ───────────────────────────────────────────────────────

const DATE_FILTERS = [
  { label: "All time",   days: 0 },
  { label: "30 days",    days: 30 },
  { label: "7 days",     days: 7 },
] as const;

// ── Score filter options ──────────────────────────────────────────────────────

const SCORE_FILTERS = [
  { label: "All",   min: 0 },
  { label: "90+",   min: 90 },
  { label: "70+",   min: 70 },
  { label: "50+",   min: 50 },
  { label: "<50",   min: -1 }, // special: under 50
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day:   "numeric",
    month: "short",
    year:  "numeric",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day:    "numeric",
    month:  "short",
    year:   "numeric",
    hour:   "2-digit",
    minute: "2-digit",
  });
}

function violationCount(violations: unknown): number {
  if (Array.isArray(violations)) return violations.length;
  try {
    const parsed = JSON.parse(violations as string);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ProjectChecksSection({ checks, projectId }: Props) {
  const [dateDays, setDateDays]   = useState<number>(0);
  const [scoreMin, setScoreMin]   = useState<number>(0);

  // ── Filtered rows ──────────────────────────────────────────────────────────
  const filteredChecks = useMemo(() => {
    const cutoff = dateDays > 0
      ? new Date(Date.now() - dateDays * 24 * 60 * 60 * 1000)
      : null;

    return checks.filter((c) => {
      if (cutoff && new Date(c.created_at) < cutoff) return false;
      if (scoreMin > 0 && (c.score == null || c.score < scoreMin)) return false;
      if (scoreMin === -1 && (c.score == null || c.score >= 50)) return false;
      return true;
    });
  }, [checks, dateDays, scoreMin]);

  // ── Trend chart data (completed checks only, chronological) ───────────────
  const chartData = useMemo(() => {
    return checks
      .filter((c) => c.status === "completed" && c.score != null)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((c) => ({
        date:  formatDate(c.created_at),
        score: c.score as number,
      }));
  }, [checks]);

  const showChart = chartData.length >= 2;

  return (
    <div className="space-y-6">

      {/* ── Trend chart ─────────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <TrendingUp className="size-4 text-slate-400" />
            Score Trend
          </h2>
          <Button asChild size="sm" className="bg-[#1338E8] hover:bg-[#1027D4] text-white h-8 text-xs gap-1.5">
            <Link href={`/dashboard/check?projectId=${projectId}`}>
              <ScanSearch className="size-3.5" />
              Check New Design
            </Link>
          </Button>
        </div>

        {!showChart ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center">
            <TrendingUp className="mb-2 size-8 text-slate-200" />
            <p className="text-sm font-medium text-slate-500">Not enough data</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Run at least 2 compliance checks to see the trend.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 4, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    tickLine={false}
                    axisLine={false}
                    tickCount={5}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize:     12,
                      borderRadius: 8,
                      border:       "1px solid #e2e8f0",
                      boxShadow:    "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                    formatter={(val) => [`${val ?? 0}/100`, "Score"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#1338E8"
                    strokeWidth={2}
                    dot={{ fill: "#1338E8", r: 4, strokeWidth: 0 }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* ── Compliance checks table ──────────────────────────────────────── */}
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Compliance checks
          </h2>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Date filter */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
              {DATE_FILTERS.map((f) => (
                <button
                  key={f.days}
                  onClick={() => setDateDays(f.days)}
                  className={cn(
                    "px-2.5 py-1 text-xs font-medium transition-colors",
                    dateDays === f.days
                      ? "bg-[#1338E8] text-white"
                      : "text-slate-500 hover:bg-slate-50"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Score filter */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
              {SCORE_FILTERS.map((f) => (
                <button
                  key={f.min}
                  onClick={() => setScoreMin(f.min)}
                  className={cn(
                    "px-2.5 py-1 text-xs font-medium transition-colors",
                    scoreMin === f.min
                      ? "bg-[#1338E8] text-white"
                      : "text-slate-500 hover:bg-slate-50"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredChecks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center">
            <BookOpen className="mb-3 size-9 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">
              {checks.length === 0 ? "No checks yet" : "No checks match these filters"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {checks.length === 0
                ? "Compliance checks run against this project will appear here."
                : "Try adjusting the date or score filter."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Design</TableHead>
                  <TableHead>Guideline</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead className="text-center">Violations</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredChecks.map((check) => (
                  <TableRow key={check.id}>
                    <TableCell className="pl-6 font-medium text-slate-800 max-w-[200px] truncate">
                      {check.file_name ?? (
                        <span className="text-slate-400 italic">Unnamed file</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500 max-w-[160px] truncate">
                      {check.brand_guidelines?.name ?? (
                        <span className="text-slate-300 italic">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <CheckStatusBadge status={check.status} />
                    </TableCell>
                    <TableCell>
                      <ScoreBadge score={check.score} />
                    </TableCell>
                    <TableCell className="text-center">
                      {check.status === "completed" ? (
                        <span
                          className={cn(
                            "inline-flex items-center justify-center min-w-[1.75rem] rounded-full px-1.5 py-0.5 text-xs font-semibold",
                            violationCount(check.violations) === 0
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                          )}
                        >
                          {violationCount(check.violations)}
                        </span>
                      ) : (
                        <span className="text-slate-300 text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-slate-400">
                      {formatDateTime(check.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Show count when filtered */}
        {checks.length > 0 && filteredChecks.length < checks.length && (
          <p className="mt-2 text-xs text-slate-400 text-right">
            Showing {filteredChecks.length} of {checks.length} checks
          </p>
        )}
      </div>
    </div>
  );
}

// ── Stats helper: most common violation category ──────────────────────────────

export function topViolationCategory(checks: CheckRow[]): string | null {
  const counts: Record<string, number> = {};

  for (const check of checks) {
    const violations = Array.isArray(check.violations)
      ? check.violations
      : (() => {
          try { return JSON.parse(check.violations as string) as unknown[]; }
          catch { return []; }
        })();

    for (const v of violations) {
      if (v && typeof v === "object" && "category" in v && typeof (v as Record<string, unknown>).category === "string") {
        const cat = (v as { category: string }).category;
        counts[cat] = (counts[cat] ?? 0) + 1;
      }
    }
  }

  const entries = Object.entries(counts);
  if (entries.length === 0) return null;
  return entries.sort((a, b) => b[1] - a[1])[0][0];
}
