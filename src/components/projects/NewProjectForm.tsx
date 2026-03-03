"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GuidelineOption {
  id: string;
  name: string;
}

interface NewProjectFormProps {
  guidelines: GuidelineOption[];
}

// ---------------------------------------------------------------------------
// Field error state
// ---------------------------------------------------------------------------

interface FieldErrors {
  name?: string;
  form?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function NewProjectForm({ guidelines }: NewProjectFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [guidelineId, setGuidelineId] = useState<string>("");
  const [errors, setErrors] = useState<FieldErrors>({});

  function validate(): FieldErrors {
    const errs: FieldErrors = {};
    if (!name.trim()) errs.name = "Project name is required.";
    else if (name.trim().length > 200)
      errs.name = "Name must be 200 characters or less.";
    return errs;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    startTransition(async () => {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          // guideline_id is stored here but the DB schema doesn't persist it
          // on the project row — it's used for context when running checks.
          guideline_id: guidelineId || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 403) {
          setErrors({ form: data.error });
        } else {
          setErrors({ form: data.error ?? "Something went wrong. Please try again." });
        }
        return;
      }

      toast.success("Project created!");
      router.push("/dashboard/projects");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back navigation */}
      <Button variant="ghost" size="sm" asChild className="-ml-2 text-slate-500">
        <Link href="/dashboard/projects">
          <ArrowLeft className="mr-1.5 size-4" />
          Back to projects
        </Link>
      </Button>

      <Card className="border-slate-200 shadow-none">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl">New project</CardTitle>
          <CardDescription>
            Organise your compliance checks into projects for easier tracking.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Form-level error */}
            {errors.form && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {errors.form}
              </div>
            )}

            {/* Name */}
            <div className="space-y-1.5">
              <Label htmlFor="name">
                Project name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Q1 Brand Campaign"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name)
                    setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                maxLength={200}
                aria-invalid={!!errors.name}
                className={errors.name ? "border-red-400 focus-visible:ring-red-300" : ""}
              />
              {errors.name && (
                <p className="text-xs text-red-600">{errors.name}</p>
              )}
              <p className="text-xs text-slate-400">{name.length}/200</p>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What is this project about? (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="resize-none"
              />
            </div>

            {/* Brand guideline select */}
            <div className="space-y-1.5">
              <Label htmlFor="guideline">
                Default brand guideline{" "}
                <span className="text-xs font-normal text-slate-400">
                  (optional)
                </span>
              </Label>
              {guidelines.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No active guidelines yet.{" "}
                  <Link
                    href="/dashboard/guidelines"
                    className="text-[#1338E8] hover:underline"
                  >
                    Upload one first.
                  </Link>
                </p>
              ) : (
                <Select value={guidelineId} onValueChange={setGuidelineId}>
                  <SelectTrigger id="guideline">
                    <SelectValue placeholder="Choose a guideline…" />
                  </SelectTrigger>
                  <SelectContent>
                    {guidelines.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="text-xs text-slate-400">
                Sets the default guideline when running checks in this project.
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/dashboard/projects")}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create project"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
