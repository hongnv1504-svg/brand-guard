/**
 * ReportPDF.tsx — server-side only, no "use client"
 * Renders a ComplianceReport as a branded A4 PDF via @react-pdf/renderer.
 */
import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import type { ComplianceReport, ComplianceViolation } from "@/lib/storage";

// ── Colour palette ────────────────────────────────────────────────────────────

const C = {
  violet: "#374151",
  violetLight: "#e5e7eb",
  slate900: "#0f172a",
  slate700: "#334155",
  slate600: "#475569",
  slate500: "#64748b",
  slate400: "#94a3b8",
  slate300: "#cbd5e1",
  slate200: "#e2e8f0",
  slate100: "#f1f5f9",
  slate50: "#f8fafc",
  emerald: "#10b981",
  emeraldLight: "#d1fae5",
  amber: "#f59e0b",
  amberLight: "#fef3c7",
  red: "#ef4444",
  redLight: "#fee2e2",
  blue: "#3b82f6",
  blueLight: "#dbeafe",
  white: "#ffffff",
} as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function scoreColor(score: number) {
  if (score >= 90) return C.emerald;
  if (score >= 70) return C.amber;
  return C.red;
}
function scoreLabel(score: number) {
  if (score >= 90) return "Excellent";
  if (score >= 70) return "Needs Attention";
  return "Critical Issues";
}
function scoreBg(score: number) {
  if (score >= 90) return C.emeraldLight;
  if (score >= 70) return C.amberLight;
  return C.redLight;
}
function scoreText(score: number) {
  if (score >= 90) return C.emerald;
  if (score >= 70) return C.amber;
  return C.red;
}

function severityMeta(sev: ComplianceViolation["severity"]) {
  switch (sev) {
    case "critical": return { dot: C.red, chipBg: C.redLight, chipBorder: "#fca5a5", chipText: C.red, label: "CRITICAL" };
    case "warning": return { dot: C.amber, chipBg: C.amberLight, chipBorder: "#fcd34d", chipText: C.amber, label: "WARNING" };
    case "info": return { dot: C.blue, chipBg: C.blueLight, chipBorder: "#93c5fd", chipText: C.blue, label: "INFO" };
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  // Page
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: C.slate700,
    paddingTop: 0,
    paddingHorizontal: 40,
    paddingBottom: 52,
    backgroundColor: C.white,
  },

  // ── Header ──
  header: {
    backgroundColor: C.violet,
    marginHorizontal: -40,
    paddingHorizontal: 40,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerIcon: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.25)",
    marginRight: 8,
  },
  headerTextCol: {
    flexDirection: "column",
  },
  headerTitle: {
    color: C.white,
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.3,
  },
  headerSub: {
    color: "rgba(255,255,255,0.70)",
    fontSize: 7.5,
    marginTop: 1,
  },
  logoPlaceholder: {
    width: 88,
    height: 34,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    borderStyle: "dashed",
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  logoPlaceholderText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 7.5,
    fontFamily: "Helvetica-Oblique",
  },

  // ── Meta ──
  reportTitle: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    color: C.slate900,
    marginBottom: 3,
  },
  reportDate: {
    fontSize: 9,
    color: C.slate500,
    marginBottom: 10,
  },
  metaChipsRow: {
    flexDirection: "row",
    marginBottom: 18,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.slate100,
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginRight: 8,
  },
  metaChipDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 4,
  },
  metaChipText: {
    fontSize: 7.5,
    color: C.slate600,
  },

  // ── Score section ──
  scoreRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  scoreLeft: {
    alignItems: "center",
    marginRight: 20,
  },
  scoreCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 6,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  scoreNumber: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: C.slate900,
    lineHeight: 1,
  },
  scoreDivider: {
    fontSize: 7,
    color: C.slate400,
    marginTop: 1,
  },
  scoreLabelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  scoreLabelText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
  },
  statsGrid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  statPill: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: "center",
    width: "47%",
    marginBottom: 6,
    marginRight: "3%",
  },
  statCount: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1,
  },
  statLabel: {
    fontSize: 7,
    marginTop: 2,
  },

  // ── Thumbnail ──
  thumbnailWrap: {
    marginBottom: 18,
  },
  thumbnail: {
    width: 130,
    height: 86,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: C.slate200,
    objectFit: "cover",
  },

  // ── Section header ──
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 7,
    borderBottomWidth: 1.5,
    borderBottomColor: C.slate200,
    marginBottom: 10,
  },
  sectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  sectionTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: C.slate900,
    letterSpacing: 0.8,
    flex: 1,
  },
  sectionBadge: {
    fontSize: 7.5,
    color: C.slate500,
    borderWidth: 1,
    borderColor: C.slate300,
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },

  // ── Section wrappers ──
  section: {
    marginBottom: 20,
  },

  // ── Recommendations ──
  recItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  recBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.violetLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
    flexShrink: 0,
    marginTop: 0.5,
  },
  recBadgeText: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: C.violet,
  },
  recText: {
    fontSize: 8.5,
    color: C.slate700,
    flex: 1,
    lineHeight: 1.5,
  },

  // ── Violations ──
  violationCard: {
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 6,
    marginBottom: 7,
    overflow: "hidden",
  },
  violationHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
    flexShrink: 0,
  },
  severityChip: {
    fontSize: 6.5,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    borderWidth: 0.75,
    marginRight: 4,
  },
  categoryChip: {
    fontSize: 6.5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    borderWidth: 0.75,
    borderColor: C.slate200,
    color: C.slate500,
    marginRight: 6,
  },
  violationRule: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: C.slate900,
    flex: 1,
  },
  violationBody: {
    paddingHorizontal: 8,
    paddingBottom: 8,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: C.slate100,
    backgroundColor: C.slate50,
  },
  violationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  violationLabel: {
    fontSize: 6.5,
    fontFamily: "Helvetica-Bold",
    color: C.slate400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    width: 34,
    flexShrink: 0,
    paddingTop: 1,
  },
  violationText: {
    fontSize: 8,
    color: C.slate700,
    flex: 1,
    lineHeight: 1.5,
  },
  refRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  refText: {
    fontSize: 7,
    color: C.slate400,
    marginRight: 4,
  },
  refPageBadge: {
    fontSize: 7,
    color: C.slate500,
    backgroundColor: C.slate100,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },

  // ── Passed rules ──
  passedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: C.slate100,
  },
  passedCheck: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: C.emeraldLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
    flexShrink: 0,
    marginTop: 1,
  },
  passedCheckText: {
    fontSize: 7.5,
    color: C.emerald,
    fontFamily: "Helvetica-Bold",
  },
  passedContent: {
    flex: 1,
  },
  passedRuleName: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: C.slate700,
  },
  passedDesc: {
    fontSize: 7.5,
    color: C.slate500,
    lineHeight: 1.4,
    marginTop: 1,
  },
  passedCategory: {
    fontSize: 7,
    color: C.slate400,
    borderWidth: 0.75,
    borderColor: C.slate200,
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginLeft: 6,
    flexShrink: 0,
    marginTop: 1,
  },

  // ── Footer ──
  footer: {
    position: "absolute",
    bottom: 20,
    left: 40,
    right: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: C.slate200,
    paddingTop: 7,
  },
  footerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  footerText: {
    fontSize: 7.5,
    color: C.slate400,
  },
  footerBrand: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: C.violet,
  },
  footerPage: {
    fontSize: 7.5,
    color: C.slate400,
  },
});

// ── Sub-components ────────────────────────────────────────────────────────────

function HeaderSection() {
  return (
    <View style={s.header} fixed>
      <View style={s.headerLeft}>
        <View style={s.headerIcon} />
        <View style={s.headerTextCol}>
          <Text style={s.headerTitle}>BrandGuard</Text>
          <Text style={s.headerSub}>AI-Powered Brand Compliance</Text>
        </View>
      </View>
      <View style={s.logoPlaceholder}>
        <Text style={s.logoPlaceholderText}>Your Logo</Text>
      </View>
    </View>
  );
}

function MetaSection({ report }: { report: ComplianceReport }) {
  return (
    <View>
      <Text style={s.reportTitle}>Compliance Report</Text>
      <Text style={s.reportDate}>{formatDate(report.createdAt)}</Text>
      <View style={s.metaChipsRow}>
        {report.guidelineName && (
          <View style={s.metaChip}>
            <View style={[s.metaChipDot, { backgroundColor: C.violet }]} />
            <Text style={s.metaChipText} >{report.guidelineName}</Text>
          </View>
        )}
        {report.designFileName && (
          <View style={s.metaChip}>
            <View style={[s.metaChipDot, { backgroundColor: C.blue }]} />
            <Text style={s.metaChipText} >{report.designFileName}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function ScoreSection({ report }: { report: ComplianceReport }) {
  const color = scoreColor(report.score);
  const label = scoreLabel(report.score);
  const bg = scoreBg(report.score);
  const txtCol = scoreText(report.score);

  const critical = report.violations.filter(v => v.severity === "critical").length;
  const warnings = report.violations.filter(v => v.severity === "warning").length;
  const infos = report.violations.filter(v => v.severity === "info").length;
  const passed = report.passed.length;

  const pills = [
    { count: critical, label: "Critical", bg: C.redLight, text: C.red },
    { count: warnings, label: "Warnings", bg: C.amberLight, text: C.amber },
    { count: infos, label: "Info", bg: C.blueLight, text: C.blue },
    { count: passed, label: "Passed", bg: C.emeraldLight, text: C.emerald },
  ];

  return (
    <View style={s.scoreRow}>
      {/* Left: score circle */}
      <View style={s.scoreLeft}>
        <View style={[s.scoreCircle, { borderColor: color }]}>
          <Text style={s.scoreNumber}>{report.score}</Text>
          <Text style={s.scoreDivider}>/ 100</Text>
        </View>
        <View style={[s.scoreLabelBadge, { backgroundColor: bg }]}>
          <Text style={[s.scoreLabelText, { color: txtCol }]}>{label}</Text>
        </View>
      </View>

      {/* Right: stat pills */}
      <View style={s.statsGrid}>
        {pills.map(pill => (
          <View key={pill.label} style={[s.statPill, { backgroundColor: pill.bg }]}>
            <Text style={[s.statCount, { color: pill.text }]}>{pill.count}</Text>
            <Text style={[s.statLabel, { color: pill.text }]}>{pill.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ThumbnailSection({ report }: { report: ComplianceReport }) {
  if (!report.designThumbnail) return null;
  return (
    <View style={s.thumbnailWrap}>
      <Image
        src={report.designThumbnail}
        style={s.thumbnail}
      />
    </View>
  );
}

function SectionHeader({
  color, title, count,
}: { color: string; title: string; count?: string }) {
  return (
    <View style={s.sectionHeader}>
      <View style={[s.sectionDot, { backgroundColor: color }]} />
      <Text style={s.sectionTitle}>{title}</Text>
      {count && <Text style={s.sectionBadge}>{count}</Text>}
    </View>
  );
}

function RecommendationsSection({ report }: { report: ComplianceReport }) {
  if (!report.recommendations.length) return null;
  return (
    <View style={s.section}>
      <SectionHeader
        color={C.violet}
        title="TOP RECOMMENDATIONS"
        count={`${report.recommendations.length}`}
      />
      {report.recommendations.map((rec, i) => (
        <View key={i} style={s.recItem}>
          <View style={s.recBadge}>
            <Text style={s.recBadgeText}>{i + 1}</Text>
          </View>
          <Text style={s.recText}>{rec}</Text>
        </View>
      ))}
    </View>
  );
}

function ViolationCard({ v }: { v: ComplianceViolation }) {
  const meta = severityMeta(v.severity);
  return (
    <View style={s.violationCard} wrap={false}>
      {/* Header row */}
      <View style={s.violationHeader}>
        <View style={[s.severityDot, { backgroundColor: meta.dot }]} />
        <Text style={[s.severityChip, {
          backgroundColor: meta.chipBg,
          borderColor: meta.chipBorder,
          color: meta.chipText,
        }]}>
          {meta.label}
        </Text>
        <Text style={s.categoryChip}>{v.category}</Text>
        <Text style={s.violationRule} >{v.rule}</Text>
      </View>

      {/* Body */}
      <View style={s.violationBody}>
        <View style={s.violationRow}>
          <Text style={s.violationLabel}>Issue</Text>
          <Text style={s.violationText}>{v.issue}</Text>
        </View>
        <View style={s.violationRow}>
          <Text style={s.violationLabel}>Fix</Text>
          <Text style={s.violationText}>{v.fix}</Text>
        </View>
        {(v.reference || v.pageRef) && (
          <View style={s.refRow}>
            <Text style={s.violationLabel}>Ref</Text>
            {v.reference && <Text style={s.refText}>{v.reference}</Text>}
            {v.pageRef && <Text style={s.refPageBadge}>p.{v.pageRef}</Text>}
          </View>
        )}
      </View>
    </View>
  );
}

function ViolationsSection({ report }: { report: ComplianceReport }) {
  if (!report.violations.length) return null;
  const sorted = [
    ...report.violations.filter(v => v.severity === "critical"),
    ...report.violations.filter(v => v.severity === "warning"),
    ...report.violations.filter(v => v.severity === "info"),
  ];
  return (
    <View style={s.section}>
      <SectionHeader
        color={C.red}
        title="VIOLATIONS"
        count={`${report.violations.length} issue${report.violations.length !== 1 ? "s" : ""}`}
      />
      {sorted.map(v => <ViolationCard key={v.id} v={v} />)}
    </View>
  );
}

function PassedRulesSection({ report }: { report: ComplianceReport }) {
  if (!report.passed.length) return null;
  return (
    <View style={s.section}>
      <SectionHeader
        color={C.emerald}
        title="PASSED RULES"
        count={`${report.passed.length} ✓`}
      />
      {report.passed.map((rule, i) => (
        <View key={i} style={s.passedRow}>
          <View style={s.passedCheck}>
            <Text style={s.passedCheckText}>✓</Text>
          </View>
          <View style={s.passedContent}>
            <Text style={s.passedRuleName}>{rule.rule}</Text>
            <Text style={s.passedDesc}>{rule.description}</Text>
          </View>
          <Text style={s.passedCategory}>{rule.category}</Text>
        </View>
      ))}
    </View>
  );
}

function FooterSection() {
  return (
    <View style={s.footer} fixed>
      <View style={s.footerLeft}>
        <Text style={s.footerText}>Generated by </Text>
        <Text style={s.footerBrand}>BrandGuard</Text>
        <Text style={s.footerText}> · brandguard.ai</Text>
      </View>
      <Text
        style={s.footerPage}
        render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
      />
    </View>
  );
}

// ── Document ──────────────────────────────────────────────────────────────────

export function ReportDocument({ report }: { report: ComplianceReport }) {
  return (
    <Document
      title={`Compliance Report — ${report.guidelineName ?? report.id}`}
      author="BrandGuard"
      creator="BrandGuard"
      subject="Brand Compliance Report"
    >
      <Page size="A4" style={s.page}>
        <HeaderSection />
        <MetaSection report={report} />
        <ScoreSection report={report} />
        <ThumbnailSection report={report} />
        <RecommendationsSection report={report} />
        <ViolationsSection report={report} />
        <PassedRulesSection report={report} />
        <FooterSection />
      </Page>
    </Document>
  );
}
