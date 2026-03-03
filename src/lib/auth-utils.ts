/**
 * Client-safe auth utilities — no Supabase imports, no next/headers.
 * Safe to import in both Client Components and Server Components.
 */

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

/**
 * Build the absolute URL for Supabase email-based auth callbacks.
 * Used when calling resetPasswordForEmail() or signUp() with a redirectTo.
 *
 * Resolution order:
 *   1. NEXT_PUBLIC_SITE_URL  (set this in production)
 *   2. VERCEL_URL            (auto-set by Vercel deployments)
 *   3. http://localhost:3001 (local dev fallback)
 *
 * @param next  Optional path to redirect to after the callback completes.
 *              Example: "/auth/reset-password?mode=update"
 */
export function getAuthCallbackUrl(next?: string): string {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3001");

  const url = new URL("/auth/callback", base);
  if (next) url.searchParams.set("next", next);
  return url.toString();
}
