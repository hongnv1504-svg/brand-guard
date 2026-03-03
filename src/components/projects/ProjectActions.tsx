"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProjectForActions {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
}

interface ProjectActionsProps {
  project: ProjectForActions;
  canManage: boolean;
}

// ---------------------------------------------------------------------------
// Component — renders Edit + Delete buttons and their respective dialogs
// ---------------------------------------------------------------------------

export function ProjectActions({ project, canManage }: ProjectActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Edit state
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [nameError, setNameError] = useState("");

  // Delete state
  const [deleteOpen, setDeleteOpen] = useState(false);

  // ── Edit ─────────────────────────────────────────────────────────────────

  function handleEditSave() {
    if (!name.trim()) {
      setNameError("Name cannot be empty.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update project.");
        return;
      }
      toast.success("Project updated.");
      setEditOpen(false);
      router.refresh();
    });
  }

  // ── Delete ───────────────────────────────────────────────────────────────

  function handleDelete() {
    startTransition(async () => {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete project.");
        setDeleteOpen(false);
        return;
      }
      toast.success(`"${project.name}" deleted.`);
      router.push("/dashboard/projects");
      router.refresh();
    });
  }

  if (!canManage) return null;

  return (
    <>
      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditOpen(true)}
          className="gap-1.5"
        >
          <Pencil className="size-3.5" />
          Edit
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDeleteOpen(true)}
          className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          <Trash2 className="size-3.5" />
          Delete
        </Button>
      </div>

      {/* ── Edit dialog ──────────────────────────────────────────────────── */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit project</DialogTitle>
            <DialogDescription>
              Update the project name and description.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="pa-name">Name</Label>
              <Input
                id="pa-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError("");
                }}
                placeholder="Project name"
                maxLength={200}
                aria-invalid={!!nameError}
                className={nameError ? "border-red-400" : ""}
              />
              {nameError && (
                <p className="text-xs text-red-600">{nameError}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pa-desc">Description</Label>
              <Textarea
                id="pa-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
                className="resize-none"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button onClick={handleEditSave} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirmation dialog ───────────────────────────────────── */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              <strong>"{project.name}"</strong> and all associated data will be
              permanently removed. Compliance checks linked to this project will
              have their project association cleared but will not be deleted.
              <br />
              <br />
              <span className="font-medium text-red-600">
                This action cannot be undone.
              </span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete project"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Score badge helper — exported for use in the detail page
// ---------------------------------------------------------------------------

export function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="text-slate-400 text-sm">—</span>;

  const pct = Math.round(score);
  let classes = "text-xs font-semibold px-2 py-0.5 rounded-full ";
  if (pct >= 90) classes += "bg-emerald-100 text-emerald-700";
  else if (pct >= 70) classes += "bg-amber-100 text-amber-700";
  else if (pct >= 50) classes += "bg-orange-100 text-orange-700";
  else classes += "bg-red-100 text-red-700";

  return <span className={classes}>{pct}%</span>;
}

// ---------------------------------------------------------------------------
// Check status badge helper
// ---------------------------------------------------------------------------

export function CheckStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; classes: string }> = {
    completed: {
      label: "Completed",
      classes: "bg-emerald-100 text-emerald-700",
    },
    processing: {
      label: "Processing",
      classes: "bg-blue-100 text-blue-700",
    },
    pending: {
      label: "Pending",
      classes: "bg-slate-100 text-slate-600",
    },
    failed: {
      label: "Failed",
      classes: "bg-red-100 text-red-700",
    },
  };

  const cfg = map[status] ?? { label: status, classes: "bg-slate-100 text-slate-600" };

  return (
    <Badge className={`${cfg.classes} text-xs font-medium hover:${cfg.classes}`}>
      {cfg.label}
    </Badge>
  );
}
