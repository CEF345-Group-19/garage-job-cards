-- Customers become their own table (random UUID ids); vehicles belong to a
-- customer. garage_id is the tenant: NULL means single-garage/dev mode, and it
-- gets a foreign key once the garages table exists.
-- Development-only migration: it assumes vehicles and job_cards are still empty.

ALTER TABLE users ADD COLUMN garage_id INT;

CREATE TABLE customers (
  id UUID PRIMARY KEY,
  garage_id INT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  user_id INT REFERENCES users(id) ON DELETE SET NULL, -- optional customer login
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX customers_garage_email_uq ON customers (COALESCE(garage_id, 0), lower(email));
CREATE UNIQUE INDEX customers_user_uq ON customers (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_customers_phone ON customers (phone);

-- Vehicles: owned by a customer instead of a user
ALTER TABLE vehicles DROP COLUMN owner_id;
ALTER TABLE vehicles DROP CONSTRAINT vehicles_plate_key;
ALTER TABLE vehicles RENAME COLUMN plate TO plate_number;
ALTER TABLE vehicles RENAME COLUMN created_at TO registered_at;
ALTER TABLE vehicles
  ADD COLUMN garage_id INT,
  ADD COLUMN customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  ADD COLUMN color TEXT NOT NULL,
  ADD COLUMN chassis_number TEXT,
  ADD COLUMN engine_number TEXT;
ALTER TABLE vehicles
  ALTER COLUMN make SET NOT NULL,
  ALTER COLUMN model SET NOT NULL,
  ALTER COLUMN year SET NOT NULL;

CREATE UNIQUE INDEX vehicles_garage_plate_uq ON vehicles (COALESCE(garage_id, 0), upper(plate_number));
CREATE INDEX idx_vehicles_customer ON vehicles (customer_id);

-- Job cards point at customers now. garage_id was really "assigned staff member",
-- so it is renamed to avoid clashing with the tenant garage_id.
ALTER TABLE job_cards DROP COLUMN customer_id;
ALTER TABLE job_cards ADD COLUMN customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT;
CREATE INDEX idx_job_cards_customer ON job_cards (customer_id);
ALTER TABLE job_cards RENAME COLUMN garage_id TO assigned_to;
ALTER INDEX idx_job_cards_garage RENAME TO idx_job_cards_assigned_to;
