-- Draft schema: adjust with the team before building on it.
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer','receptionist','garage','admin')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE vehicles (
  id SERIAL PRIMARY KEY,
  owner_id INT REFERENCES users(id),
  plate TEXT UNIQUE NOT NULL,
  make TEXT, model TEXT, year INT
);

CREATE TABLE job_cards (
  id SERIAL PRIMARY KEY,
  vehicle_id INT REFERENCES vehicles(id),
  customer_id INT REFERENCES users(id),
  garage_id INT REFERENCES users(id),
  created_by INT REFERENCES users(id),
  complaint TEXT NOT NULL,
  work_done TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','in_progress','completed','cancelled')),
  total_cost NUMERIC(10,2),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
