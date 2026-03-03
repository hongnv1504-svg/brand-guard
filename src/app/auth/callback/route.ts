/**
 * Supabase Auth callback handler.
 *
 * Supabase redirects here with ?code=... after:
 *   - Email address verification (new sign-up)
 *   - Password reset link click
 *   - OAuth provider redirect (if added later)
 *
 * We exchange the one-time code for a session, then forward the user
 * to the `next` destination (defaulting to /app).
 */
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/app";

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Use an absolute URL so the browser flushes the newly-set cookies
      // before hitting the destination page.
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Code missing or exchange failed — send to login with an error message
  return NextResponse.redirect(
    `${origin}/auth/login?error=${encodeURIComponent(
      "Email confirmation failed. Please try signing in again."
    )}`
  );
}
