import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { getUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// GET /api/projects — list all active projects for the authenticated org
// ---------------------------------------------------------------------------
export async function GET(_req: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createServerSupabaseClient();

    const { data: projects, error } = await supabase
      .from("projects")
      .select("id, name, description, status, created_by, organization_id, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[api/projects GET]", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ projects: projects ?? [] });
  } catch (err) {
    console.error("[api/projects GET] unexpected:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/projects — create a new project
// Body: { name: string; description?: string; guideline_id?: string }
// Note: guideline_id is accepted for UX continuity but the projects table
//       has no FK column for it — associate guidelines at the check level.
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { name, description } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Project name is required." },
        { status: 400 }
      );
    }
    if (name.trim().length > 200) {
      return NextResponse.json(
        { error: "Project name must be 200 characters or less." },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // Resolve the user's organisation (needed for RLS & insert)
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("organization_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "User profile not found." },
        { status: 404 }
      );
    }

    const { data: project, error: insertError } = await supabase
      .from("projects")
      .insert({
        name: name.trim(),
        description:
          typeof description === "string" && description.trim()
            ? description.trim()
            : null,
        organization_id: profile.organization_id,
        created_by: user.id,
        status: "active",
      })
      .select()
      .single();

    if (insertError) {
      // RLS rejection surfaces as a policy violation (42501)
      if (insertError.code === "42501") {
        return NextResponse.json(
          { error: "Only admins and owners can create projects." },
          { status: 403 }
        );
      }
      console.error("[api/projects POST]", insertError);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    console.error("[api/projects POST] unexpected:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
