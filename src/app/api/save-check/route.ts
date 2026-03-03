import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import type { Json } from "@/types/database";

export const dynamic = "force-dynamic";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SaveCheckBody {
  project_id:      string;
  file_name?:      string;
  score:           number;
  violations:      unknown;
  compliant_items: unknown;
  suggestions:     unknown;
}

// ── POST /api/save-check ──────────────────────────────────────────────────────
// Persists a completed compliance check result to the `compliance_checks` table.
// Called client-side after a successful /api/run-compliance response.
// Auth: required.  RLS: user must belong to the org that owns the project.

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── 1. Auth ────────────────────────────────────────────────────────────────
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── 2. Parse body ──────────────────────────────────────────────────────────
  let body: SaveCheckBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { project_id, file_name, score, violations, compliant_items, suggestions } = body;

  if (!project_id) {
    return NextResponse.json({ error: "project_id is required" }, { status: 400 });
  }

  if (typeof score !== "number" || score < 0 || score > 100) {
    return NextResponse.json({ error: "score must be a number between 0 and 100" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();

  // ── 3. Resolve org — RLS will validate project ownership automatically ─────
  const { data: profile, error: profileErr } = await supabase
    .from("users")
    .select("organization_id")
    .eq("id", user.id)
    .single();

  if (profileErr || !profile) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const organization_id = profile.organization_id;

  // ── 4. Verify project exists and belongs to this org ──────────────────────
  // We do an explicit check rather than relying purely on RLS for the insert
  // so we can return a proper 404 vs. 403 to the client.
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", project_id)
    .eq("organization_id", organization_id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // ── 5. Insert compliance check ────────────────────────────────────────────
  const { data: check, error: insertErr } = await supabase
    .from("compliance_checks")
    .insert({
      organization_id,
      project_id,
      checked_by:      user.id,
      file_name:       file_name ?? null,
      score,
      status:          "completed" as const,
      violations:      (violations ?? []) as Json,
      compliant_items: (compliant_items ?? []) as Json,
      suggestions:     (suggestions ?? []) as Json,
    })
    .select("id, project_id")
    .single();

  if (insertErr || !check) {
    console.error("[save-check] Insert error:", insertErr?.message);
    // RLS violation (42501) → 403
    if (insertErr?.code === "42501") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to save check" }, { status: 500 });
  }

  // ── 6. Increment org quota checks_used (best-effort — fetch + increment) ───
  // Not perfectly atomic, but quota is a soft limit.
  try {
    const { data: quota } = await supabase
      .from("organization_quotas")
      .select("checks_used")
      .eq("organization_id", organization_id)
      .single();

    if (quota) {
      await supabase
        .from("organization_quotas")
        .update({ checks_used: (quota.checks_used ?? 0) + 1 })
        .eq("organization_id", organization_id);
    }
  } catch {
    // Non-fatal — quota tracking failure must not block the response
    console.warn("[save-check] Quota increment failed (non-fatal)");
  }

  // ── 7. Success ─────────────────────────────────────────────────────────────
  return NextResponse.json({
    success:    true,
    id:         check.id,
    project_id: check.project_id,
  });
}
