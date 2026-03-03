/**
 * Server-side auth utilities for BrandGuard.
 *
 * All functions use createServerSupabaseClient.
 * Do NOT import this file in Client Components ("use client").
 */
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

// Re-export for callers that import auth utilities from a single place.
// Client Components should import directly from "@/lib/auth-utils" to avoid
// pulling supabase-server.ts (and next/headers) into the client bundle.
export { getAuthCallbackUrl } from "@/lib/auth-utils";

// ---------------------------------------------------------------------------
// Session & user
// ---------------------------------------------------------------------------

/**
 * Get the current user, verified against the Supabase server.
 * Prefer this over getSession() for security-critical checks — getUser()
 * validates the JWT with the Supabase Auth server, not just the cookie.
 *
 * Returns null if unauthenticated or on any error.
 */
export async function getUser(): Promise<User | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) return null;
    return user;
  } catch {
    return null;
  }
}

/**
 * Get the current session from the cookie store.
 * Faster than getUser() but does NOT re-validate with the server.
 * Use only when performance matters and security-critical check is not needed.
 */
export async function getSession() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

/**
 * Require an authenticated user. Redirects to /auth/login if not found.
 * Use in Server Components and Route Handlers that need auth.
 *
 * @example
 *   const user = await requireUser();
 *   // user is guaranteed non-null below this line
 */
export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/auth/login");
  return user;
}

