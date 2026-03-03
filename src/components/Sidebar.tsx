"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  FolderOpen,
  LayoutDashboard,
  ScanSearch,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Nav definition
// ---------------------------------------------------------------------------

const NAV_ITEMS = [
  { href: "/dashboard",          label: "Dashboard",    icon: LayoutDashboard },
  { href: "/dashboard/projects", label: "Projects",     icon: FolderOpen },
  { href: "/dashboard/check",    label: "Check Design", icon: ScanSearch },
  { href: "/dashboard/guidelines", label: "Guidelines", icon: BookOpen },
  { href: "/dashboard/team",     label: "Team",         icon: Users },
] as const;

const BOTTOM_ITEMS = [
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

function isActive(href: string, pathname: string): boolean {
  // Dashboard home only matches exactly to avoid highlighting all sub-pages
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

// ---------------------------------------------------------------------------
// Nav item sub-component
// ---------------------------------------------------------------------------

interface NavItemProps {
  href: string;
  label: string;
  icon: React.ElementType;
  pathname: string;
  onClick?: () => void;
}

function NavItem({ href, label, icon: Icon, pathname, onClick }: NavItemProps) {
  const active = isActive(href, pathname);

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-[#1338E8]/10 text-[#1338E8]"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      <Icon
        className={cn(
          "size-4 shrink-0",
          active ? "text-[#1338E8]" : "text-slate-400"
        )}
      />
      {label}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

interface SidebarProps {
  orgName: string;
  /** Called when a nav link is clicked — used to close the mobile sheet. */
  onNavClick?: () => void;
}

export function Sidebar({ orgName, onNavClick }: SidebarProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Logo + org header */}
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-4">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#1338E8] shadow-sm">
          <ShieldCheck className="size-4 text-white" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 leading-tight">
            BrandGuard
          </p>
          <p className="truncate text-xs text-slate-500 leading-tight">
            {orgName}
          </p>
        </div>
      </div>

      {/* Main nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Menu
        </p>
        {NAV_ITEMS.map((item) => (
          <NavItem
            key={item.href}
            {...item}
            pathname={pathname}
            onClick={onNavClick}
          />
        ))}
      </nav>

      {/* Bottom nav (Settings) */}
      <div className="border-t border-slate-200 px-3 py-3 space-y-0.5">
        {BOTTOM_ITEMS.map((item) => (
          <NavItem
            key={item.href}
            {...item}
            pathname={pathname}
            onClick={onNavClick}
          />
        ))}
      </div>
    </div>
  );
}
