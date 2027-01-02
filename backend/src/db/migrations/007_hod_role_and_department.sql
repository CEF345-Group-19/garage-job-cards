-- Migration 007 (proposed on branch be-gaps-ofe by Ofe Caleb)
-- Addresses SRS gaps identified during Phase 1 sync:
--   1. Adds distinct 'hod' role so Secretary cannot edit diagnosis/parts while HOD can.
--   2. Adds department column ('electrical', 'mechanical', 'painting_panel') for FR-056 filtering.
--   3. Adds subscription_expires_at on garages for NFR-019 expiry checks.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('service_admin', 'garage_admin', 'hod', 'secretary', 'mechanic', 'customer'));

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_check;
ALTER TABLE users
  ADD CONSTRAINT users_check
  CHECK (
    (role = 'service_admin' AND garage_id IS NULL AND branch_id IS NULL AND customer_id IS NULL)
    OR (role = 'customer' AND garage_id IS NOT NULL AND customer_id IS NOT NULL AND branch_id IS NULL)
    OR (role IN ('garage_admin', 'hod', 'secretary', 'mechanic') AND garage_id IS NOT NULL AND customer_id IS NULL)
  );

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS department VARCHAR(30)
  CHECK (department IS NULL OR department IN ('electrical', 'mechanical', 'painting_panel'));

ALTER TABLE job_cards
  ADD COLUMN IF NOT EXISTS department VARCHAR(30)
  CHECK (department IS NULL OR department IN ('electrical', 'mechanical', 'painting_panel'));

CREATE INDEX IF NOT EXISTS ix_job_cards_garage_dept ON job_cards (garage_id, department);

ALTER TABLE garages
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ;
