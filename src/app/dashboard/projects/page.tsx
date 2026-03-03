import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { Button } from "@/components/ui/button";
import { ProjectsTable, type ProjectRow } from "@/components/projects/ProjectsTable";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  // ── Fetch user role (needed to determine canManage) ───────────────────────
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  const canManage =
    profile?.role === "owner" || profile?.role === "admin";

  // ── Fetch all projects for this org (RLS scopes to org automatically) ─────
  const { data: rawProjects } = await supabase
    .from("projects")
    .select(
      "id, name, description, status, created_by, organization_id, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  const projects = rawProjects ?? [];

  // ── Fetch compliance check counts per project ─────────────────────────────
  const projectIds = projects.map((p) => p.id);
  const countMap: Record<string, number> = {};

  if (projectIds.length > 0) {
    const { data: checkRows } = await supabase
      .from("compliance_checks")
      .select("project_id")
      .in("project_id", projectIds);

    (checkRows ?? []).forEach((row) => {
      if (row.project_id) {
        countMap[row.project_id] = (countMap[row.project_id] ?? 0) + 1;
      }
    });
  }

  // Merge counts into project rows
  const projectsWithCounts: ProjectRow[] = projects.map((p) => ({
    ...p,
    status: p.status as "active" | "archived",
    checks_count: countMap[p.id] ?? 0,
  }));

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Organise your compliance checks into projects.
          </p>
        </div>
        {canManage && (
          <Button asChild>
            <Link href="/dashboard/projects/new">
              <Plus className="mr-1.5 size-4" />
              New project
            </Link>
          </Button>
        )}
      </div>

      {/* Projects table */}
      <ProjectsTable projects={projectsWithCounts} canManage={canManage} />
    </div>
  );
}
