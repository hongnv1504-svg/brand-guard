-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 002: Cascade-delete compliance_checks when a project is deleted
-- Previously: ON DELETE SET NULL (checks became orphaned on project delete)
-- Now:        ON DELETE CASCADE  (checks are removed with the project)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE compliance_checks
  DROP CONSTRAINT compliance_checks_project_id_fkey,
  ADD CONSTRAINT compliance_checks_project_id_fkey
    FOREIGN KEY (project_id)
    REFERENCES projects(id)
    ON DELETE CASCADE;
