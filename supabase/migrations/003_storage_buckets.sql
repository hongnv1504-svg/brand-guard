-- ============================================================
-- BrandGuard — Storage Buckets + Policies
-- Migration : 003_storage_buckets
-- Created   : 2026-02-26
-- Depends on: 001_initial_schema (auth_organization_id helper)
--
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- Safe to re-run: INSERT ... ON CONFLICT DO NOTHING for buckets,
--                 DROP POLICY IF EXISTS before every CREATE POLICY
-- ============================================================

-- ── Why two buckets? ─────────────────────────────────────────────────────────
--
--  guidelines   Private bucket for uploaded brand guideline PDFs.
--               Original files are stored so the team can re-download
--               them and so we can re-parse them if the extraction
--               logic improves.
--
--  check-files  Private bucket for design images submitted for
--               compliance analysis (PNG / JPG / WebP / GIF).
--               Storing them enables result history — a member can
--               revisit a past check and see the original image.
--
-- ── Path conventions ─────────────────────────────────────────────────────────
--
--  guidelines:  {organization_id}/{guideline_id}/{original_filename}
--  check-files: {organization_id}/{check_id}/{original_filename}
--
--  Embedding org_id as the first path segment is the foundation of
--  the storage RLS model — policies use split_part(name, '/', 1)
--  to extract and verify it.  Never skip this segment.
--
-- ── Access model ─────────────────────────────────────────────────────────────
--
--  Bucket         │ SELECT (download) │ INSERT (upload)   │ DELETE
--  ───────────────┼───────────────────┼───────────────────┼──────────────
--  guidelines     │ all org members   │ owner/admin only  │ owner/admin
--  check-files    │ all org members   │ all org members   │ owner/admin
-- ─────────────────────────────────────────────────────────────────────────────


-- ============================================================
-- BUCKETS
-- ============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'guidelines',
  'guidelines',
  false,                           -- private: no public URL access
  52428800,                        -- 50 MB (matches /api/upload-guideline limit)
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'check-files',
  'check-files',
  false,                           -- private
  10485760,                        -- 10 MB (Claude Vision recommended ceiling is 5 MB; 10 MB gives room)
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ============================================================
-- DROP EXISTING STORAGE POLICIES (idempotent)
-- ============================================================

-- guidelines bucket
DROP POLICY IF EXISTS "guidelines storage: members can download"   ON storage.objects;
DROP POLICY IF EXISTS "guidelines storage: owner/admin can upload" ON storage.objects;
DROP POLICY IF EXISTS "guidelines storage: owner/admin can update" ON storage.objects;
DROP POLICY IF EXISTS "guidelines storage: owner/admin can delete" ON storage.objects;

-- check-files bucket
DROP POLICY IF EXISTS "check-files storage: members can download"  ON storage.objects;
DROP POLICY IF EXISTS "check-files storage: members can upload"    ON storage.objects;
DROP POLICY IF EXISTS "check-files storage: owner/admin can delete" ON storage.objects;


-- ============================================================
-- STORAGE POLICIES
-- ============================================================
--
-- storage.objects columns used here:
--   bucket_id  TEXT    — which bucket ('guidelines' | 'check-files')
--   name       TEXT    — full object path, e.g. "{org_id}/{resource_id}/file.pdf"
--   owner      UUID    — set automatically to auth.uid() on INSERT
--
-- Path extraction:
--   split_part(name, '/', 1)  →  organization_id segment
--   We cast it to UUID and compare with auth_organization_id().
--
-- ─────────────────────────────────────────────────────────────


-- ── guidelines bucket ────────────────────────────────────────────────────────

-- SELECT: all org members can download brand guideline PDFs.
-- This lets any team member re-read the source document.
CREATE POLICY "guidelines storage: members can download"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'guidelines'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
  );

-- INSERT: only owner/admin may upload new guidelines.
-- Mirrors the brand_guidelines table INSERT policy.
-- The WITH CHECK on name ensures the first path segment is
-- the uploader's own org (prevents cross-org path injection).
CREATE POLICY "guidelines storage: owner/admin can upload"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'guidelines'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- UPDATE: owner/admin can overwrite or rename objects.
-- In practice the app re-uploads to a new path, but this
-- policy is needed if the storage client issues an upsert.
CREATE POLICY "guidelines storage: owner/admin can update"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'guidelines'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );

-- DELETE: owner/admin can remove guideline files.
-- Should be called when the brand_guidelines row is deleted.
CREATE POLICY "guidelines storage: owner/admin can delete"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'guidelines'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ── check-files bucket ───────────────────────────────────────────────────────

-- SELECT: all org members can view design images from any check.
-- Shared visibility matches the compliance_checks table SELECT policy.
CREATE POLICY "check-files storage: members can download"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'check-files'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
  );

-- INSERT: any org member can upload a design image to run a check.
-- Mirrors the compliance_checks table INSERT policy.
CREATE POLICY "check-files storage: members can upload"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'check-files'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
  );

-- DELETE: owner/admin only — preserve evidence trail for audits.
CREATE POLICY "check-files storage: owner/admin can delete"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'check-files'
    AND split_part(name, '/', 1)::uuid = auth_organization_id()
    AND auth_user_role() IN ('owner', 'admin')
  );


-- ============================================================
-- HOW TO USE IN APPLICATION CODE
-- ============================================================
--
-- Upload a brand guideline PDF (server-side, admin client):
--
--   const path = `${orgId}/${guidelineId}/${fileName}`;
--   await adminClient.storage
--     .from('guidelines')
--     .upload(path, fileBuffer, { contentType: 'application/pdf' });
--
-- ─────────────────────────────────────────────────────────────
--
-- Upload a design image for a check (client-side, anon client):
--
--   const path = `${orgId}/${checkId}/${fileName}`;
--   await supabase.storage
--     .from('check-files')
--     .upload(path, imageFile);
--
-- ─────────────────────────────────────────────────────────────
--
-- Get a short-lived signed URL to display/download (1 hour):
--
--   const { data } = await supabase.storage
--     .from('guidelines')
--     .createSignedUrl(path, 3600);
--   // data.signedUrl
--
-- ─────────────────────────────────────────────────────────────
--
-- Delete a file when its DB row is deleted:
--
--   await adminClient.storage
--     .from('guidelines')
--     .remove([path]);
--
-- ============================================================
