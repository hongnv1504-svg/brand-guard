import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertTriangle, Calendar, Hash, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ProjectActions,
  type ProjectForActions,
} from "@/components/projects/ProjectActions";
import ProjectChecksSection, {
  topViolationCategory,
  type CheckRow,
} from "@/components/projects/ProjectChecksSection";

export const dynamic = "force-dynamic";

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
// Page
// ---------------------------------------------------------------------------

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  // ── Fetch project (RLS ensures it belongs to this org) ────────────────────
  const { data: project } = await supabase
    .from("projects")
    .select("id, name, description, status, created_by, organization_id, created_at, updated_at")
    .eq("id", id)
    .single();

  if (!project) notFound();

  // ── Current user role ─────────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  const canManage =
    profile?.role === "owner" ||
    profile?.role === "admin" ||
    project.created_by === user.id;

  // ── Compliance checks for this project (include violations for stats) ──────
  const { data: checks } = await supabase
    .from("compliance_checks")
    .select(
      `id, file_name, status, score, violations, created_at,
       brand_guidelines ( name )`
    )
    .eq("project_id", id)
    .order("created_at", { ascending: false })
    .limit(50);

  const checksRows = (checks ?? []) as CheckRow[];

  // ── Computed stats ─────────────────────────────────────────────────────────
  const completedChecks = checksRows.filter((c) => c.status === "completed");

  const avgScore =
    completedChecks.length > 0
      ? completedChecks.reduce((acc, c) => acc + (c.score ?? 0), 0) /
        completedChecks.length
      : null;

  const topViolation = topViolationCategory(completedChecks);

  const projectForActions: ProjectForActions = {
    id:          project.id,
    name:        project.name,
    description: project.description,
    status:      project.status as "active" | "archived",
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-2 text-slate-500"
        >
          <Link href="/dashboard/projects">
            <ArrowLeft className="mr-1.5 size-4" />
            Projects
          </Link>
        </Button>
        <span>/</span>
        <span className="truncate text-slate-900 font-medium">{project.name}</span>
      </div>

      {/* Project header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-semibold text-slate-900">
              {project.name}
            </h1>
            <Badge
              className={
                project.status === "active"
                  ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-100"
              }
            >
              {project.status}
            </Badge>
          </div>
          {project.description && (
            <p className="text-sm text-slate-500 max-w-lg">
              {project.description}
            </p>
          )}
        </div>

        {/* Edit / Delete buttons */}
        <ProjectActions project={projectForActions} canManage={canManage} />
      </div>

      {/* Stats row — 4 cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total checks */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Total checks
            </CardTitle>
            <Hash className="size-4 text-slate-300" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {checksRows.length}
            </p>
            {completedChecks.length > 0 && (
              <p className="mt-1 text-xs text-slate-400">
                {completedChecks.length} completed
              </p>
            )}
          </CardContent>
        </Card>

        {/* Average score */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Average score
            </CardTitle>
            <TrendingUp className="size-4 text-slate-300" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {avgScore !== null ? `${Math.round(avgScore)}%` : "—"}
            </p>
            {completedChecks.length > 0 && (
              <p className="mt-1 text-xs text-slate-400">
                Across {completedChecks.length} check{completedChecks.length !== 1 ? "s" : ""}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Top violation category */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Top violation
            </CardTitle>
            <AlertTriangle className="size-4 text-slate-300" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {topViolation ?? "—"}
            </p>
            {topViolation && (
              <p className="mt-1 text-xs text-slate-400">Most common category</p>
            )}
          </CardContent>
        </Card>

        {/* Created */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Created
            </CardTitle>
            <Calendar className="size-4 text-slate-300" />
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold text-slate-900">
              {formatDate(project.created_at)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Updated {formatDate(project.updated_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Client component: trend chart + filters + enhanced table */}
      <ProjectChecksSection checks={checksRows} projectId={project.id} />
    </div>
  );
}
