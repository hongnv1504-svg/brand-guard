"use client";

import { useCallback, useEffect, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FileText,
  ImageIcon,
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Lock,
  ScanSearch,
  ArrowRight,
  BookOpen,
  RotateCcw,
  Sparkles,
  WifiOff,
  Clock,
  FileX,
  Zap,
  FolderOpen,
  PlusCircle,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { saveGuideline, saveReport } from "@/lib/storage";
import type { AnalyzedGuidelines } from "@/lib/claude";
import {
  type StepError,
  type AppErrorCode,
  parseApiError,
  asStepError,
  fetchWithTimeout,
  formatDropzoneError,
  Errors,
  AppError,
} from "@/lib/errors";

// ── Types ─────────────────────────────────────────────────────────────────────

type StepStatus = "idle" | "uploading" | "analyzing" | "done" | "error";

interface ProjectOption {
  id:   string;
  name: string;
}

interface ComplianceCheckerProps {
  /** When provided the project selector is shown and project selection is required */
  projects?:         ProjectOption[];
  /** Pre-select a project (e.g. when linking from a project detail page) */
  initialProjectId?: string;
}

// ── Animation variants ────────────────────────────────────────────────────────

const STEP_CARD_VARIANTS = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.08,
      duration: 0.35,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
    },
  }),
};

const FADE_SLIDE = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.22, ease: "easeOut" as const } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15, ease: "easeIn" as const } },
};

const ERROR_SLIDE = {
  hidden: { opacity: 0, y: -8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: "easeOut" as const } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15, ease: "easeIn" as const } },
};

const DOT_SPRING = { type: "spring", stiffness: 600, damping: 30 };

// ── Skeleton phase text lists ─────────────────────────────────────────────────

const S1_PHASES = [
  "Extracting brand colors…",
  "Reading typography rules…",
  "Parsing logo guidelines…",
  "Scanning layout specs…",
  "Identifying spacing rules…",
  "Cataloguing brand voice…",
];

const S3_PHASES = [
  "Examining color palette…",
  "Checking typography…",
  "Verifying logo placement…",
  "Inspecting layout rules…",
  "Measuring clear space…",
  "Comparing brand voice…",
];

// ── Utilities ─────────────────────────────────────────────────────────────────

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = () => reject(Errors.imageInvalid());
    reader.readAsDataURL(file);
  });
}

async function buildThumbnail(objectUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const MAX = 400;
      const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = () => reject(Errors.imageProcessingFailed());
    img.src = objectUrl;
  });
}

/**
 * Animate a React state setter from `from` to `to` over `durationMs`
 * using ease-out-cubic via requestAnimationFrame.
 */
function animateProgress(
  setter: (v: number) => void,
  from: number,
  to: number,
  durationMs: number,
): () => void {
  const startTime = performance.now();
  let rafId: number;

  function tick(now: number) {
    const t = Math.min((now - startTime) / durationMs, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    setter(Math.round(from + (to - from) * eased));
    if (t < 1) rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

// ── Error icon selector ───────────────────────────────────────────────────────

function ErrorIcon({ code, className }: { code: AppErrorCode; className?: string }) {
  const cls = cn("flex-shrink-0", className);
  if (code === "NETWORK_TIMEOUT") return <Clock className={cls} />;
  if (code === "NETWORK_OFFLINE") return <WifiOff className={cls} />;
  if (code === "CLAUDE_RATE_LIMIT" || code === "CLAUDE_OVERLOADED")
    return <Zap className={cls} />;
  if (code.startsWith("PDF_")) return <FileX className={cls} />;
  if (code.startsWith("FILE_")) return <FileX className={cls} />;
  if (code === "CLAUDE_TOKEN_LIMIT") return <AlertTriangle className={cls} />;
  return <AlertCircle className={cls} />;
}

// ── MotionButton — shadcn Button with scale micro-interaction ─────────────────

function MotionButton({
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={DOT_SPRING}
      className="flex-1"
    >
      <Button className={cn("w-full", className)} {...props}>
        {children}
      </Button>
    </motion.div>
  );
}

// ── Shared error banner ───────────────────────────────────────────────────────

function ErrorBanner({
  error,
  onRetry,
  onReset,
  retryLabel = "Try Again",
  resetLabel = "Start Over",
  showReset = true,
}: {
  error: StepError;
  onRetry?: () => void;
  onReset?: () => void;
  retryLabel?: string;
  resetLabel?: string;
  showReset?: boolean;
}) {
  return (
    <motion.div
      variants={ERROR_SLIDE}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="space-y-3"
    >
      <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200">
        <ErrorIcon code={error.code} className="w-5 h-5 text-red-500 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-red-700 leading-tight">
            {error.message}
          </p>
          <p className="text-xs text-red-400 mt-1 leading-relaxed">
            {error.suggestion}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {error.retryable && onRetry && (
          <MotionButton
            onClick={onRetry}
            size="sm"
            className="gap-1.5 bg-red-600 hover:bg-red-700 text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {retryLabel}
          </MotionButton>
        )}
        {showReset && onReset && (
          <MotionButton
            onClick={onReset}
            variant="outline"
            size="sm"
            className="gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetLabel}
          </MotionButton>
        )}
      </div>
    </motion.div>
  );
}

// ── Step Indicator ────────────────────────────────────────────────────────────

interface StepMeta { id: 1 | 2 | 3; label: string; sub: string }

const STEP_META: StepMeta[] = [
  { id: 1, label: "Guidelines", sub: "Upload & analyze" },
  { id: 2, label: "Design", sub: "Upload design" },
  { id: 3, label: "Check", sub: "Run compliance" },
];

function StepIndicator({
  currentStep,
  statuses,
}: {
  currentStep: 1 | 2 | 3;
  statuses: Record<1 | 2 | 3, StepStatus>;
}) {
  return (
    <nav aria-label="Compliance workflow steps">
      <ol className="flex items-start justify-between relative">
        <div
          aria-hidden
          className="absolute top-5 left-[calc(33.3%-8px)] right-[calc(33.3%-8px)] flex items-center pointer-events-none z-0"
        >
          <div className="flex-1 mx-2 flex">
            <div className={cn("flex-1 h-px transition-colors duration-500", statuses[1] === "done" ? "bg-emerald-300" : "bg-slate-200")} />
            <div className={cn("flex-1 h-px transition-colors duration-500", statuses[2] === "done" ? "bg-emerald-300" : "bg-slate-200")} />
          </div>
        </div>

        {STEP_META.map((step) => {
          const status = statuses[step.id];
          const isDone = status === "done";
          const isError = status === "error";
          const isWorking = status === "uploading" || status === "analyzing";
          const isActive = currentStep === step.id && !isDone;
          const isLocked = step.id > 1 && statuses[(step.id - 1) as 1 | 2] !== "done" && !isDone;

          return (
            <li key={step.id} className="relative z-10 flex flex-col items-center gap-1.5 flex-1">
              <motion.div
                key={`dot-${step.id}-${status}`}
                animate={{ scale: isDone ? [1, 1.18, 1] : isWorking ? [1, 1.06, 1] : 1 }}
                transition={DOT_SPRING}
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors duration-300",
                  isDone && "bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-200",
                  isError && "bg-red-500   border-red-500   text-white",
                  isWorking && "bg-[#EEF2FF] border-[#1338E8]/40 text-[#1338E8]",
                  isActive && !isWorking && "bg-[#1338E8] border-[#1338E8] text-white shadow-sm shadow-[#1338E8]/30",
                  isLocked && "bg-slate-50  border-slate-200 text-slate-300",
                  !isDone && !isError && !isActive && !isWorking && !isLocked && "bg-white border-slate-300 text-slate-500"
                )}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> :
                  isError ? <AlertCircle className="w-4 h-4" /> :
                    isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> :
                      isLocked ? <Lock className="w-4 h-4" /> :
                        step.id}
              </motion.div>

              <div className="text-center">
                <p className={cn(
                  "text-xs font-semibold leading-tight",
                  isDone ? "text-emerald-600" :
                    isError ? "text-red-600" :
                      isActive ? "text-[#1338E8]" : "text-slate-400"
                )}>{step.label}</p>
                <p className="text-[10px] text-slate-400 hidden sm:block">{step.sub}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ── StepCard wrapper ──────────────────────────────────────────────────────────

function StepCard({
  stepNum, title, description, status, locked, badge, children,
}: {
  stepNum: number;
  title: string;
  description: string;
  status: StepStatus;
  locked: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const isDone = status === "done";
  const isError = status === "error";

  return (
    <motion.div
      custom={stepNum - 1}
      variants={STEP_CARD_VARIANTS}
      initial="hidden"
      animate="visible"
      layout
    >
      <Card className={cn(
        "border shadow-sm transition-colors duration-300",
        locked ? "border-slate-100 bg-slate-50/60 opacity-60" :
          isDone ? "border-emerald-200 bg-white shadow-emerald-50/50" :
            isError ? "border-red-200 bg-white" :
              "border-slate-200 bg-white"
      )}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 transition-colors",
                isDone ? "bg-emerald-100 text-emerald-700" :
                  isError ? "bg-red-100    text-red-700" :
                    locked ? "bg-slate-100  text-slate-400" :
                      "bg-[#EEF2FF] text-[#1338E8]"
              )}>
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : <span>{stepNum}</span>}
              </div>
              <div>
                <CardTitle className="text-base font-semibold text-slate-900 leading-tight">{title}</CardTitle>
                <CardDescription className="text-xs mt-0.5 leading-snug">{description}</CardDescription>
              </div>
            </div>
            {badge && (
              <Badge variant="outline" className="text-[11px] text-slate-400 border-slate-200 hidden sm:flex flex-shrink-0">
                {badge}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="relative">
          {locked && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-b-xl">
              <Lock className="w-5 h-5 text-slate-300" />
              <p className="text-xs text-slate-400 font-medium">Complete step {stepNum - 1} first</p>
            </div>
          )}
          <div className={cn(locked && "pointer-events-none select-none opacity-0")}>
            {children}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ── Project selector card ─────────────────────────────────────────────────────

function ProjectSelectorCard({
  projects,
  selectedProjectId,
  onSelect,
}: {
  projects:          ProjectOption[];
  selectedProjectId: string;
  onSelect:          (id: string) => void;
}) {
  const selected = projects.find((p) => p.id === selectedProjectId);

  return (
    <motion.div
      custom={0}
      variants={STEP_CARD_VARIANTS}
      initial="hidden"
      animate="visible"
    >
      <Card className="border-slate-200 shadow-none overflow-hidden">
        <CardHeader className="pb-3 pt-4 px-5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF2FF] flex items-center justify-center flex-shrink-0">
              <FolderOpen className="w-3.5 h-3.5 text-[#1338E8]" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm font-semibold text-slate-900">
                Select project{" "}
                <span className="text-red-500" aria-hidden>*</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-400 mt-0.5">
                This check will be saved to the selected project.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-5 pb-5">
          {projects.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4">
              <FolderOpen className="w-4 h-4 text-slate-300 flex-shrink-0" />
              <p className="text-sm text-slate-500">
                No active projects.{" "}
                <a
                  href="/dashboard/projects/new"
                  className="text-[#1338E8] font-medium hover:underline"
                >
                  Create one first
                </a>
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <Select
                value={selectedProjectId}
                onValueChange={(val) => {
                  if (val === "__create__") {
                    window.location.href = "/dashboard/projects/new?returnTo=/dashboard/check";
                    return;
                  }
                  onSelect(val);
                }}
              >
                <SelectTrigger
                  className={cn(
                    "w-full h-10 text-sm",
                    !selectedProjectId && "text-slate-400"
                  )}
                >
                  <SelectValue placeholder="Choose a project…" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-sm">
                      {p.name}
                    </SelectItem>
                  ))}
                  <SelectSeparator />
                  <SelectItem value="__create__" className="text-sm text-[#1338E8] font-medium">
                    <span className="flex items-center gap-1.5">
                      <PlusCircle className="w-3.5 h-3.5" />
                      Create new project
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>

              {selected && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-1.5 text-xs text-emerald-600"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Check will be linked to <span className="font-medium">{selected.name}</span>
                </motion.p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ── Step 1 content ────────────────────────────────────────────────────────────

function Step1Content({
  status, error, progress, guidelineName, guidelinePages, totalRules,
  analyzedRules, canRetryAnalysis, dropzone, onReset, onRetryAnalysis,
  s1Phase, s1FakePage,
}: {
  status: StepStatus;
  error: StepError | null;
  progress: number;
  guidelineName: string;
  guidelinePages: number;
  totalRules: number;
  analyzedRules: AnalyzedGuidelines | null;
  canRetryAnalysis: boolean;
  dropzone: ReturnType<typeof useDropzone>;
  onReset: () => void;
  onRetryAnalysis: () => void;
  s1Phase: number;
  s1FakePage: number;
}) {
  const { getRootProps, getInputProps, isDragActive } = dropzone;
  const isWorking = status === "uploading" || status === "analyzing";

  return (
    <AnimatePresence mode="wait">

      {/* ── Done ── */}
      {status === "done" && analyzedRules ? (
        <motion.div key="s1-done" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit" className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{guidelineName}</p>
              <div className="flex items-center gap-2 mt-0.5 text-xs flex-wrap">
                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> Analyzed
                </span>
                <span className="text-slate-300">·</span>
                <span className="flex items-center gap-1 text-slate-500">
                  <BookOpen className="w-3 h-3" /> {guidelinePages} pages
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-[#1338E8] font-bold">{totalRules} rules found</span>
              </div>
            </div>
            <button
              onClick={onReset}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors flex-shrink-0 touch-target"
              aria-label="Reset guidelines"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Rules breakdown */}
          <div className="grid grid-cols-5 gap-1.5">
            {[
              { key: "logo", label: "Logo", cls: "bg-[#EEF2FF]  text-[#1338E8]" },
              { key: "colors", label: "Colors", cls: "bg-pink-100    text-pink-700" },
              { key: "typography", label: "Type", cls: "bg-blue-100    text-blue-700" },
              { key: "layout", label: "Layout", cls: "bg-emerald-100 text-emerald-700" },
              { key: "other", label: "Other", cls: "bg-slate-100   text-slate-600" },
            ].map(({ key, label, cls }) => {
              const count = analyzedRules[key as keyof AnalyzedGuidelines]?.length ?? 0;
              return (
                <div key={key} className={cn("rounded-lg px-2 py-1.5 text-center", cls)}>
                  <p className="text-sm font-extrabold leading-tight">{count}</p>
                  <p className="text-[10px] font-medium leading-tight mt-0.5">{label}</p>
                </div>
              );
            })}
          </div>
        </motion.div>

      ) : isWorking ? (

        /* ── Working: skeleton loader with phase cycling + page counter ── */
        <motion.div key="s1-working" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit" className="space-y-3">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
            <Loader2 className="w-5 h-5 text-[#1338E8] animate-spin flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#1338E8]">
                {status === "uploading" ? "Uploading & extracting PDF…" : "AI is analyzing brand rules…"}
              </p>

              <AnimatePresence mode="wait">
                <motion.p
                  key={`s1-phase-${s1Phase}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="text-xs text-gray-500 mt-0.5"
                >
                  {status === "uploading"
                    ? "Parsing pages and extracting text"
                    : S1_PHASES[s1Phase]}
                </motion.p>
              </AnimatePresence>

              {status === "analyzing" && guidelinePages > 0 && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[11px] text-gray-400 mt-1 tabular-nums"
                >
                  Analyzing page {s1FakePage + 1} of {guidelinePages}…
                </motion.p>
              )}
            </div>
          </div>
          <Progress value={progress} className="h-1.5" />
          <p className="text-[11px] text-slate-400 text-center tabular-nums">{progress}%</p>
        </motion.div>

      ) : (status === "error" && error && canRetryAnalysis) ? (

        /* ── Error: analysis failed → retry without re-upload ── */
        <motion.div key="s1-error-retry" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit">
          <ErrorBanner
            error={error}
            onRetry={onRetryAnalysis}
            onReset={onReset}
            retryLabel="Retry AI Analysis"
            resetLabel="Upload Different File"
          />
        </motion.div>

      ) : (status === "error" && error) ? (

        /* ── Error: upload failed → must re-upload ── */
        <motion.div key="s1-error-upload" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit" className="space-y-3">
          <div
            {...getRootProps()}
            className={cn(
              "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors duration-200 min-h-[160px] sm:min-h-[200px]",
              "border-red-200 bg-red-50/30 hover:bg-red-50/60"
            )}
          >
            <input {...getInputProps()} />
            <Upload className="w-5 h-5 text-red-300" />
            <p className="text-sm font-medium text-red-400">Drop a different PDF here</p>
          </div>
          <ErrorBanner error={error} onReset={onReset} showReset={false} />
        </motion.div>

      ) : (

        /* ── Idle ── */
        <motion.div key="s1-idle" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit">
          <div
            {...getRootProps()}
            className={cn(
              "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors duration-200 min-h-[160px] sm:min-h-[200px]",
              isDragActive
                ? "border-[#1338E8] bg-[#EEF2FF] cursor-copy"
                : "border-slate-200 bg-slate-50 hover:border-[#1338E8]/40 hover:bg-[#EEF2FF]/50"
            )}
          >
            <input {...getInputProps()} />
            <div className={cn(
              "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
              isDragActive ? "bg-[#EEF2FF]" : "bg-white border border-slate-200"
            )}>
              <Upload className={cn("w-5 h-5 transition-colors", isDragActive ? "text-[#1338E8]" : "text-slate-400")} />
            </div>
            {isDragActive ? (
              <p className="text-sm font-medium text-[#1338E8]">Drop your PDF here</p>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-700">Drag & drop your brand guidelines PDF</p>
                <p className="text-xs text-slate-400 mt-1">or click to browse · up to 50 MB</p>
              </div>
            )}
          </div>
        </motion.div>

      )}
    </AnimatePresence>
  );
}

// ── Step 2 content ────────────────────────────────────────────────────────────

function Step2Content({
  status, locked, designPreview, designName, designFile, dropzone, onReset,
}: {
  status: StepStatus;
  locked: boolean;
  designPreview: string;
  designName: string;
  designFile: File | null;
  dropzone: ReturnType<typeof useDropzone>;
  onReset: () => void;
}) {
  const { getRootProps, getInputProps, isDragActive } = dropzone;

  if (status === "done" && designFile) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
          {designPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={designPreview} alt="Design thumbnail" className="w-12 h-12 rounded-lg object-cover border border-slate-200 flex-shrink-0 bg-white" />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
              <ImageIcon className="w-5 h-5 text-blue-600" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{designName}</p>
            <div className="flex items-center gap-2 mt-0.5 text-xs">
              <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                <CheckCircle2 className="w-3 h-3" /> Ready
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{formatBytes(designFile.size)}</span>
            </div>
          </div>
          <button
            onClick={onReset}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors flex-shrink-0 touch-target"
            aria-label="Remove design"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
        {designPreview && (
          <div className="rounded-xl overflow-hidden border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={designPreview} alt="Design preview" className="w-full h-48 object-contain bg-white" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors duration-200 min-h-[160px] sm:min-h-[200px]",
        locked ? "border-slate-100 cursor-not-allowed" :
          isDragActive ? "border-blue-400 bg-blue-50 cursor-copy" :
            "border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
      )}
    >
      {!locked && <input {...getInputProps()} />}
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center transition-colors", isDragActive ? "bg-blue-100" : "bg-white border border-slate-200")}>
        <ImageIcon className={cn("w-5 h-5 transition-colors", isDragActive ? "text-blue-600" : "text-slate-400")} />
      </div>
      {isDragActive ? (
        <p className="text-sm font-medium text-blue-600">Drop your design here</p>
      ) : (
        <div>
          <p className="text-sm font-medium text-slate-700">Drag & drop your design</p>
          <p className="text-xs text-slate-400 mt-1">PNG or JPG · up to 10 MB</p>
        </div>
      )}
    </div>
  );
}

// ── Step 3 content ────────────────────────────────────────────────────────────

function Step3Content({
  status, locked, error, guidelineName, designName, totalRules,
  onRun, onRetry, s3Phase, s3Progress,
}: {
  status: StepStatus;
  locked: boolean;
  error: StepError | null;
  guidelineName: string;
  designName: string;
  totalRules: number;
  onRun: () => void;
  onRetry: () => void;
  s3Phase: number;
  s3Progress: number;
}) {
  return (
    <AnimatePresence mode="wait">

      {/* ── Analyzing: timed progress + cycling phases ── */}
      {status === "analyzing" ? (
        <motion.div key="s3-analyzing" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit" className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
            <div className="relative flex-shrink-0 mt-0.5">
              <div className="w-8 h-8 rounded-full bg-[#EEF2FF] flex items-center justify-center">
                <Loader2 className="w-4 h-4 text-[#1338E8] animate-spin" />
              </div>
              <Sparkles className="w-3 h-3 text-[#1338E8]/60 absolute -top-0.5 -right-0.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#1338E8]">Claude Vision is working…</p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={`s3-phase-${s3Phase}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="text-xs text-gray-500 mt-0.5 leading-relaxed"
                >
                  {S3_PHASES[s3Phase]}
                </motion.p>
              </AnimatePresence>
              <p className="text-[11px] text-gray-400 mt-1">
                Analyzing your design against {totalRules} brand rules. Usually 30–60 seconds.
              </p>
            </div>
          </div>
          <div className="space-y-1.5">
            <Progress value={s3Progress} className="h-1.5" />
            <p className="text-[11px] text-slate-400 text-center tabular-nums">{s3Progress}%</p>
          </div>
        </motion.div>

      ) : (status === "error" && error) ? (

        /* ── Error ── */
        <motion.div key="s3-error" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit">
          <ErrorBanner
            error={error}
            onRetry={error.retryable ? onRetry : undefined}
            retryLabel="Try Again"
            showReset={false}
          />
        </motion.div>

      ) : (

        /* ── Idle / ready ── */
        <motion.div key="s3-idle" variants={FADE_SLIDE} initial="hidden" animate="visible" exit="exit" className="space-y-4">
          {!locked && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Ready to check</p>
              <div className="space-y-2">
                {guidelineName && (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <FileText className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
                    <span className="truncate flex-1">{guidelineName}</span>
                    <Badge className="text-[10px] bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF] flex-shrink-0 ml-auto">
                      {totalRules} rules
                    </Badge>
                  </div>
                )}
                {designName && (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                    <span className="truncate">{designName}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {["Logo", "Colors", "Typography", "Layout", "Other"].map((cat) => (
                  <span key={cat} className="text-[10px] font-medium text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          )}

          <motion.div
            whileHover={locked ? {} : { scale: 1.01 }}
            whileTap={locked ? {} : { scale: 0.98 }}
            transition={DOT_SPRING}
          >
            <Button
              onClick={onRun}
              disabled={locked}
              className={cn(
                "w-full h-14 gap-2 font-semibold rounded-xl shadow-sm text-sm transition-all",
                locked
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : "bg-[#1338E8] hover:bg-[#1027D4] text-white hover:shadow-md hover:shadow-[#1338E8]/30"
              )}
            >
              <ScanSearch className="w-4 h-4" />
              Run Compliance Check
              <ArrowRight className="w-4 h-4 ml-auto" />
            </Button>
          </motion.div>

          <p className="text-[11px] text-slate-400 text-center">
            Powered by Claude Vision ·{" "}
            {totalRules > 0 ? `checks ${totalRules} rules visually` : "checks all extracted brand rules"}
          </p>
        </motion.div>

      )}
    </AnimatePresence>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export default function ComplianceChecker({
  projects,
  initialProjectId,
}: ComplianceCheckerProps = {}) {
  const router = useRouter();

  // ── Project ────────────────────────────────────────────────────────────────
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId ?? "");
  const hasProjectConstraint = !!projects?.length || projects?.length === 0;
  // Show selector only when `projects` prop is explicitly passed
  const showProjectSelector = projects !== undefined;

  // ── Step 1 ────────────────────────────────────────────────────────────────
  const [s1Status, setS1Status] = useState<StepStatus>("idle");
  const [s1Error, setS1Error] = useState<StepError | null>(null);
  const [s1Progress, setS1Progress] = useState(0);
  const [s1RawText, setS1RawText] = useState("");
  const [guidelineName, setGuidelineName] = useState("");
  const [guidelinePages, setGuidelinePages] = useState(0);
  const [analyzedRules, setAnalyzedRules] = useState<AnalyzedGuidelines | null>(null);

  // ── Step 2 ────────────────────────────────────────────────────────────────
  const [s2Status, setS2Status] = useState<StepStatus>("idle");
  const [designFile, setDesignFile] = useState<File | null>(null);
  const [designPreview, setDesignPreview] = useState("");
  const [designName, setDesignName] = useState("");

  // ── Step 3 ────────────────────────────────────────────────────────────────
  const [s3Status, setS3Status] = useState<StepStatus>("idle");
  const [s3Error, setS3Error] = useState<StepError | null>(null);

  // ── Skeleton / animation state ────────────────────────────────────────────
  const [s1Phase, setS1Phase] = useState(0);
  const [s1FakePage, setS1FakePage] = useState(0);
  const [s3Phase, setS3Phase] = useState(0);
  const [s3Progress, setS3Progress] = useState(0);

  // ── Step 1 analyzing: phase cycling + fake page counter ───────────────────
  useEffect(() => {
    if (s1Status !== "analyzing") {
      setS1Phase(0);
      setS1FakePage(0);
      return;
    }

    const phaseTimer = setInterval(() => {
      setS1Phase((p) => (p + 1) % S1_PHASES.length);
    }, 4000);

    const totalPages = guidelinePages > 0 ? guidelinePages : 80;
    const pageTickMs = Math.max(200, 45_000 / totalPages);
    let fakeCurrent = 0;

    const pageTimer = setInterval(() => {
      fakeCurrent = Math.min(fakeCurrent + 1, Math.floor(totalPages * 0.95));
      setS1FakePage(fakeCurrent);
      if (fakeCurrent >= Math.floor(totalPages * 0.95)) clearInterval(pageTimer);
    }, pageTickMs);

    return () => {
      clearInterval(phaseTimer);
      clearInterval(pageTimer);
    };
  }, [s1Status, guidelinePages]);

  // ── Step 3 analyzing: phase cycling + timed 0→85% progress ──────────────
  useEffect(() => {
    if (s3Status !== "analyzing") {
      setS3Phase(0);
      setS3Progress(0);
      return;
    }

    const phaseTimer = setInterval(() => {
      setS3Phase((p) => (p + 1) % S3_PHASES.length);
    }, 8000);

    const startTime = Date.now();
    const TOTAL_MS = 60_000;
    const MAX_PCT = 85;

    const progressTick = setInterval(() => {
      const t = Math.min((Date.now() - startTime) / TOTAL_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setS3Progress(Math.round(eased * MAX_PCT));
      if (t >= 1) clearInterval(progressTick);
    }, 250);

    return () => {
      clearInterval(phaseTimer);
      clearInterval(progressTick);
    };
  }, [s3Status]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const step2Locked = s1Status !== "done";
  const step3Locked =
    s1Status !== "done" ||
    s2Status !== "done" ||
    (showProjectSelector && !selectedProjectId);
  const totalRules = analyzedRules ? Object.values(analyzedRules).flat().length : 0;
  const canRetryAnalysis = s1Status === "error" && s1RawText !== "";

  const currentStep: 1 | 2 | 3 =
    s3Status !== "idle" ? 3 :
      s1Status === "done" && s2Status === "done" ? 3 :
        s1Status === "done" ? 2 : 1;

  const statuses: Record<1 | 2 | 3, StepStatus> = {
    1: s1Status, 2: s2Status, 3: s3Status,
  };

  // ── Reset helpers ─────────────────────────────────────────────────────────
  const resetStep2 = useCallback(() => {
    if (designPreview) URL.revokeObjectURL(designPreview);
    setDesignFile(null);
    setDesignPreview("");
    setDesignName("");
    setS2Status("idle");
    setS3Status("idle");
    setS3Error(null);
  }, [designPreview]);

  const resetAll = useCallback(() => {
    setS1Status("idle");
    setS1RawText("");
    setGuidelineName("");
    setGuidelinePages(0);
    setAnalyzedRules(null);
    setS1Progress(0);
    setS1Error(null);
    resetStep2();
  }, [resetStep2]);

  // ── Core: run guideline analysis (shared by initial drop + retry) ─────────
  const runGuidelineAnalysis = useCallback(async (
    text: string,
    fileName: string,
    pages: number,
    toastId: string | number,
  ) => {
    setS1Status("analyzing");
    animateProgress(setS1Progress, 45, 50, 300);

    toast.loading("AI is analyzing brand rules…", {
      id: toastId,
      description: `${pages} page${pages !== 1 ? "s" : ""} extracted`,
    });

    try {
      const res = await fetchWithTimeout("/api/analyze-guideline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guidelineText: text }),
      }, 180_000);

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw parseApiError(data);
      }

      const rules = data.rules as AnalyzedGuidelines;
      const total = Object.values(rules).flat().length;

      setAnalyzedRules(rules);
      setS1Error(null);

      // Animate to 100, then flip to done
      animateProgress(setS1Progress, 50, 100, 600);
      setTimeout(() => setS1Status("done"), 620);

      saveGuideline(text, fileName);

      toast.success(`${total} brand rules extracted`, {
        id: toastId,
        description: `From "${fileName}" · ${pages} pages`,
      });
    } catch (err) {
      const stepErr = err instanceof AppError
        ? asStepError(err)
        : (err as StepError)?.message
          ? (err as StepError)
          : asStepError(err);

      setS1Error(stepErr);
      setS1Status("error");
      setS1Progress(0);

      toast.error("Analysis failed", {
        id: toastId,
        description: stepErr.message,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Step 1: drop handler ──────────────────────────────────────────────────
  const handleGuidelineDrop = useCallback(
    async (accepted: File[], rejected: FileRejection[]) => {
      if (rejected.length > 0) {
        const raw = rejected[0].errors[0]?.message ?? "Invalid file";
        toast.error("Cannot upload file", { description: formatDropzoneError(raw, 50) });
        return;
      }

      const file = accepted[0];
      if (!file) return;

      setS1Error(null);
      setS1RawText("");
      setS1Status("uploading");
      animateProgress(setS1Progress, 0, 15, 400);

      const toastId = toast.loading("Uploading PDF…", { description: file.name });

      try {
        const form = new FormData();
        form.append("file", file);

        const uploadRes = await fetchWithTimeout(
          "/api/upload-guideline",
          { method: "POST", body: form },
          120_000
        );

        const uploadData = await uploadRes.json();

        if (!uploadRes.ok || !uploadData.success) {
          throw parseApiError(uploadData);
        }

        setS1RawText(uploadData.text);
        setGuidelineName(uploadData.fileName);
        setGuidelinePages(uploadData.pageCount);
        animateProgress(setS1Progress, 15, 45, 800);

        await runGuidelineAnalysis(
          uploadData.text,
          uploadData.fileName,
          uploadData.pageCount,
          toastId,
        );
      } catch (err) {
        const stepErr = err instanceof AppError
          ? asStepError(err)
          : (err as StepError)?.message
            ? (err as StepError)
            : asStepError(err);

        setS1Error(stepErr);
        setS1Status("error");
        setS1Progress(0);

        toast.error("Upload failed", { id: toastId, description: stepErr.message });
      }
    },
    [runGuidelineAnalysis]
  );

  // ── Step 1: retry analysis only ───────────────────────────────────────────
  const handleRetryAnalysis = useCallback(() => {
    if (!s1RawText || !guidelineName) return;
    const toastId = toast.loading("Retrying analysis…");
    runGuidelineAnalysis(s1RawText, guidelineName, guidelinePages, toastId);
  }, [s1RawText, guidelineName, guidelinePages, runGuidelineAnalysis]);

  const s1Dropzone = useDropzone({
    onDrop: handleGuidelineDrop,
    accept: { "application/pdf": [".pdf"] },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
    disabled: s1Status === "uploading" || s1Status === "analyzing" || s1Status === "done",
  });

  // ── Step 2: drop handler ──────────────────────────────────────────────────
  const handleDesignDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      if (rejected.length > 0) {
        const raw = rejected[0].errors[0]?.message ?? "Invalid file";
        toast.error("Cannot upload design", { description: formatDropzoneError(raw, 10) });
        return;
      }

      const file = accepted[0];
      if (!file) return;

      const preview = URL.createObjectURL(file);
      setDesignFile(file);
      setDesignPreview(preview);
      setDesignName(file.name);
      setS2Status("done");
      toast.success("Design ready", { description: file.name });
    },
    []
  );

  const s2Dropzone = useDropzone({
    onDrop: handleDesignDrop,
    accept: { "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"] },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
    disabled: step2Locked || s2Status === "done",
  });

  // ── Step 3: run compliance check ──────────────────────────────────────────
  const handleRunCheck = async () => {
    if (!designFile || !analyzedRules) return;

    setS3Status("analyzing");
    setS3Error(null);

    const toastId = toast.loading("Running compliance check…", {
      description: `Checking against ${totalRules} brand rules`,
    });

    try {
      let base64: string;
      try {
        base64 = await fileToBase64(designFile);
      } catch {
        throw Errors.imageProcessingFailed();
      }

      const mimeType = designFile.type as "image/png" | "image/jpeg";

      let designThumbnail: string | undefined;
      if (designPreview) {
        try {
          designThumbnail = await buildThumbnail(designPreview);
        } catch {
          console.warn("[ComplianceChecker] Thumbnail generation failed — skipping");
        }
      }

      const res = await fetchWithTimeout("/api/run-compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analyzedRules,
          designImageBase64: base64,
          designMimeType: mimeType,
          guidelineName,
          designFileName: designName,
        }),
      }, 180_000);

      const data = await res.json();
      if (!res.ok || !data.success) throw parseApiError(data);

      // Save to localStorage (always, for the /results page)
      saveReport({ ...data.report, designThumbnail, projectId: selectedProjectId || undefined });
      setS3Status("done");

      toast.success("Compliance check complete!", {
        id: toastId,
        description: `Score: ${data.report.score}/100 · ${data.report.violations.length} violation(s) found`,
      });

      // Persist to Supabase DB when running from dashboard with a project (best-effort)
      if (selectedProjectId) {
        fetch("/api/save-check", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id:      selectedProjectId,
            file_name:       designName,
            score:           data.report.score,
            violations:      data.report.violations,
            compliant_items: data.report.passed,
            suggestions:     data.report.recommendations,
          }),
        }).catch(() => {
          // Non-fatal — the check result is already in localStorage
          console.warn("[ComplianceChecker] Failed to persist check to DB");
        });
      }

      router.push("/results");
    } catch (err) {
      const stepErr = err instanceof AppError
        ? asStepError(err)
        : (err as StepError)?.message
          ? (err as StepError)
          : asStepError(err);

      setS3Error(stepErr);
      setS3Status("error");

      toast.error("Compliance check failed", { id: toastId, description: stepErr.message });
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section className="py-20 bg-slate-50" id="checker">
      <div className="container mx-auto px-6">
        <div className="text-center mb-10">
          <Badge className="mb-4 bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
            Get started
          </Badge>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-3">
            Check your brand compliance
          </h2>
          <p className="text-slate-500 max-w-md mx-auto">
            Upload your brand guidelines and design file. Claude Vision checks every rule in seconds.
          </p>
        </div>

        <div className="max-w-2xl mx-auto space-y-5">
          {/* Project selector (dashboard mode only) */}
          {showProjectSelector && (
            <ProjectSelectorCard
              projects={projects ?? []}
              selectedProjectId={selectedProjectId}
              onSelect={setSelectedProjectId}
            />
          )}

          <StepIndicator currentStep={currentStep} statuses={statuses} />

          {/* Step 1 */}
          <StepCard
            stepNum={1}
            title="Upload Brand Guidelines"
            description="PDF guidelines are automatically extracted and parsed into compliance rules by AI."
            status={s1Status}
            locked={false}
            badge="PDF · max 50 MB"
          >
            <Step1Content
              status={s1Status}
              error={s1Error}
              progress={s1Progress}
              guidelineName={guidelineName}
              guidelinePages={guidelinePages}
              totalRules={totalRules}
              analyzedRules={analyzedRules}
              canRetryAnalysis={canRetryAnalysis}
              dropzone={s1Dropzone}
              onReset={resetAll}
              onRetryAnalysis={handleRetryAnalysis}
              s1Phase={s1Phase}
              s1FakePage={s1FakePage}
            />
          </StepCard>

          {/* Step 2 */}
          <StepCard
            stepNum={2}
            title="Upload Your Design"
            description="Upload the design to check. Claude Vision will analyze it against your brand rules."
            status={s2Status}
            locked={step2Locked}
            badge="PNG · JPG · max 10 MB"
          >
            <Step2Content
              status={s2Status}
              locked={step2Locked}
              designPreview={designPreview}
              designName={designName}
              designFile={designFile}
              dropzone={s2Dropzone}
              onReset={resetStep2}
            />
          </StepCard>

          {/* Step 3 */}
          <StepCard
            stepNum={3}
            title="Run Compliance Check"
            description="Claude Vision checks your design against every extracted brand rule and scores it."
            status={s3Status}
            locked={step3Locked}
          >
            <Step3Content
              status={s3Status}
              locked={step3Locked}
              error={s3Error}
              guidelineName={guidelineName}
              designName={designName}
              totalRules={totalRules}
              onRun={handleRunCheck}
              onRetry={() => { setS3Status("idle"); setS3Error(null); }}
              s3Phase={s3Phase}
              s3Progress={s3Progress}
            />
          </StepCard>
        </div>
      </div>
    </section>
  );
}

// Suppress unused import — ShieldCheck icon referenced in future nav update
void ShieldCheck;
