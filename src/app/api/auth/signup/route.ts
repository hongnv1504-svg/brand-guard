import { NextRequest, NextResponse } from "next/server";
import * as React from "react";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase-server";
import { WelcomeEmail } from "../../../../../emails/welcome";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert a company name to a URL-safe slug. */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-") // non-alnum → hyphen
    .replace(/^-+|-+$/g, "")     // strip leading/trailing hyphens
    .slice(0, 60);                // leave room for suffix
}

/**
 * Ensure the slug satisfies the DB constraint:
 *   ^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$
 * (min 2 chars, starts + ends with alphanumeric)
 */
function normalizeSlug(raw: string): string {
  const stripped = raw.replace(/-+$/, ""); // no trailing hyphens
  if (stripped.length === 0) return "org1";
  if (stripped.length === 1) return stripped + "1";
  return stripped;
}

/** Return a slug that doesn't already exist in the organizations table. */
async function uniqueSlug(
  admin: ReturnType<typeof createAdminClient>,
  companyName: string
): Promise<string> {
  const base = normalizeSlug(slugify(companyName));

  const { data: existing } = await admin
    .from("organizations")
    .select("id")
    .eq("slug", base)
    .maybeSingle();

  if (!existing) return base;

  // Try numeric suffixes: acme-corp-2, acme-corp-3 …
  for (let i = 2; i <= 99; i++) {
    const candidate = `${base.slice(0, 58)}-${i}`;
    const { data } = await admin
      .from("organizations")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    if (!data) return candidate;
  }

  // Fallback: 5-char random suffix
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base.slice(0, 57)}-${rand}`;
}

/** Resolve the public base URL of the app. */
function appBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3001";
}

// ---------------------------------------------------------------------------
// Request / response shapes
// ---------------------------------------------------------------------------

interface SignupBody {
  email: string;
  password: string;
  companyName: string;
  /** Optional — stored in the public.users profile row */
  fullName?: string;
}

interface SuccessResponse {
  success: true;
  message: string;
}

interface ErrorResponse {
  error: string;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(
  req: NextRequest
): Promise<NextResponse<SuccessResponse | ErrorResponse>> {
  // Track created resources for rollback on partial failure
  let orgId: string | null = null;
  let authUserId: string | null = null;

  const admin = createAdminClient();

  try {
    // ── 1. Parse & validate body ────────────────────────────────────────────
    let body: SignupBody;
    try {
      body = (await req.json()) as SignupBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid request body — expected JSON." },
        { status: 400 }
      );
    }

    const { email, password, companyName, fullName } = body;

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const cleanCompany = (companyName ?? "").trim();
    if (!cleanCompany) {
      return NextResponse.json(
        { error: "Company name is required." },
        { status: 400 }
      );
    }
    if (cleanCompany.length > 120) {
      return NextResponse.json(
        { error: "Company name must be 120 characters or less." },
        { status: 400 }
      );
    }

    const cleanFullName = typeof fullName === "string" ? fullName.trim() : null;

    // ── 2. Create organization ──────────────────────────────────────────────
    // NOTE: plan_tier enum has 'free' | 'pro' | 'enterprise'.
    // The quota row default plan is 'free' — the starter tier.
    // The quota row itself is created automatically by the DB trigger
    // trg_create_org_quota, so no manual insert is needed here.
    const slug = await uniqueSlug(admin, cleanCompany);

    const { data: org, error: orgError } = await admin
      .from("organizations")
      .insert({ name: cleanCompany, slug })
      .select("id")
      .single();

    if (orgError || !org) {
      console.error("[signup] org creation failed:", orgError);
      return NextResponse.json(
        { error: "Failed to create organisation. Please try again." },
        { status: 500 }
      );
    }
    orgId = org.id;

    // ── 3. Create Supabase Auth user ────────────────────────────────────────
    // We use the admin API so the org record and user record can be created
    // atomically server-side, before any session cookie is issued.
    //
    // email_confirm: true — pre-confirms the email because the Admin API does
    // NOT auto-send Supabase's own confirmation email. Our branded welcome
    // email below replaces that touchpoint.
    //
    // To require email verification instead:
    //   1. Set email_confirm: false here.
    //   2. Call admin.auth.admin.generateLink({ type: 'signup', email, password })
    //      to obtain a confirmation URL and embed it in the welcome email.
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: cleanFullName ? { full_name: cleanFullName } : undefined,
    });

    if (authError || !authData.user) {
      // Rollback: org + quota (cascade)
      await admin.from("organizations").delete().eq("id", orgId);
      orgId = null;

      const msg = authError?.message ?? "";
      if (
        msg.toLowerCase().includes("already registered") ||
        msg.toLowerCase().includes("already exists")
      ) {
        return NextResponse.json(
          { error: "An account with this email already exists. Try signing in instead." },
          { status: 409 }
        );
      }
      console.error("[signup] auth user creation failed:", authError);
      return NextResponse.json(
        { error: msg || "Failed to create account. Please try again." },
        { status: 500 }
      );
    }
    authUserId = authData.user.id;

    // ── 4. Create public user profile (role: owner) ─────────────────────────
    const { error: userError } = await admin.from("users").insert({
      id: authUserId,
      organization_id: orgId,
      role: "owner",
      full_name: cleanFullName || null,
    });

    if (userError) {
      // Rollback: auth user + org + quota (cascade)
      await admin.auth.admin.deleteUser(authUserId);
      await admin.from("organizations").delete().eq("id", orgId);
      authUserId = null;
      orgId = null;

      console.error("[signup] user profile creation failed:", userError);
      return NextResponse.json(
        { error: "Failed to create user profile. Please try again." },
        { status: 500 }
      );
    }

    // ── 5. Send welcome email (best-effort — never fails the signup) ────────
    const loginUrl = `${appBaseUrl()}/auth/login`;
    await sendWelcomeEmail({ email, companyName: cleanCompany, loginUrl });

    // ── 6. Return success ───────────────────────────────────────────────────
    return NextResponse.json(
      { success: true, message: "Account created. You can now sign in." },
      { status: 201 }
    );
  } catch (err) {
    console.error("[signup] unexpected error:", err);

    // Best-effort rollback on any unhandled exception
    try {
      if (authUserId) await admin.auth.admin.deleteUser(authUserId);
      if (orgId) await admin.from("organizations").delete().eq("id", orgId);
    } catch (rollbackErr) {
      console.error("[signup] rollback failed:", rollbackErr);
    }

    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// Email helper
// ---------------------------------------------------------------------------

async function sendWelcomeEmail(opts: {
  email: string;
  companyName: string;
  loginUrl: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[signup] RESEND_API_KEY not set — skipping welcome email");
    return;
  }

  try {
    const resend = new Resend(apiKey);
    const from =
      process.env.EMAIL_FROM ?? "BrandGuard <hello@brandguard.app>";

    const { error } = await resend.emails.send({
      from,
      to: opts.email,
      subject: `Welcome to BrandGuard — ${opts.companyName} is ready`,
      react: React.createElement(WelcomeEmail, {
        companyName: opts.companyName,
        email: opts.email,
        verifyUrl: opts.loginUrl,
      }),
    });

    if (error) {
      console.error("[signup] Resend returned error:", error);
    }
  } catch (err) {
    console.error("[signup] welcome email failed (non-fatal):", err);
  }
}
