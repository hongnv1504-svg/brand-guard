import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { DashboardShell } from "@/components/DashboardShell";
import type { UserProfile } from "@/types/dashboard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirect to /auth/login if unauthenticated (belt-and-suspenders over middleware)
  const user = await requireUser();

  const supabase = await createServerSupabaseClient();

  // Fetch public profile
  const { data: profile } = await supabase
    .from("users")
    .select("full_name, avatar_url, role, organization_id")
    .eq("id", user.id)
    .single();

  // Fetch organization name
  const { data: org } = profile?.organization_id
    ? await supabase
        .from("organizations")
        .select("id, name")
        .eq("id", profile.organization_id)
        .single()
    : { data: null };

  const userProfile: UserProfile = {
    id: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    role: (profile?.role as UserProfile["role"]) ?? "member",
    orgName: org?.name ?? "My Organisation",
    orgId: org?.id ?? profile?.organization_id ?? "",
  };

  return <DashboardShell user={userProfile}>{children}</DashboardShell>;
}
