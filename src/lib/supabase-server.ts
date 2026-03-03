// SERVER-ONLY — never import this file in Client Components ("use client").
// It statically imports next/headers which is forbidden in the browser bundle.
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

// ---------------------------------------------------------------------------
// Environment variable validation
// ---------------------------------------------------------------------------

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_URL");
  if (!anonKey) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_ANON_KEY");

  return { url, anonKey };
}

// ---------------------------------------------------------------------------
// Server-side client (anon key, respects RLS)
// Use inside Server Components, Route Handlers, and Server Actions
// ---------------------------------------------------------------------------

export async function createServerSupabaseClient() {
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // setAll is called from Server Components where setting cookies
          // is not allowed — safe to ignore, middleware handles refresh.
        }
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Admin client (service role key, BYPASSES RLS)
// Only use server-side for privileged operations (webhooks, cron jobs, etc.)
// NEVER expose to the browser.
// ---------------------------------------------------------------------------

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_URL");
  if (!serviceRoleKey)
    throw new Error("Missing env: SUPABASE_SERVICE_ROLE_KEY");

  return createSupabaseAdminClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
