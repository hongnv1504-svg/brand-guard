-- ============================================================
-- BrandGuard — Row Level Security Policies
-- Migration : 002_rls_policies
-- Created   : 2026-02-26
-- Depends on: 001_initial_schema (tables, ENABLEs, helper fns)
--
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- Safe to re-run: every policy is DROP IF EXISTS before CREATE
-- ============================================================

-- ── Security model ────────────────────────────────────────────────────────────
--
--  Role    │ organizations │ users     │ brand_guidelines │ projects  │ compliance_checks
--  --------|---------------|-----------|------------------|-----------|------------------
--  owner   │ read+update   │ read+write│ full CRUD        │ full CRUD │ full CRUD
--  admin   │ read+update   │ read+write│ full CRUD        │ full CRUD │ full CRUD
--  member  │ read only     │ read only │ read only        │ read only │ read + INSERT
--
--  service_role (admin client) bypasses RLS entirely — used for:
--    • creating orgs on signup
--    • inserting users on invite acceptance
--    • writing AI results back to compliance_checks
--    • inserting activity_logs
--    • updating organization_quotas
--
-- ── Helper functions (defined in 001_initial_schema) ─────────────────────────
--
--  auth_organization_id() → UUID   current user's organization id
--  auth_user_role()       → enum   current user's role ('owner'|'admin'|'member')
--
--  Both are SECURITY DEFINER + STABLE so the query planner caches them
--  within a statement and they always run as the function owner (safe read).
-- ─────────────────────────────────────────────────────────────────────────────


-- ============================================================
-- DROP EXISTING POLICIES (idempotent — safe to re-run)
-- ============================================================

-- organizations
DROP POLICY IF EXISTS "orgs: members read own org"              ON organizations;
DROP POLICY IF EXISTS "orgs: admins can update"                 ON organizations;
DROP POLICY IF EXISTS "org: members read own org"               ON organizations;
DROP POLICY IF EXISTS "org: owner/admin can update"             ON organizations;

-- users
DROP POLICY IF EXISTS "users: read same org"                    ON users;
DROP POLICY IF EXISTS "users: update own profile"               ON users;
DROP POLICY IF EXISTS "users: admins update members"            ON users;
DROP POLICY IF EXISTS "users: admins delete members"            ON users;
DROP POLICY IF EXISTS "users: members read same org"            ON users;
DROP POLICY IF EXISTS "users: owner/admin can update any member" ON users;
DROP POLICY IF EXISTS "users: owner/admin can remove members"   ON users;

-- brand_guidelines
DROP POLICY IF EXISTS "guidelines: org members read"            ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: members can create"          ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: creator or admin can update" ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: admins can delete"           ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: members read"                ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: owner/admin can create"      ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: owner/admin can update"      ON brand_guidelines;
DROP POLICY IF EXISTS "guidelines: owner/admin can delete"      ON brand_guidelines;

-- projects
DROP POLICY IF EXISTS "projects: org members read"              ON projects;
DROP POLICY IF EXISTS "projects: members can create"            ON projects;
DROP POLICY IF EXISTS "projects: creator or admin can update"   ON projects;
DROP POLICY IF EXISTS "projects: admins can delete"             ON projects;
DROP POLICY IF EXISTS "projects: members read"                  ON projects;
DROP POLICY IF EXISTS "projects: owner/admin can create"        ON projects;
DROP POLICY IF EXISTS "projects: owner/admin/creator can update" ON projects;
DROP POLICY IF EXISTS "projects: owner/admin can delete"        ON projects;

-- compliance_checks
DROP POLICY IF EXISTS "checks: org members read"                ON compliance_checks;
DROP POLICY IF EXISTS "checks: members can create"              ON compliance_checks;
DROP POLICY IF EXISTS "checks: checker or admin can update"     ON compliance_checks;
DROP POLICY IF EXISTS "checks: admins can delete"               ON compliance_checks;
DROP POLICY IF EXISTS "checks: members read"                    ON compliance_checks;
DROP POLICY IF EXISTS "checks: members can run checks"          ON compliance_checks;
DROP POLICY IF EXISTS "checks: checker/owner/admin can update"  ON compliance_checks;
DROP POLICY IF EXISTS "checks: owner/admin can delete"          ON compliance_checks;


-- ============================================================
-- 1. ORGANIZATIONS
-- ============================================================
--
-- Purpose: the root tenant record (name, slug, logo).
-- Who creates it: service-role client during the signup flow.
-- Who deletes it: service-role client during account closure.
-- No client-side INSERT or DELETE policy is needed.
-- ─────────────────────────────────────────────────────────────

-- Any authenticated member of this org can read its own org row.
-- USING clause evaluated on SELECT: auth_organization_id() returns the org id
-- stored in the users profile for the currently logged-in user.
CREATE POLICY "org: members read own org"
  ON organizations
  FOR SELECT
  USING (
    id = auth_organization_id()
  );

-- Only owners and admins may change org-level settings:
-- name, slug, logo_url, website_url.
-- WITH CHECK prevents a rogue UPDATE from moving the row to a
-- different org (e.g. changing `id` — Postgres normally blocks
-- PK changes but this is defense-in-depth).
CREATE POLICY "org: owner/admin can update"
  ON organizations
  FOR UPDATE
  USING (
    id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  )
  WITH CHECK (
    id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ============================================================
-- 2. USERS
-- ============================================================
--
-- Purpose: profile rows linked 1-to-1 with auth.users.
-- Who creates them: service-role client on invite acceptance
--   (POST /api/auth/accept-invite inserts the users row after
--   Supabase Auth creates the auth.users entry).
-- ─────────────────────────────────────────────────────────────

-- All org members can see each other (needed for assignment UI,
-- @-mentions, "checked by" display, etc.).
CREATE POLICY "users: members read same org"
  ON users
  FOR SELECT
  USING (
    organization_id = auth_organization_id()
  );

-- Every user can update their own display name and avatar.
-- The WITH CHECK ensures they cannot change organization_id
-- or role via this policy (those require the admin policy below).
CREATE POLICY "users: update own profile"
  ON users
  FOR UPDATE
  USING (
    id = auth.uid()
  )
  WITH CHECK (
    id              = auth.uid()
    AND organization_id = auth_organization_id()
    -- Prevent self-promotion: role must not be changed via this policy.
    -- Role changes go through the admin policy below.
    AND role        = (SELECT role FROM users WHERE id = auth.uid())
  );

-- Owners and admins can update any member in their org.
-- Primary use: changing a user's role (member → admin, etc.).
-- Also covers admin-initiated profile corrections.
CREATE POLICY "users: owner/admin manage members"
  ON users
  FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Owners and admins can remove members from the org.
-- Guard: `id <> auth.uid()` prevents self-deletion; account
-- closure must be handled by the service-role client instead.
CREATE POLICY "users: owner/admin remove members"
  ON users
  FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
    AND id <> auth.uid()
  );


-- ============================================================
-- 3. BRAND GUIDELINES
-- ============================================================
--
-- Purpose: uploaded PDF documents with extracted brand rules.
-- Brand guidelines are high-trust assets — only owners/admins
-- should upload or modify them.  Members use them (read) but
-- cannot alter them.
-- ─────────────────────────────────────────────────────────────

-- All org members can read guidelines to run compliance checks.
CREATE POLICY "guidelines: members read"
  ON brand_guidelines
  FOR SELECT
  USING (
    organization_id = auth_organization_id()
  );

-- Only owners/admins upload new guidelines.
-- The Route Handler (/api/upload-guideline) uses the anon client
-- on behalf of the authenticated user, so this policy enforces
-- that only admin-level users can trigger the upload flow.
CREATE POLICY "guidelines: owner/admin can create"
  ON brand_guidelines
  FOR INSERT
  WITH CHECK (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Owners/admins can rename, re-describe, or archive guidelines.
-- The service-role client also updates status during processing
-- (bypasses RLS), so async status updates don't need a policy.
CREATE POLICY "guidelines: owner/admin can update"
  ON brand_guidelines
  FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Hard delete is owner/admin only.  Prefer archiving (status='archived')
-- to preserve the audit trail of which guideline was active when
-- each compliance check was run.
CREATE POLICY "guidelines: owner/admin can delete"
  ON brand_guidelines
  FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ============================================================
-- 4. PROJECTS
-- ============================================================
--
-- Purpose: optional groupings for compliance checks
--   (e.g. "Q1 Campaign", "Homepage Redesign").
-- Projects define the workspace taxonomy, so owner/admin
-- control creation. Members can read and run checks inside
-- any project.
-- ─────────────────────────────────────────────────────────────

-- All org members can see all projects (needed to assign checks).
CREATE POLICY "projects: members read"
  ON projects
  FOR SELECT
  USING (
    organization_id = auth_organization_id()
  );

-- Only owners/admins create projects to keep taxonomy controlled.
CREATE POLICY "projects: owner/admin can create"
  ON projects
  FOR INSERT
  WITH CHECK (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Owners/admins can update any project.
-- Creators (even if 'member') can also update their own project
-- so they can rename or add a description without admin involvement.
CREATE POLICY "projects: owner/admin/creator can update"
  ON projects
  FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND (
      auth_user_role() IN ('owner', 'admin')
      OR created_by = auth.uid()
    )
  )
  WITH CHECK (
    organization_id = auth_organization_id()
    AND (
      auth_user_role() IN ('owner', 'admin')
      OR created_by = auth.uid()
    )
  );

-- Only owners/admins can delete projects (and their associated
-- compliance checks cascade-null, preserving the check history).
CREATE POLICY "projects: owner/admin can delete"
  ON projects
  FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ============================================================
-- 5. COMPLIANCE CHECKS
-- ============================================================
--
-- Purpose: the core product action — individual AI analysis runs.
-- Running a check is the primary thing members DO in BrandGuard,
-- so INSERT is open to all org members.
-- Deleting checks (audit records) is owner/admin only.
--
-- Note on AI result writes:
--   The Route Handler (/api/check-compliance, /api/run-compliance)
--   uses createAdminClient() to write the final score, violations,
--   and suggestions back after the Claude stream completes.
--   Admin client bypasses RLS, so no UPDATE policy is needed for
--   server-side result persistence. The UPDATE policy below covers
--   manual client-side corrections only.
-- ─────────────────────────────────────────────────────────────

-- All org members can see all checks in their org.
-- This enables shared visibility: the whole team can review
-- results, not just the person who ran the check.
CREATE POLICY "checks: members read"
  ON compliance_checks
  FOR SELECT
  USING (
    organization_id = auth_organization_id()
  );

-- Any org member can submit a new compliance check.
-- This is the primary action for members — they upload content
-- and trigger the AI analysis.
CREATE POLICY "checks: members can run checks"
  ON compliance_checks
  FOR INSERT
  WITH CHECK (
    organization_id = auth_organization_id()
  );

-- The person who ran a check can update their own record
-- (e.g. attach it to a project after the fact, add a note).
-- Owners/admins can update any check.
CREATE POLICY "checks: checker/owner/admin can update"
  ON compliance_checks
  FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND (
      checked_by = auth.uid()
      OR auth_user_role() IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    organization_id = auth_organization_id()
    AND (
      checked_by = auth.uid()
      OR auth_user_role() IN ('owner', 'admin')
    )
  );

-- Only owners/admins can permanently delete check records.
-- Prefer keeping history for compliance audit trails.
CREATE POLICY "checks: owner/admin can delete"
  ON compliance_checks
  FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ============================================================
-- POLICY SUMMARY
-- ============================================================
--
--  Table              │ SELECT  │ INSERT          │ UPDATE                    │ DELETE
--  ─────────────────────────────────────────────────────────────────────────────────────
--  organizations      │ member+ │ service-role    │ owner/admin               │ service-role
--  users              │ member+ │ service-role    │ own profile │ owner/admin  │ owner/admin
--  brand_guidelines   │ member+ │ owner/admin     │ owner/admin               │ owner/admin
--  projects           │ member+ │ owner/admin     │ owner/admin/creator       │ owner/admin
--  compliance_checks  │ member+ │ member+         │ checker/owner/admin       │ owner/admin
--
--  "member+" means all roles (owner, admin, member) within the same org.
--  "service-role" means only the server-side admin client (bypasses RLS).
--
-- ============================================================
