"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ScanSearch,
  Loader2,
  ImageIcon,
  Palette,
  Type,
  LayoutGrid,
  MoreHorizontal,
  AlertTriangle,
  Info,
  ShieldAlert,
  BookOpen,
  Hash,
} from "lucide-react";
import type { AnalyzedGuidelines, BrandRule } from "@/lib/claude";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AnalyzeButtonProps {
  guidelineText: string | null;
}

// ── Category config ───────────────────────────────────────────────────────────

const CATEGORIES = [
  {
    key: "logo" as const,
    label: "Logo",
    Icon: ImageIcon,
    color: "text-[#1338E8]",
    bg: "bg-[#EEF2FF]",
    border: "border-[#C7D2FE]",
    badgeBg: "bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE]",
  },
  {
    key: "colors" as const,
    label: "Colors",
    Icon: Palette,
    color: "text-pink-600",
    bg: "bg-pink-50",
    border: "border-pink-200",
    badgeBg: "bg-pink-100 text-pink-700 border-pink-200",
  },
  {
    key: "typography" as const,
    label: "Typography",
    Icon: Type,
    color: "text-blue-600",
    bg: "bg-blue-50",
    border: "border-blue-200",
    badgeBg: "bg-blue-100 text-blue-700 border-blue-200",
  },
  {
    key: "layout" as const,
    label: "Layout",
    Icon: LayoutGrid,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    badgeBg: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  {
    key: "other" as const,
    label: "Other",
    Icon: MoreHorizontal,
    color: "text-slate-600",
    bg: "bg-slate-50",
    border: "border-slate-200",
    badgeBg: "bg-slate-100 text-slate-600 border-slate-200",
  },
] as const;

// ── Severity helpers ──────────────────────────────────────────────────────────

const SEVERITY_CONFIG = {
  critical: {
    label: "Critical",
    Icon: ShieldAlert,
    className: "text-red-600 bg-red-50 border-red-200",
  },
  important: {
    label: "Important",
    Icon: AlertTriangle,
    className: "text-amber-600 bg-amber-50 border-amber-200",
  },
  guideline: {
    label: "Guideline",
    Icon: Info,
    className: "text-slate-500 bg-slate-50 border-slate-200",
  },
} as const;

function SeverityBadge({ severity }: { severity: BrandRule["severity"] }) {
  const cfg = SEVERITY_CONFIG[severity];
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border ${cfg.className}`}
    >
      <cfg.Icon className="w-2.5 h-2.5" />
      {cfg.label}
    </span>
  );
}

// ── Rule card ─────────────────────────────────────────────────────────────────

function RuleCard({ rule }: { rule: BrandRule }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-slate-800 leading-snug flex-1">{rule.rule}</p>
        <SeverityBadge severity={rule.severity} />
      </div>
      {(rule.value || rule.pageRef) && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {rule.value && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded font-mono">
              <Hash className="w-3 h-3" />
              {rule.value}
            </span>
          )}
          {rule.pageRef && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
              <BookOpen className="w-3 h-3" />
              {rule.pageRef}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnalyzeButton({ guidelineText }: AnalyzeButtonProps) {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AnalyzedGuidelines | null>(null);

  const totalRules = results
    ? CATEGORIES.reduce((sum, cat) => sum + (results[cat.key]?.length ?? 0), 0)
    : 0;

  const handleAnalyze = async () => {
    if (!guidelineText) return;

    setLoading(true);
    setResults(null);

    const toastId = toast.loading("Analyzing guidelines…", {
      description: "This may take 30–60 seconds",
    });

    try {
      const res = await fetch("/api/analyze-guideline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guidelineText }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? `Server error (${res.status})`);
      }

      setResults(data.rules as AnalyzedGuidelines);

      toast.success("Analysis complete!", {
        id: toastId,
        description: `${CATEGORIES.reduce((sum, cat) => sum + ((data.rules as AnalyzedGuidelines)[cat.key]?.length ?? 0), 0)
          } rules extracted across ${CATEGORIES.length} categories`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error("Analysis failed", { id: toastId, description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Trigger button ── */}
      <Button
        onClick={handleAnalyze}
        disabled={!guidelineText || loading}
        className="w-full h-11 gap-2 bg-[#1338E8] hover:bg-[#1027D4] text-white font-semibold rounded-xl shadow-sm disabled:opacity-40"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analyzing… this may take 30–60 seconds
          </>
        ) : (
          <>
            <ScanSearch className="w-4 h-4" />
            Analyze Guidelines
          </>
        )}
      </Button>

      {/* ── Results ── */}
      {results && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3 pt-4 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-900">
                Extracted Rules
              </CardTitle>
              <Badge className="text-xs bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
                {totalRules} rules total
              </Badge>
            </div>

            {/* Category summary pills */}
            <div className="flex flex-wrap gap-2 pt-2">
              {CATEGORIES.map(({ key, label, badgeBg }) => {
                const count = results[key]?.length ?? 0;
                if (count === 0) return null;
                return (
                  <span
                    key={key}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${badgeBg}`}
                  >
                    {label}
                    <span className="font-bold">{count}</span>
                  </span>
                );
              })}
            </div>
          </CardHeader>

          <CardContent className="px-4 pb-4 pt-0">
            <Accordion type="multiple" className="space-y-2">
              {CATEGORIES.map(({ key, label, Icon, color, bg, border }) => {
                const rules = results[key] ?? [];
                if (rules.length === 0) return null;

                return (
                  <AccordionItem
                    key={key}
                    value={key}
                    className={`rounded-xl border ${border} overflow-hidden`}
                  >
                    <AccordionTrigger
                      className={`px-3 py-2.5 hover:no-underline hover:${bg} transition-colors [&[data-state=open]]:${bg}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                          <Icon className={`w-3.5 h-3.5 ${color}`} />
                        </div>
                        <span className="text-sm font-medium text-slate-800">
                          {label}
                        </span>
                        <span className={`text-xs font-semibold ml-1 ${color}`}>
                          {rules.length}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-3 pb-3 pt-1">
                      <div className="space-y-2">
                        {rules.map((rule, i) => (
                          <RuleCard key={i} rule={rule} />
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
