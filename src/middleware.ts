import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that require a valid session
const PROTECTED_PREFIXES = ["/app", "/dashboard"];

// Auth routes to bounce away from if the user is already signed in
const AUTH_ONLY_ROUTES = ["/auth/login", "/auth/signup"];

export async function middleware(request: NextRequest) {
  // Start with a plain pass-through response.
  // Supabase SSR will mutate this to set refreshed session cookies.
  let response = NextResponse.next({ request });

  // Guard: if Supabase credentials are not configured (e.g. placeholder values
  // in .env.local during local dev before a project is created), skip auth
  // entirely so the rest of the app still loads without crashing.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!supabaseUrl.startsWith("http") || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Supabase writes refreshed tokens to both the request (for downstream
          // server code in this same request) and the response (sent to browser).
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Always call getUser() — this refreshes the session cookie if it is close
  // to expiring, keeping users logged in across long-lived sessions.
  // getUser() validates the JWT with the Supabase server (more secure than getSession).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // ── Redirect unauthenticated users away from protected routes ──────────────
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (!user && isProtected) {
    const loginUrl = new URL("/auth/login", request.url);
    // Preserve the original destination so we can redirect back after login
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Redirect authenticated users away from login / signup ──────────────────
  const isAuthOnly = AUTH_ONLY_ROUTES.some((r) => pathname.startsWith(r));
  if (user && isAuthOnly) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     *   - _next/static  (Next.js static assets)
     *   - _next/image   (Next.js image optimisation)
     *   - favicon.ico
     *   - api/          (Route Handlers — they handle their own auth)
     *   - public assets with extensions (.png, .svg, etc.)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
