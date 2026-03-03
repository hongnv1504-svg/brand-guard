import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { getUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// PATCH /api/projects/[id] — update name, description, or status
// Body: { name?: string; description?: string; status?: 'active'|'archived' }
// ---------------------------------------------------------------------------
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Project ID is required." }, { status: 400 });
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { name, description, status } = body;

    // Build update payload — only include defined fields
    const updates: Record<string, unknown> = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json(
          { error: "Project name cannot be empty." },
          { status: 400 }
        );
      }
      if (name.trim().length > 200) {
        return NextResponse.json(
          { error: "Project name must be 200 characters or less." },
          { status: 400 }
        );
      }
      updates.name = name.trim();
    }

    if (description !== undefined) {
      updates.description =
        typeof description === "string" && description.trim()
          ? description.trim()
          : null;
    }

    if (status !== undefined) {
      if (status !== "active" && status !== "archived") {
        return NextResponse.json(
          { error: "Status must be 'active' or 'archived'." },
          { status: 400 }
        );
      }
      updates.status = status;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No fields to update." },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    const { data: project, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "42501") {
        return NextResponse.json(
          { error: "You don't have permission to edit this project." },
          { status: 403 }
        );
      }
      if (error.code === "PGRST116") {
        // no rows returned — project not found in this org
        return NextResponse.json(
          { error: "Project not found." },
          { status: 404 }
        );
      }
      console.error("[api/projects/[id] PATCH]", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ project });
  } catch (err) {
    console.error("[api/projects/[id] PATCH] unexpected:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/projects/[id] — permanently delete a project
// RLS: only owners and admins may delete
// ---------------------------------------------------------------------------
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Project ID is required." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    // Verify project exists in this org before attempting delete
    const { data: existing, error: fetchError } = await supabase
      .from("projects")
      .select("id, name")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const { error: deleteError } = await supabase
      .from("projects")
      .delete()
      .eq("id", id);

    if (deleteError) {
      if (deleteError.code === "42501") {
        return NextResponse.json(
          { error: "Only admins and owners can delete projects." },
          { status: 403 }
        );
      }
      console.error("[api/projects/[id] DELETE]", deleteError);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/projects/[id] DELETE] unexpected:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
