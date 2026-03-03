-- ============================================================
-- BrandGuard — Initial Schema
-- Migration : 001_initial_schema
-- Created   : 2026-02-26
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- ============================================================

-- ── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('owner', 'admin', 'member');

CREATE TYPE plan_tier AS ENUM ('free', 'pro', 'enterprise');

CREATE TYPE guideline_status AS ENUM ('processing', 'active', 'archived', 'failed');

CREATE TYPE project_status AS ENUM ('active', 'archived');

CREATE TYPE check_status AS ENUM ('pending', 'processing', 'completed', 'failed');

CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'expired', 'cancelled');

CREATE TYPE activity_action AS ENUM (
  'organization.created',
  'organization.updated',
  'user.invited',
  'user.joined',
  'user.role_changed',
  'user.removed',
  'guideline.uploaded',
  'guideline.archived',
  'guideline.deleted',
  'project.created',
  'project.archived',
  'project.deleted',
  'check.created',
  'check.completed',
  'check.failed',
  'quota.reset',
  'plan.upgraded',
  'plan.downgraded'
);


-- ============================================================
-- TABLES
-- ============================================================

-- ── 1. organizations ─────────────────────────────────────────────────────────
-- Root tenant; one org per team/company.
CREATE TABLE organizations (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  slug        TEXT        NOT NULL UNIQUE,
  logo_url    TEXT,
  website_url TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT organizations_name_length CHECK (char_length(name) BETWEEN 1 AND 120),
  CONSTRAINT organizations_slug_format CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$')
);

-- ── 2. users ─────────────────────────────────────────────────────────────────
-- Profile table that extends auth.users (1-to-1).
-- A user belongs to exactly one organization.
CREATE TABLE users (
  id              UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role            user_role   NOT NULL DEFAULT 'member',
  full_name       TEXT,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 3. brand_guidelines ──────────────────────────────────────────────────────
-- Uploaded brand PDF documents with extracted text for AI analysis.
CREATE TABLE brand_guidelines (
  id              UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID             NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT             NOT NULL,
  description     TEXT,
  -- File storage
  file_url        TEXT,
  file_name       TEXT,
  file_size_bytes BIGINT           CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  page_count      INT              CHECK (page_count IS NULL OR page_count > 0),
  extracted_text  TEXT,
  -- Lifecycle
  status          guideline_status NOT NULL DEFAULT 'processing',
  created_by      UUID             REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ      NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ      NOT NULL DEFAULT now(),

  CONSTRAINT brand_guidelines_name_length CHECK (char_length(name) BETWEEN 1 AND 200)
);

-- ── 4. projects ──────────────────────────────────────────────────────────────
-- Optional grouping of compliance checks (e.g. Q1 Campaign, Homepage Redesign).
CREATE TABLE projects (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID           NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT           NOT NULL,
  description     TEXT,
  status          project_status NOT NULL DEFAULT 'active',
  created_by      UUID           REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),

  CONSTRAINT projects_name_length CHECK (char_length(name) BETWEEN 1 AND 200)
);

-- ── 5. compliance_checks ─────────────────────────────────────────────────────
-- A single brand compliance analysis run.
-- violations / compliant_items / suggestions are typed JSONB arrays.
CREATE TABLE compliance_checks (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID         NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id      UUID         REFERENCES projects(id) ON DELETE SET NULL,
  guideline_id    UUID         REFERENCES brand_guidelines(id) ON DELETE SET NULL,
  -- Input material
  file_name       TEXT,
  file_url        TEXT,
  file_size_bytes BIGINT       CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  input_text      TEXT,
  -- Result
  status          check_status NOT NULL DEFAULT 'pending',
  score           NUMERIC(5,2) CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  violations      JSONB        NOT NULL DEFAULT '[]',   -- Violation[]
  compliant_items JSONB        NOT NULL DEFAULT '[]',   -- CompliantItem[]
  suggestions     JSONB        NOT NULL DEFAULT '[]',   -- Suggestion[]
  ai_analysis     JSONB,                                -- raw structured AI output
  error_message   TEXT,
  -- Metadata
  checked_by      UUID         REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ── 6. organization_quotas ───────────────────────────────────────────────────
-- One row per org; tracks plan tier and usage limits.
-- Limit values: -1 = unlimited (enterprise).
CREATE TABLE organization_quotas (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID        NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  plan              plan_tier   NOT NULL DEFAULT 'free',
  -- Compliance checks
  checks_limit      INT         NOT NULL DEFAULT 10,
  checks_used       INT         NOT NULL DEFAULT 0,
  -- Brand guidelines
  guidelines_limit  INT         NOT NULL DEFAULT 3,
  guidelines_used   INT         NOT NULL DEFAULT 0,
  -- Storage (MB)
  storage_limit_mb  INT         NOT NULL DEFAULT 100,
  storage_used_mb   NUMERIC(10,2) NOT NULL DEFAULT 0,
  -- Billing cycle
  period_start      TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', now()),
  period_end        TIMESTAMPTZ NOT NULL DEFAULT (date_trunc('month', now()) + INTERVAL '1 month'),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT quotas_checks_nonneg     CHECK (checks_used >= 0),
  CONSTRAINT quotas_guidelines_nonneg CHECK (guidelines_used >= 0),
  CONSTRAINT quotas_storage_nonneg    CHECK (storage_used_mb >= 0),
  CONSTRAINT quotas_period_order      CHECK (period_end > period_start)
);

-- ── 7. invitations ───────────────────────────────────────────────────────────
-- Pending email invitations to join an organization.
CREATE TABLE invitations (
  id              UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID              NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email           TEXT              NOT NULL,
  role            user_role         NOT NULL DEFAULT 'member',
  token           TEXT              NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by      UUID              REFERENCES users(id) ON DELETE SET NULL,
  status          invitation_status NOT NULL DEFAULT 'pending',
  accepted_at     TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ       NOT NULL DEFAULT (now() + INTERVAL '7 days'),
  created_at      TIMESTAMPTZ       NOT NULL DEFAULT now(),

  CONSTRAINT invitations_email_format         CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT invitations_accepted_has_ts      CHECK (status <> 'accepted' OR accepted_at IS NOT NULL),
  CONSTRAINT invitations_not_owner            CHECK (role <> 'owner')
);

-- ── 8. activity_logs ─────────────────────────────────────────────────────────
-- Immutable audit trail; never update or delete rows.
CREATE TABLE activity_logs (
  id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID            NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID            REFERENCES users(id) ON DELETE SET NULL,
  action          activity_action NOT NULL,
  resource_type   TEXT,
  resource_id     UUID,
  metadata        JSONB           NOT NULL DEFAULT '{}',
  ip_address      INET,
  created_at      TIMESTAMPTZ     NOT NULL DEFAULT now()
);


-- ============================================================
-- INDEXES
-- ============================================================

-- organizations
CREATE INDEX idx_organizations_slug        ON organizations (slug);

-- users
CREATE INDEX idx_users_org_id              ON users (organization_id);
CREATE INDEX idx_users_org_role            ON users (organization_id, role);

-- brand_guidelines
CREATE INDEX idx_guidelines_org_status     ON brand_guidelines (organization_id, status);
CREATE INDEX idx_guidelines_org_created    ON brand_guidelines (organization_id, created_at DESC);
CREATE INDEX idx_guidelines_created_by     ON brand_guidelines (created_by);

-- projects
CREATE INDEX idx_projects_org_status       ON projects (organization_id, status);
CREATE INDEX idx_projects_org_created      ON projects (organization_id, created_at DESC);
CREATE INDEX idx_projects_created_by       ON projects (created_by);

-- compliance_checks
CREATE INDEX idx_checks_org_status         ON compliance_checks (organization_id, status);
CREATE INDEX idx_checks_org_created        ON compliance_checks (organization_id, created_at DESC);
CREATE INDEX idx_checks_project            ON compliance_checks (project_id);
CREATE INDEX idx_checks_guideline          ON compliance_checks (guideline_id);
CREATE INDEX idx_checks_checked_by         ON compliance_checks (checked_by);
-- Partial index: fast score leaderboard for completed checks only
CREATE INDEX idx_checks_score              ON compliance_checks (organization_id, score DESC)
  WHERE status = 'completed';

-- invitations
CREATE INDEX idx_invitations_org_status    ON invitations (organization_id, status);
CREATE INDEX idx_invitations_email         ON invitations (email);
-- Partial index: fast token lookup for pending invites only
CREATE INDEX idx_invitations_token_pending ON invitations (token)
  WHERE status = 'pending';
CREATE INDEX idx_invitations_expires       ON invitations (expires_at)
  WHERE status = 'pending';

-- activity_logs
CREATE INDEX idx_activity_org_created      ON activity_logs (organization_id, created_at DESC);
CREATE INDEX idx_activity_user_created     ON activity_logs (user_id, created_at DESC);
CREATE INDEX idx_activity_action           ON activity_logs (organization_id, action);
CREATE INDEX idx_activity_resource         ON activity_logs (resource_type, resource_id);


-- ============================================================
-- updated_at TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_updated_at_organizations
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_updated_at_users
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_updated_at_brand_guidelines
  BEFORE UPDATE ON brand_guidelines
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_updated_at_projects
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_updated_at_compliance_checks
  BEFORE UPDATE ON compliance_checks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_updated_at_organization_quotas
  BEFORE UPDATE ON organization_quotas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ============================================================
-- AUTO-CREATE QUOTA ROW ON NEW ORGANIZATION
-- ============================================================

CREATE OR REPLACE FUNCTION create_org_quota()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO organization_quotas (organization_id)
  VALUES (NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_create_org_quota
  AFTER INSERT ON organizations
  FOR EACH ROW EXECUTE FUNCTION create_org_quota();


-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE organizations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand_guidelines     ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects             ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_checks    ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_quotas  ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs        ENABLE ROW LEVEL SECURITY;

-- ── RLS helper functions ─────────────────────────────────────────────────────
-- SECURITY DEFINER so they run with the definer's privileges (safe reads).
-- STABLE so the query planner can cache the result within a transaction.

CREATE OR REPLACE FUNCTION auth_organization_id()
RETURNS UUID
LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT organization_id FROM users WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION auth_user_role()
RETURNS user_role
LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT role FROM users WHERE id = auth.uid()
$$;

-- ── organizations ────────────────────────────────────────────────────────────
-- Members read their own org; only owner/admin can update.
-- Insert/delete handled by service role (signup & account deletion flows).

CREATE POLICY "orgs: members read own org"
  ON organizations FOR SELECT
  USING (id = auth_organization_id());

CREATE POLICY "orgs: admins can update"
  ON organizations FOR UPDATE
  USING (id = auth_organization_id() AND auth_user_role() IN ('owner', 'admin'));

-- ── users ────────────────────────────────────────────────────────────────────

CREATE POLICY "users: read same org"
  ON users FOR SELECT
  USING (organization_id = auth_organization_id());

-- Any user can update their own profile (name, avatar).
CREATE POLICY "users: update own profile"
  ON users FOR UPDATE
  USING (id = auth.uid());

-- Admins/owners can update any member's role within the same org.
CREATE POLICY "users: admins update members"
  ON users FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Admins/owners can remove members (delete).
CREATE POLICY "users: admins delete members"
  ON users FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
    AND id <> auth.uid()  -- cannot delete yourself
  );

-- ── brand_guidelines ─────────────────────────────────────────────────────────

CREATE POLICY "guidelines: org members read"
  ON brand_guidelines FOR SELECT
  USING (organization_id = auth_organization_id());

CREATE POLICY "guidelines: members can create"
  ON brand_guidelines FOR INSERT
  WITH CHECK (organization_id = auth_organization_id());

CREATE POLICY "guidelines: creator or admin can update"
  ON brand_guidelines FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND (created_by = auth.uid() OR auth_user_role() IN ('owner', 'admin'))
  );

CREATE POLICY "guidelines: admins can delete"
  ON brand_guidelines FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- ── projects ─────────────────────────────────────────────────────────────────

CREATE POLICY "projects: org members read"
  ON projects FOR SELECT
  USING (organization_id = auth_organization_id());

CREATE POLICY "projects: members can create"
  ON projects FOR INSERT
  WITH CHECK (organization_id = auth_organization_id());

CREATE POLICY "projects: creator or admin can update"
  ON projects FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND (created_by = auth.uid() OR auth_user_role() IN ('owner', 'admin'))
  );

CREATE POLICY "projects: admins can delete"
  ON projects FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- ── compliance_checks ────────────────────────────────────────────────────────

CREATE POLICY "checks: org members read"
  ON compliance_checks FOR SELECT
  USING (organization_id = auth_organization_id());

CREATE POLICY "checks: members can create"
  ON compliance_checks FOR INSERT
  WITH CHECK (organization_id = auth_organization_id());

-- Checker or admin can update (e.g. re-run, annotate).
CREATE POLICY "checks: checker or admin can update"
  ON compliance_checks FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND (checked_by = auth.uid() OR auth_user_role() IN ('owner', 'admin'))
  );

CREATE POLICY "checks: admins can delete"
  ON compliance_checks FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- ── organization_quotas ──────────────────────────────────────────────────────
-- Read-only for org members; all writes via service role only.

CREATE POLICY "quotas: org members read"
  ON organization_quotas FOR SELECT
  USING (organization_id = auth_organization_id());

-- ── invitations ──────────────────────────────────────────────────────────────

-- Admins see all invitations for their org.
CREATE POLICY "invitations: admins read org invites"
  ON invitations FOR SELECT
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

CREATE POLICY "invitations: admins can create"
  ON invitations FOR INSERT
  WITH CHECK (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- Admins can cancel pending invitations.
CREATE POLICY "invitations: admins can cancel"
  ON invitations FOR UPDATE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
    AND status = 'pending'
  );

CREATE POLICY "invitations: admins can delete"
  ON invitations FOR DELETE
  USING (
    organization_id = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- ── activity_logs ────────────────────────────────────────────────────────────
-- All members can read their org's logs; only service role inserts.

CREATE POLICY "activity: org members read"
  ON activity_logs FOR SELECT
  USING (organization_id = auth_organization_id());

-- No INSERT/UPDATE/DELETE policies — service role bypasses RLS for writes.


-- ============================================================
-- DONE
-- ============================================================
-- Next steps after running this migration:
--   1. Generate TypeScript types:
--      npx supabase gen types typescript --project-id <id> > src/types/database.ts
--   2. Create Storage buckets: "guidelines", "check-files"
--   3. Set Storage policies to match org-scoped RLS above
-- ============================================================
