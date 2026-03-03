import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { redirect } from "next/navigation";
import {
  NewProjectForm,
  type GuidelineOption,
} from "@/components/projects/NewProjectForm";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  // Only owners and admins may create projects (mirror the API route's RLS)
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role === "member") {
    redirect("/dashboard/projects");
  }

  // Fetch active guidelines for the select dropdown
  const { data: guidelinesRaw } = await supabase
    .from("brand_guidelines")
    .select("id, name")
    .eq("status", "active")
    .order("name", { ascending: true });

  const guidelines: GuidelineOption[] = (guidelinesRaw ?? []).map((g) => ({
    id: g.id,
    name: g.name,
  }));

  return <NewProjectForm guidelines={guidelines} />;
}
