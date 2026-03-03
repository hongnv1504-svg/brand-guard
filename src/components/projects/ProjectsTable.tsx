"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  ExternalLink,
  Archive,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog as EditDialog,
  DialogContent as EditDialogContent,
  DialogHeader as EditDialogHeader,
  DialogTitle as EditDialogTitle,
  DialogFooter as EditDialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  created_by: string | null;
  organization_id: string;
  created_at: string;
  updated_at: string;
  checks_count: number;
}

interface ProjectsTableProps {
  projects: ProjectRow[];
  /** Whether the current user can edit/delete (owner or admin) */
  canManage: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Edit dialog (inline, reused from the table)
// ---------------------------------------------------------------------------

interface EditProjectDialogProps {
  project: ProjectRow;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}

function EditProjectDialog({
  project,
  open,
  onOpenChange,
  onSaved,
}: EditProjectDialogProps) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [isPending, startTransition] = useTransition();

  async function handleSave() {
    if (!name.trim()) return;
    startTransition(async () => {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update project.");
        return;
      }
      toast.success("Project updated.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <EditDialog open={open} onOpenChange={onOpenChange}>
      <EditDialogContent>
        <EditDialogHeader>
          <EditDialogTitle>Edit project</EditDialogTitle>
        </EditDialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Name</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
              maxLength={200}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-desc">Description</Label>
            <Textarea
              id="edit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              rows={3}
            />
          </div>
        </div>
        <EditDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!name.trim() || isPending}>
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </EditDialogFooter>
      </EditDialogContent>
    </EditDialog>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function ProjectsTable({ projects, canManage }: ProjectsTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<ProjectRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Edit state
  const [editTarget, setEditTarget] = useState<ProjectRow | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  function openDelete(project: ProjectRow) {
    setDeleteTarget(project);
    setDeleteOpen(true);
  }

  function openEdit(project: ProjectRow) {
    setEditTarget(project);
    setEditOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete project.");
        setDeleteOpen(false);
        return;
      }
      toast.success(`"${deleteTarget.name}" deleted.`);
      setDeleteOpen(false);
      setDeleteTarget(null);
      router.refresh();
    });
  }

  async function handleArchive(project: ProjectRow) {
    const nextStatus = project.status === "active" ? "archived" : "active";
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to update project.");
      return;
    }
    toast.success(
      nextStatus === "archived" ? "Project archived." : "Project restored."
    );
    router.refresh();
  }

  // ── Empty state ──────────────────────────────────────────────────────────
  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
        <FolderOpen className="mb-3 size-10 text-slate-300" />
        <p className="text-sm font-medium text-slate-700">No projects yet</p>
        <p className="mt-1 text-xs text-slate-400">
          Create a project to organise your compliance checks.
        </p>
        {canManage && (
          <Button asChild size="sm" className="mt-5">
            <Link href="/dashboard/projects/new">New project</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-6">Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-center">Checks</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => (
              <TableRow
                key={project.id}
                className="cursor-pointer"
                onClick={() =>
                  router.push(`/dashboard/projects/${project.id}`)
                }
              >
                {/* Name + description */}
                <TableCell className="pl-6">
                  <p className="font-medium text-slate-900 leading-tight">
                    {project.name}
                  </p>
                  {project.description && (
                    <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                      {project.description}
                    </p>
                  )}
                </TableCell>

                {/* Status badge */}
                <TableCell>
                  <Badge
                    variant={
                      project.status === "active" ? "default" : "secondary"
                    }
                    className={
                      project.status === "active"
                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-100"
                    }
                  >
                    {project.status}
                  </Badge>
                </TableCell>

                {/* Check count */}
                <TableCell className="text-center text-sm text-slate-600">
                  {project.checks_count}
                </TableCell>

                {/* Date */}
                <TableCell className="text-sm text-slate-400">
                  {formatDate(project.created_at)}
                </TableCell>

                {/* Actions */}
                <TableCell
                  className="text-right pr-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-slate-400 hover:text-slate-700"
                        aria-label="Project actions"
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem asChild>
                        <Link
                          href={`/dashboard/projects/${project.id}`}
                          className="flex items-center gap-2"
                        >
                          <ExternalLink className="size-4" />
                          View details
                        </Link>
                      </DropdownMenuItem>
                      {canManage && (
                        <>
                          <DropdownMenuItem
                            onSelect={() => openEdit(project)}
                            className="flex items-center gap-2"
                          >
                            <Pencil className="size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => handleArchive(project)}
                            className="flex items-center gap-2"
                          >
                            <Archive className="size-4" />
                            {project.status === "active" ? "Archive" : "Restore"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => openDelete(project)}
                            className="flex items-center gap-2 text-red-600 focus:text-red-600 focus:bg-red-50"
                          >
                            <Trash2 className="size-4" />
                            Delete
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* ── Edit dialog ──────────────────────────────────────────────────── */}
      {editTarget && (
        <EditProjectDialog
          project={editTarget}
          open={editOpen}
          onOpenChange={(v) => {
            setEditOpen(v);
            if (!v) setEditTarget(null);
          }}
          onSaved={() => router.refresh()}
        />
      )}

      {/* ── Delete confirmation dialog ───────────────────────────────────── */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              <strong>"{deleteTarget?.name}"</strong> and all its data will be
              permanently removed. This action cannot be undone.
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
              {isPending ? "Deleting…" : "Delete project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
