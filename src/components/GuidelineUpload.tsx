"use client";

import { useCallback, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Upload,
  X,
  CheckCircle2,
  Loader2,
  BookOpen,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveGuideline } from "@/lib/storage";

// ── Types ────────────────────────────────────────────────────────────────────

interface ExtractedData {
  fileName: string;
  pageCount: number;
  text: string;           // full extracted text stored in state
  textPreview: string;    // first 500 chars for display
  fileSizeBytes: number;
  storageId: string;      // localStorage key returned by saveGuideline
}

interface GuidelineUploadProps {
  /** Called whenever extraction succeeds — gives parent access to full text */
  onExtracted?: (text: string) => void;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function GuidelineUpload({ onExtracted }: GuidelineUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);

  // ── Upload handler ────────────────────────────────────────────────────────

  const uploadFile = useCallback(
    async (file: File) => {
      setUploading(true);
      setDropError(null);

      const toastId = toast.loading("Uploading and extracting PDF…", {
        description: file.name,
      });

      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload-guideline", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error ?? `Server error (${res.status})`);
        }

        const preview = (data.text as string).trim().slice(0, 500);
        const storageId = saveGuideline(data.text, data.fileName);

        const result: ExtractedData = {
          fileName: data.fileName,
          pageCount: data.pageCount,
          text: data.text,
          textPreview: preview,
          fileSizeBytes: data.fileSizeBytes,
          storageId,
        };

        setExtracted(result);
        onExtracted?.(data.text);

        toast.success("Guidelines extracted successfully!", {
          id: toastId,
          description: `${data.pageCount} pages · ${formatBytes(data.fileSizeBytes)}`,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "An unexpected error occurred";

        setDropError(message);
        toast.error("Upload failed", {
          id: toastId,
          description: message,
        });
      } finally {
        setUploading(false);
      }
    },
    [onExtracted]
  );

  // ── Dropzone config ───────────────────────────────────────────────────────

  const onDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      setDropError(null);

      if (rejected.length > 0) {
        const raw = rejected[0].errors[0]?.message ?? "Invalid file";
        const friendly = raw.replace(/\d+ bytes/, "50 MB");
        setDropError(friendly);
        toast.error("Cannot upload file", { description: friendly });
        return;
      }

      if (accepted[0]) uploadFile(accepted[0]);
    },
    [uploadFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
    disabled: uploading,
  });

  const reset = () => {
    setExtracted(null);
    setDropError(null);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Card className="flex-1 border-slate-200 shadow-sm bg-white">
      {/* Header */}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] flex items-center justify-center">
              <FileText className="w-4 h-4 text-[#1338E8]" />
            </div>
            <CardTitle className="text-base font-semibold text-slate-900">
              Upload Brand Guidelines
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="text-xs text-slate-500 border-slate-200"
          >
            PDF · max 50 MB
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* ── State: success ── */}
        {extracted ? (
          <div className="space-y-3">
            {/* File info row */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
              <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-[#1338E8]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {extracted.fileName}
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Extracted
                  </span>
                  <span className="text-slate-300 text-xs">·</span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {extracted.pageCount} pages
                  </span>
                  <span className="text-slate-300 text-xs">·</span>
                  <span className="text-xs text-slate-500">
                    {formatBytes(extracted.fileSizeBytes)}
                  </span>
                </div>
              </div>
              <button
                onClick={reset}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors flex-shrink-0"
                aria-label="Remove and reset"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Text preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-white">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                  Text preview
                </span>
                <Badge className="text-xs bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
                  {extracted.text.length.toLocaleString()} chars total
                </Badge>
              </div>
              <p className="p-3 text-xs text-slate-600 leading-relaxed font-mono whitespace-pre-wrap break-words line-clamp-6">
                {extracted.textPreview}
                {extracted.text.length > 500 && (
                  <span className="text-slate-400 not-italic font-sans">
                    {" "}… ({extracted.text.length - 500} more chars)
                  </span>
                )}
              </p>
            </div>

            {/* Re-upload button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={reset}
              className="w-full text-slate-500 hover:text-gray-700 hover:bg-gray-50 gap-1.5 text-xs"
            >
              <RotateCcw className="w-3 h-3" />
              Upload a different file
            </Button>
          </div>
        ) : (
          /* ── State: dropzone (idle or uploading) ── */
          <div
            {...getRootProps()}
            className={cn(
              "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors duration-200",
              uploading
                ? "border-[#1338E8]/40 bg-[#EEF2FF]/60 cursor-not-allowed"
                : isDragActive
                  ? "border-[#1338E8] bg-[#EEF2FF] cursor-copy"
                  : "border-slate-200 bg-slate-50 hover:border-[#1338E8]/40 hover:bg-[#EEF2FF]/50 cursor-pointer"
            )}
          >
            <input {...getInputProps()} />

            {/* Icon */}
            <div
              className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
                uploading || isDragActive
                  ? "bg-[#EEF2FF]"
                  : "bg-white border border-slate-200"
              )}
            >
              {uploading ? (
                <Loader2 className="w-5 h-5 text-[#1338E8] animate-spin" />
              ) : (
                <Upload
                  className={cn(
                    "w-5 h-5 transition-colors",
                    isDragActive ? "text-[#1338E8]" : "text-slate-400"
                  )}
                />
              )}
            </div>

            {/* Label */}
            {uploading ? (
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#1338E8]">
                  Extracting text…
                </p>
                <p className="text-xs text-slate-400">
                  This may take a moment for large PDFs
                </p>
              </div>
            ) : isDragActive ? (
              <p className="text-sm font-medium text-[#1338E8]">
                Drop your PDF here
              </p>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700">
                  Drag & drop your PDF
                </p>
                <p className="text-xs text-slate-400">or click to browse</p>
              </div>
            )}
          </div>
        )}

        {/* Inline validation error (drop-level, not API-level) */}
        {dropError && !extracted && (
          <p className="flex items-start gap-1.5 text-xs text-red-500">
            <X className="w-3 h-3 mt-0.5 flex-shrink-0" />
            {dropError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
