import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import {
  BookOpen,
  CheckCircle2,
  FolderOpen,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardPage() {
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  // Fetch quota for the user's org (via RLS helper)
  const { data: quota } = await supabase
    .from("organization_quotas")
    .select("checks_limit, checks_used, guidelines_limit, guidelines_used, plan")
    .single();

  // Fetch recent compliance checks count
  const { count: checksCount } = await supabase
    .from("compliance_checks")
    .select("id", { count: "exact", head: true })
    .eq("status", "completed");

  // Fetch guidelines count
  const { count: guidelinesCount } = await supabase
    .from("brand_guidelines")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");

  // Fetch projects count
  const { count: projectsCount } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");

  const stats = [
    {
      label: "Compliance Checks",
      value: checksCount ?? 0,
      sub: quota
        ? `${quota.checks_used} / ${quota.checks_limit} this month`
        : null,
      icon: ShieldCheck,
      color: "text-[#1338E8]",
      bg: "bg-[#1338E8]/10",
    },
    {
      label: "Brand Guidelines",
      value: guidelinesCount ?? 0,
      sub: quota
        ? `${quota.guidelines_limit - (quota.guidelines_used ?? 0)} slots remaining`
        : null,
      icon: BookOpen,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Active Projects",
      value: projectsCount ?? 0,
      sub: "Across your organisation",
      icon: FolderOpen,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: "Plan",
      value: quota?.plan
        ? quota.plan.charAt(0).toUpperCase() + quota.plan.slice(1)
        : "Free",
      sub: "Current subscription",
      icon: TrendingUp,
      color: "text-violet-600",
      bg: "bg-violet-50",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[#1338E8]">
            <CheckCircle2 className="size-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Welcome to BrandGuard
            </h2>
            <p className="text-sm text-slate-500">
              Upload brand guidelines and start checking compliance — your
              AI-powered brand co-pilot is ready.
            </p>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="border-slate-200 shadow-none">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">
                {stat.label}
              </CardTitle>
              <div className={`rounded-lg p-2 ${stat.bg}`}>
                <stat.icon className={`size-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
              {stat.sub && (
                <p className="mt-1 text-xs text-slate-400">{stat.sub}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="mb-4 text-sm font-semibold text-slate-700">
          Quick Actions
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "/dashboard/guidelines",
              icon: BookOpen,
              label: "Upload Guidelines",
              desc: "Add a brand guideline PDF",
            },
            {
              href: "/dashboard/projects",
              icon: FolderOpen,
              label: "New Project",
              desc: "Organise your checks",
            },
            {
              href: "/dashboard/guidelines",
              icon: ShieldCheck,
              label: "Run Check",
              desc: "Analyse a design file",
            },
          ].map((action) => (
            <a
              key={action.label}
              href={action.href}
              className="flex items-start gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-[#1338E8]/30 hover:bg-[#1338E8]/5"
            >
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-100">
                <action.icon className="size-4 text-slate-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {action.label}
                </p>
                <p className="text-xs text-slate-500">{action.desc}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
