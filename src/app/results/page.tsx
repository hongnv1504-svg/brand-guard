"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowLeft,
  AlertOctagon,
  AlertTriangle,
  Info,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Share2,
  ChevronRight,
  BookOpen,
  Lightbulb,
  ShieldCheck,
  ImageIcon,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getLatestReport } from "@/lib/storage";
import type { ComplianceReport, ComplianceViolation, PassedRule } from "@/lib/storage";

// ── Demo data (shown when no real report in localStorage) ────────────────────

const DEMO_REPORT: ComplianceReport = {
  id: "demo",
  score: 74,
  guidelineName: "ACME Brand Guidelines v2.pdf",
  designFileName: "homepage-hero-v3.png",
  createdAt: new Date().toISOString(),
  recommendations: [
    "Replace all instances of the off-brand blue (#2563EB) with the approved primary blue (#1A56DB).",
    "Increase logo clear space from current 8 px to the required minimum of 24 px on all sides.",
    "Switch body copy font from Roboto to the approved typeface Inter Regular 400.",
  ],
  violations: [
    {
      id: "v1", severity: "critical", category: "Color",
      rule: "Primary brand color must be #1A56DB",
      issue: "Button uses #2563EB — a non-brand blue that fails the colour palette rule.",
      fix: "Replace with HEX #1A56DB (Pantone 286 C) across all interactive elements.",
      reference: "Brand Colors", pageRef: "12",
    },
    {
      id: "v2", severity: "critical", category: "Logo",
      rule: "Minimum clear space = X-height × 2 on all sides",
      issue: "Logo is placed 8 px from the navigation edge — below the 24 px minimum.",
      fix: "Add at least 24 px of clear space on all four sides of the logo.",
      reference: "Logo Usage", pageRef: "5",
    },
    {
      id: "v3", severity: "warning", category: "Typography",
      rule: "Body copy must use Inter Regular 400",
      issue: "Paragraph text is rendered in Roboto 400, which is not an approved typeface.",
      fix: "Switch font-family to 'Inter', sans-serif for all body copy.",
      reference: "Typography System", pageRef: "18",
    },
    {
      id: "v4", severity: "warning", category: "Layout",
      rule: "Section margins must follow the 8 px grid (multiples of 8)",
      issue: "Hero section has 28 px bottom padding — not a multiple of 8.",
      fix: "Adjust to 24 px or 32 px to stay on the 8 px grid.",
      reference: "Spacing & Grid", pageRef: "22",
    },
    {
      id: "v5", severity: "info", category: "Color",
      rule: "Gradient overlays must use brand-approved presets only",
      issue: "A custom gradient (135 deg, #6366f1 → #8b5cf6) is used in the hero image.",
      fix: "Use the approved 'Violet Fade' gradient from the brand asset library.",
      reference: "Color Combinations", pageRef: "15",
    },
  ],
  passed: [
    { category: "Logo", rule: "Correct logo variant used", description: "The horizontal lockup with tagline is correctly used on light backgrounds." },
    { category: "Typography", rule: "Heading hierarchy respected", description: "H1–H3 tags use the correct Inter Bold 700 / Semi-bold 600 weights." },
    { category: "Typography", rule: "Font sizes within spec", description: "All type sizes match the modular scale defined on page 19." },
    { category: "Color", rule: "Background colors compliant", description: "Page background uses the approved Off-White #F9FAFB." },
    { category: "Color", rule: "Text contrast ratio passes WCAG", description: "All text–background combinations meet the 4.5:1 AA contrast requirement." },
    { category: "Layout", rule: "Max-width container followed", description: "Content is constrained to the 1280 px max-width defined in the grid spec." },
    { category: "Logo", rule: "No logo distortion", description: "Logo aspect ratio is preserved and matches the source SVG proportions." },
  ],
};

// ── Recharts: dynamic (SSR-safe) ─────────────────────────────────────────────

const ScoreDonut = dynamic(() => import("@/components/ScoreDonut"), { ssr: false });

// ── Animation variants ───────────────────────────────────────────────────────

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.07,
      duration: 0.35,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
    },
  }),
};

// ── Score helpers ────────────────────────────────────────────────────────────

function scoreConfig(score: number) {
  if (score >= 90) return { label: "Excellent", color: "#10b981", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" };
  if (score >= 70) return { label: "Needs Attention", color: "#f59e0b", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" };
  return { label: "Critical Issues", color: "#ef4444", bg: "bg-red-50", text: "text-red-700", border: "border-red-200" };
}

// ── Severity helpers ─────────────────────────────────────────────────────────

const SEVERITY = {
  critical: { Icon: AlertOctagon, label: "Critical", chip: "bg-red-100 text-red-700 border-red-200", dot: "bg-red-500" },
  warning: { Icon: AlertTriangle, label: "Warning", chip: "bg-amber-100 text-amber-700 border-amber-200", dot: "bg-amber-400" },
  info: { Icon: Info, label: "Info", chip: "bg-blue-100 text-blue-700 border-blue-200", dot: "bg-blue-400" },
} as const;

// ── Sub-components ────────────────────────────────────────────────────────────


function ViolationCard({ v }: { v: ComplianceViolation }) {
  const sev = SEVERITY[v.severity];
  return (
    <AccordionItem
      value={v.id}
      className="rounded-xl border border-slate-200 overflow-hidden shadow-sm"
    >
      <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50 transition-colors group">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className={cn("w-2 h-2 rounded-full flex-shrink-0", sev.dot)} />
          <sev.Icon className={cn(
            "w-4 h-4 flex-shrink-0",
            v.severity === "critical" ? "text-red-500" : v.severity === "warning" ? "text-amber-500" : "text-blue-500"
          )} />
          <span className={cn("text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border flex-shrink-0", sev.chip)}>
            {sev.label}
          </span>
          <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-200 flex-shrink-0">
            {v.category}
          </Badge>
          <span className="text-sm font-medium text-slate-700 truncate text-left">{v.rule}</span>
        </div>
      </AccordionTrigger>

      <AccordionContent className="px-4 pb-4 pt-0">
        <div className="space-y-3 pt-2 border-t border-slate-100">
          {/* Issue */}
          <div className="flex gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-0.5">Issue</p>
              <p className="text-sm text-slate-700">{v.issue}</p>
            </div>
          </div>
          {/* Fix */}
          <div className="flex gap-2.5">
            <Lightbulb className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-0.5">Recommended Fix</p>
              <p className="text-sm text-slate-700">{v.fix}</p>
            </div>
          </div>
          {/* Reference */}
          {(v.reference || v.pageRef) && (
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <BookOpen className="w-3.5 h-3.5" />
                {v.reference && <span>{v.reference}</span>}
                {v.pageRef && <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">p.{v.pageRef}</span>}
              </div>
              {v.pageRef && (
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-[#1338E8] hover:text-[#1027D4] hover:bg-[#EEF2FF]">
                  View Guideline
                  <ChevronRight className="w-3 h-3" />
                </Button>
              )}
            </div>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function PassedRuleRow({ rule }: { rule: PassedRule }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-slate-700">{rule.rule}</span>
          <Badge variant="outline" className="text-[10px] text-slate-400 border-slate-200">{rule.category}</Badge>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function ResultsPage() {
  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const confettiFiredRef = useRef(false);

  useEffect(() => {
    const stored = getLatestReport();
    if (stored) {
      setReport(stored);
    } else {
      setReport(DEMO_REPORT);
      setIsDemo(true);
    }
  }, []);

  // ── Confetti for excellent scores ──────────────────────────────────────────
  useEffect(() => {
    if (!report || report.score < 90 || confettiFiredRef.current) return;
    const t = setTimeout(async () => {
      if (confettiFiredRef.current) return;
      confettiFiredRef.current = true;
      const confetti = (await import("canvas-confetti")).default;
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.55 },
        colors: ["#7c3aed", "#a78bfa", "#10b981", "#6ee7b7", "#ffffff"],
      });
      setTimeout(() => {
        confetti({
          particleCount: 60,
          spread: 60,
          origin: { y: 0.5 },
          colors: ["#7c3aed", "#ddd6fe", "#10b981"],
        });
      }, 400);
    }, 1200);
    return () => clearTimeout(t);
  }, [report]);

  if (!report) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#1338E8] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Loading results…</p>
        </div>
      </div>
    );
  }

  const cfg = scoreConfig(report.score);
  const critical = report.violations.filter((v) => v.severity === "critical");
  const warnings = report.violations.filter((v) => v.severity === "warning");
  const infos = report.violations.filter((v) => v.severity === "info");

  const handleExportPDF = async () => {
    if (!report || isExporting) return;
    setIsExporting(true);
    try {
      const res = await fetch("/api/export-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(report),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `compliance-report-${report.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Top bar ── */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1.5 text-slate-600 hover:text-slate-900 -ml-2">
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#1338E8] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold text-slate-900">BrandGuard</span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        {/* ── Demo watermark ── */}
        {isDemo && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-2.5">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <p className="text-sm text-amber-700">
              <span className="font-semibold">Demo results — </span>
              run a real compliance check to see your own report.
            </p>
          </div>
        )}

        {/* ══ HEADER ══════════════════════════════════════════════════════════ */}
        <motion.div custom={0} variants={CARD_VARIANTS} initial="hidden" animate="visible">
          <Card className="border-slate-200 shadow-sm overflow-hidden">
            <div className={cn("h-1.5 w-full", report.score >= 90 ? "bg-emerald-500" : report.score >= 70 ? "bg-amber-400" : "bg-red-500")} />
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">

                {/* Score donut */}
                <div className="flex flex-col items-center gap-3 flex-shrink-0">
                  <ScoreDonut score={report.score} />
                  <span className={cn("text-sm font-semibold px-3 py-1 rounded-full border", cfg.bg, cfg.text, cfg.border)}>
                    {cfg.label}
                  </span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-4 text-center sm:text-left">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 leading-tight">Compliance Report</h1>
                    <p className="text-slate-500 mt-1 text-sm">
                      {new Date(report.createdAt).toLocaleDateString("en-US", {
                        weekday: "long", year: "numeric", month: "long", day: "numeric",
                      })}
                    </p>
                  </div>

                  {/* Files */}
                  <div className="flex flex-wrap justify-center sm:justify-start gap-3">
                    {report.guidelineName && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                        <BookOpen className="w-3.5 h-3.5 text-[#1338E8]" />
                        <span className="truncate max-w-[160px]">{report.guidelineName}</span>
                      </div>
                    )}
                    {report.designFileName && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                        <ImageIcon className="w-3.5 h-3.5 text-blue-500" />
                        <span className="truncate max-w-[160px]">{report.designFileName}</span>
                      </div>
                    )}
                  </div>

                  {/* Violation summary pills */}
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                    {critical.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200">
                        <AlertOctagon className="w-3 h-3" /> {critical.length} Critical
                      </span>
                    )}
                    {warnings.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
                        <AlertTriangle className="w-3 h-3" /> {warnings.length} Warning
                      </span>
                    )}
                    {infos.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                        <Info className="w-3 h-3" /> {infos.length} Info
                      </span>
                    )}
                    {report.passed.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> {report.passed.length} Passed
                      </span>
                    )}
                  </div>

                  {/* Design thumbnail */}
                  {report.designThumbnail && (
                    <div className="w-24 h-16 rounded-lg border border-slate-200 overflow-hidden bg-slate-100 mx-auto sm:mx-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={report.designThumbnail} alt="Design" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ══ RECOMMENDATIONS ═════════════════════════════════════════════════ */}
        {report.recommendations.length > 0 && (
          <motion.div custom={1} variants={CARD_VARIANTS} initial="hidden" animate="visible">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3 pt-4 px-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#EEF2FF] flex items-center justify-center">
                    <Lightbulb className="w-3.5 h-3.5 text-[#1338E8]" />
                  </div>
                  <CardTitle className="text-sm font-semibold text-slate-900">Top Recommendations</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0 space-y-2">
                {report.recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[#EEF2FF] text-[#1338E8] text-xs font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    {rec}
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ══ VIOLATIONS ══════════════════════════════════════════════════════ */}
        {report.violations.length > 0 && (
          <motion.div custom={2} variants={CARD_VARIANTS} initial="hidden" animate="visible">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center">
                      <AlertOctagon className="w-3.5 h-3.5 text-red-600" />
                    </div>
                    <CardTitle className="text-sm font-semibold text-slate-900">Violations</CardTitle>
                  </div>
                  <Badge className="text-xs bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
                    {report.violations.length} issues
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <Accordion type="multiple" className="space-y-2">
                  {/* Critical first */}
                  {[...critical, ...warnings, ...infos].map((v) => (
                    <ViolationCard key={v.id} v={v} />
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ══ PASSED RULES ════════════════════════════════════════════════════ */}
        {report.passed.length > 0 && (
          <motion.div custom={3} variants={CARD_VARIANTS} initial="hidden" animate="visible">
            <Card className="border-slate-200 shadow-sm">
              <Accordion type="single" collapsible>
                <AccordionItem value="passed" className="border-0">
                  <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50 rounded-xl">
                    <div className="flex items-center justify-between w-full pr-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
                          <ClipboardList className="w-3.5 h-3.5 text-emerald-600" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900">Passed Rules</span>
                      </div>
                      <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100 mr-2">
                        {report.passed.length} rules ✓
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4 pt-0">
                    <div className="divide-y divide-slate-100">
                      {report.passed.map((rule, i) => (
                        <PassedRuleRow key={i} rule={rule} />
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </Card>
          </motion.div>
        )}

        {/* ══ ACTIONS ═════════════════════════════════════════════════════════ */}
        <motion.div custom={4} variants={CARD_VARIANTS} initial="hidden" animate="visible">
          <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
            <Button
              variant="outline"
              className="flex-1 gap-2 border-slate-200 text-slate-700 hover:bg-slate-50 min-h-[44px]"
              onClick={handleExportPDF}
              disabled={isExporting}
            >
              {isExporting
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Download className="w-4 h-4" />}
              {isExporting ? "Generating…" : "Export PDF Report"}
            </Button>

            {report.projectId && !isDemo && (
              <Link href={`/dashboard/projects/${report.projectId}`} className="flex-1">
                <Button
                  variant="outline"
                  className="w-full gap-2 border-[#C7D2FE] text-[#1338E8] hover:bg-[#EEF2FF] min-h-[44px]"
                >
                  <ClipboardList className="w-4 h-4" />
                  View in Project
                </Button>
              </Link>
            )}

            <Link href={report.projectId && !isDemo ? `/dashboard/check?projectId=${report.projectId}` : "/"} className="flex-1">
              <Button
                variant="outline"
                className="w-full gap-2 border-slate-200 text-slate-700 hover:bg-slate-50 min-h-[44px]"
              >
                <RefreshCw className="w-4 h-4" />
                Check Another Design
              </Button>
            </Link>

            <Button
              className="flex-1 gap-2 bg-[#1338E8] hover:bg-[#1027D4] text-white min-h-[44px]"
              onClick={handleShare}
            >
              <Share2 className="w-4 h-4" />
              {copied ? "Link Copied!" : "Share Results"}
            </Button>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
