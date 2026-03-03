import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
// This file is safe to import in Client Components — it only uses
// createBrowserClient and never touches next/headers.
// For server-side clients (Server Components, Route Handlers, Actions)
// import from "@/lib/supabase-server" instead.

export type { Database } from "@/types/database";
export type { Json } from "@/types/database";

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
// Client-side client (browser)
// Use inside Client Components ("use client")
// ---------------------------------------------------------------------------

export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}
