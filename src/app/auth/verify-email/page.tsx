"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Mail, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { getAuthCallbackUrl } from "@/lib/auth-utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";

  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  async function handleResend() {
    if (!email || cooldown > 0) return;

    setLoading(true);
    const supabase = createClient();

    // Re-trigger signup with same email — Supabase will resend the verification
    // email if the account exists but is unconfirmed.
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: getAuthCallbackUrl("/app"),
      },
    });
    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Verification email sent!");

    // Start cooldown countdown
    let remaining = RESEND_COOLDOWN_SECONDS;
    setCooldown(remaining);
    const timer = setInterval(() => {
      remaining -= 1;
      setCooldown(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 1000);
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardContent className="pt-8 pb-6 flex flex-col items-center text-center gap-5">
        {/* Animated mail icon */}
        <div className="relative">
          <div className="w-16 h-16 bg-[#1338E8]/10 rounded-2xl flex items-center justify-center">
            <Mail className="w-8 h-8 text-[#1338E8]" />
          </div>
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
            <span className="text-white text-xs font-bold">✓</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold text-slate-900">
            Verify your email
          </h2>
          <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
            We sent a verification link to{" "}
            {email ? (
              <span className="font-medium text-slate-700">{email}</span>
            ) : (
              "your email address"
            )}
            . Click the link to activate your account.
          </p>
        </div>

        {/* Checklist */}
        <ul className="text-left w-full space-y-2 bg-slate-50 rounded-lg p-4 border border-slate-100">
          {[
            "Check your inbox and spam folder",
            'Click the "Verify email" link',
            "You'll be signed in automatically",
          ].map((step, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm text-slate-600">
              <span className="mt-0.5 w-5 h-5 rounded-full bg-[#1338E8]/10 text-[#1338E8] flex items-center justify-center text-xs font-semibold flex-shrink-0">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ul>

        <p className="text-xs text-slate-400">
          The link expires in{" "}
          <span className="font-medium text-slate-600">24 hours</span>.
        </p>
      </CardContent>

      <CardFooter className="flex flex-col gap-3 pb-6">
        {/* Resend button */}
        {email && (
          <Button
            variant="outline"
            className="w-full"
            onClick={handleResend}
            disabled={loading || cooldown > 0}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending…
              </>
            ) : cooldown > 0 ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Resend in {cooldown}s
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Resend verification email
              </>
            )}
          </Button>
        )}

        <Link
          href="/auth/login"
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
