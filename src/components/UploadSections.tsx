"use client";

import { useCallback, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ImageIcon, Upload, X, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import GuidelineUpload from "@/components/GuidelineUpload";
import AnalyzeButton from "@/components/AnalyzeButton";

// ── Types ─────────────────────────────────────────────────────────────────────

interface UploadedFile {
  file: File;
  preview?: string;
}

// ── Helper ────────────────────────────────────────────────────────────────────

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Design dropzone (images + PDF) ───────────────────────────────────────────

function DesignDropzone() {
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      setError(null);
      if (uploaded?.preview) URL.revokeObjectURL(uploaded.preview);

      if (rejected.length > 0) {
        const msg = rejected[0].errors[0]?.message ?? "Invalid file";
        setError(msg.replace("10000000 bytes", "10 MB"));
        return;
      }
      if (accepted.length > 0) {
        const file = accepted[0];
        const isImage = file.type.startsWith("image/");
        setUploaded({
          file,
          preview: isImage ? URL.createObjectURL(file) : undefined,
        });
      }
    },
    [uploaded]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "application/pdf": [".pdf"],
    },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
  });

  const clear = () => {
    if (uploaded?.preview) URL.revokeObjectURL(uploaded.preview);
    setUploaded(null);
    setError(null);
  };

  return (
    <Card className="flex-1 border-slate-200 shadow-sm bg-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
              <ImageIcon className="w-4 h-4 text-blue-600" />
            </div>
            <CardTitle className="text-base font-semibold text-slate-900">
              Upload Your Design
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-xs text-slate-500 border-slate-200">
            PNG · JPG · PDF · max 10 MB
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {uploaded ? (
          <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
            {uploaded.preview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={uploaded.preview}
                  alt="Design preview"
                  className="w-full h-48 object-contain bg-white"
                />
                <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                    <p className="text-xs text-slate-500 truncate">
                      {uploaded.file.name} · {formatBytes(uploaded.file.size)}
                    </p>
                  </div>
                  <button
                    onClick={clear}
                    className="ml-3 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors flex-shrink-0"
                    aria-label="Remove file"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3 p-4">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <ImageIcon className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {uploaded.file.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <p className="text-xs text-slate-500">
                      {formatBytes(uploaded.file.size)} · Ready
                    </p>
                  </div>
                </div>
                <button
                  onClick={clear}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            {...getRootProps()}
            className={cn(
              "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors duration-200",
              isDragActive
                ? "border-blue-400 bg-blue-50"
                : "border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/50"
            )}
          >
            <input {...getInputProps()} />
            <div
              className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
                isDragActive ? "bg-blue-100" : "bg-white border border-slate-200"
              )}
            >
              <Upload
                className={cn(
                  "w-5 h-5 transition-colors",
                  isDragActive ? "text-blue-600" : "text-slate-400"
                )}
              />
            </div>
            {isDragActive ? (
              <p className="text-sm font-medium text-blue-600">Drop your file here</p>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-700">
                  Drag & drop your design
                </p>
                <p className="text-xs text-slate-400 mt-1">or click to browse</p>
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 text-xs text-red-500 flex items-center gap-1">
            <X className="w-3 h-3" /> {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Exported section ──────────────────────────────────────────────────────────

export default function UploadSections() {
  const [guidelineText, setGuidelineText] = useState<string>("");

  return (
    <section className="py-20 bg-slate-50">
      <div className="container mx-auto px-6">
        <div className="text-center mb-10">
          <Badge className="mb-4 bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
            Get started
          </Badge>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-3">
            Check your brand compliance
          </h2>
          <p className="text-slate-500 max-w-md mx-auto">
            Upload your brand guidelines and the design you want to check. Our AI will analyse them in seconds.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-6 max-w-4xl mx-auto">
          <GuidelineUpload onExtracted={setGuidelineText} />
          <DesignDropzone />
        </div>

        <div className="max-w-4xl mx-auto mt-6">
          <AnalyzeButton guidelineText={guidelineText || null} />
        </div>
      </div>
    </section>
  );
}
