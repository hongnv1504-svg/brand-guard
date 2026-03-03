import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import ComplianceChecker from "@/components/ComplianceChecker";

export const dynamic = "force-dynamic";

export default async function CheckPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const { projectId } = await searchParams;
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  // ── Fetch the user's org ───────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from("users")
    .select("organization_id")
    .eq("id", user.id)
    .single();

  // ── Fetch active projects for this org ────────────────────────────────────
  const projects: { id: string; name: string }[] = [];

  if (profile?.organization_id) {
    const { data: projectRows } = await supabase
      .from("projects")
      .select("id, name")
      .eq("organization_id", profile.organization_id)
      .eq("status", "active")
      .order("name");

    if (projectRows) {
      projects.push(...projectRows);
    }
  }

  return (
    <ComplianceChecker
      projects={projects}
      initialProjectId={projectId}
    />
  );
}
