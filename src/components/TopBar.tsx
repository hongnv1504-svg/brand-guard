"use client";

import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/UserMenu";
import type { UserProfile } from "@/types/dashboard";

// ---------------------------------------------------------------------------
// Page title derivation
// ---------------------------------------------------------------------------

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/projects": "Projects",
  "/dashboard/guidelines": "Guidelines",
  "/dashboard/team": "Team",
  "/dashboard/settings": "Settings",
};

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  // Match longest prefix (e.g. /dashboard/projects/123 → "Projects")
  const match = Object.keys(PAGE_TITLES)
    .filter((k) => k !== "/dashboard" && pathname.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_TITLES[match] : "BrandGuard";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface TopBarProps {
  user: UserProfile;
  onMenuClick: () => void;
}

export function TopBar({ user, onMenuClick }: TopBarProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      {/* Left: hamburger (mobile) + page title */}
      <div className="flex items-center gap-3">
        {/* Hamburger — visible only below lg breakpoint */}
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 lg:hidden"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" />
        </Button>

        <h1 className="text-base font-semibold text-slate-900">{pageTitle}</h1>
      </div>

      {/* Right: user menu */}
      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center gap-2 mr-1">
          <span className="text-sm text-slate-500 truncate max-w-[160px]">
            {user.orgName}
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-xs font-medium capitalize text-slate-500">
            {user.role}
          </span>
        </div>
        <UserMenu user={user} />
      </div>
    </header>
  );
}
