import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "BrandGuard",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand logo */}
        <Link
          href="/"
          className="flex items-center justify-center gap-2.5 mb-8 group"
        >
          <div className="w-9 h-9 bg-[#1338E8] rounded-xl flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-semibold text-slate-900 tracking-tight group-hover:text-slate-700 transition-colors">
            BrandGuard
          </span>
        </Link>

        {children}

        <p className="text-center text-xs text-slate-400 mt-6">
          &copy; {new Date().getFullYear()} BrandGuard. All rights reserved.
        </p>
      </div>
    </div>
  );
}
