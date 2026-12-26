CREATE TABLE IF NOT EXISTS garages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id CHAR(36) NOT NULL,
  name VARCHAR(180) NOT NULL,
  address TEXT NULL,
  contact_number VARCHAR(30) NULL,
  email VARCHAR(255) NULL,
  subscription_plan VARCHAR(80) NULL,
  vat_enabled TINYINT(1) NOT NULL DEFAULT 0,
  vat_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  currency CHAR(3) NOT NULL DEFAULT 'XAF',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_garages_public_id (public_id),
  KEY ix_garages_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  name VARCHAR(180) NOT NULL,
  address TEXT NULL,
  contact_number VARCHAR(30) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_branches_public_id (public_id),
  UNIQUE KEY uq_branches_garage_id (garage_id, id),
  UNIQUE KEY uq_branches_garage_name (garage_id, name),
  CONSTRAINT fk_branches_garage FOREIGN KEY (garage_id) REFERENCES garages (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  full_name VARCHAR(180) NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  email VARCHAR(255) NULL,
  alternative_phone VARCHAR(30) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_public_id (public_id),
  UNIQUE KEY uq_customers_garage_id (garage_id, id),
  KEY ix_customers_garage_name (garage_id, full_name),
  KEY ix_customers_garage_phone (garage_id, phone_number),
  CONSTRAINT fk_customers_garage FOREIGN KEY (garage_id) REFERENCES garages (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  registration_number VARCHAR(40) NOT NULL,
  chassis_number VARCHAR(80) NULL,
  engine_number VARCHAR(80) NULL,
  brand VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  model_year SMALLINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicles_public_id (public_id),
  UNIQUE KEY uq_vehicles_garage_registration (garage_id, registration_number),
  UNIQUE KEY uq_vehicles_garage_id_customer (garage_id, id, customer_id),
  KEY ix_vehicles_customer (garage_id, customer_id),
  CONSTRAINT fk_vehicles_customer FOREIGN KEY (garage_id, customer_id) REFERENCES customers (garage_id, id),
  CONSTRAINT fk_vehicles_garage FOREIGN KEY (garage_id) REFERENCES garages (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NULL,
  branch_id BIGINT UNSIGNED NULL,
  customer_id BIGINT UNSIGNED NULL,
  public_id CHAR(36) NOT NULL,
  role ENUM('service_admin', 'garage_admin', 'secretary', 'mechanic', 'customer') NOT NULL,
  full_name VARCHAR(180) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone_number VARCHAR(30) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_public_id (public_id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_garage_id (garage_id, id),
  KEY ix_users_garage_role (garage_id, role),
  CONSTRAINT fk_users_garage FOREIGN KEY (garage_id) REFERENCES garages (id),
  CONSTRAINT fk_users_branch FOREIGN KEY (garage_id, branch_id) REFERENCES branches (garage_id, id),
  CONSTRAINT fk_users_customer FOREIGN KEY (garage_id, customer_id) REFERENCES customers (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_cards (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  branch_id BIGINT UNSIGNED NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  created_by_user_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  job_number VARCHAR(40) NOT NULL,
  status ENUM('received', 'diagnosing', 'waiting_for_approval', 'in_progress', 'waiting_for_parts', 'completed', 'quality_check', 'ready_for_collection', 'collected', 'cancelled') NOT NULL DEFAULT 'received',
  mileage_km INT UNSIGNED NULL,
  fuel_level_percent TINYINT UNSIGNED NULL,
  customer_complaint TEXT NOT NULL,
  expected_completion_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_job_cards_public_id (public_id),
  UNIQUE KEY uq_job_cards_garage_job_number (garage_id, job_number),
  UNIQUE KEY uq_job_cards_garage_id (garage_id, id),
  KEY ix_job_cards_garage_status (garage_id, status),
  KEY ix_job_cards_garage_created (garage_id, created_at),
  KEY ix_job_cards_garage_vehicle (garage_id, vehicle_id),
  KEY ix_job_cards_garage_customer (garage_id, customer_id),
  CONSTRAINT fk_job_cards_garage FOREIGN KEY (garage_id) REFERENCES garages (id),
  CONSTRAINT fk_job_cards_branch FOREIGN KEY (garage_id, branch_id) REFERENCES branches (garage_id, id),
  CONSTRAINT fk_job_cards_customer FOREIGN KEY (garage_id, customer_id) REFERENCES customers (garage_id, id),
  CONSTRAINT fk_job_cards_vehicle_customer FOREIGN KEY (garage_id, vehicle_id, customer_id) REFERENCES vehicles (garage_id, id, customer_id),
  CONSTRAINT fk_job_cards_created_by FOREIGN KEY (garage_id, created_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_card_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  mechanic_user_id BIGINT UNSIGNED NOT NULL,
  assigned_by_user_id BIGINT UNSIGNED NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  released_at DATETIME(3) NULL,
  release_reason TEXT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_job_card_assignment (garage_id, job_card_id, mechanic_user_id, assigned_at),
  KEY ix_job_assignments_mechanic (garage_id, mechanic_user_id, released_at),
  CONSTRAINT fk_job_assignments_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_job_assignments_mechanic FOREIGN KEY (garage_id, mechanic_user_id) REFERENCES users (garage_id, id),
  CONSTRAINT fk_job_assignments_actor FOREIGN KEY (garage_id, assigned_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_card_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  author_user_id BIGINT UNSIGNED NOT NULL,
  note_type ENUM('diagnosis', 'repair', 'recommendation', 'mechanic_note', 'quality_check') NOT NULL,
  note_text TEXT NOT NULL,
  customer_visible TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_job_notes_job_created (garage_id, job_card_id, created_at),
  CONSTRAINT fk_job_notes_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_job_notes_author FOREIGN KEY (garage_id, author_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_card_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  entered_by_user_id BIGINT UNSIGNED NOT NULL,
  item_type ENUM('part', 'labour') NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price_xaf BIGINT UNSIGNED NOT NULL,
  line_total_xaf BIGINT UNSIGNED NOT NULL,
  reason_after_completion TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_job_items_job (garage_id, job_card_id),
  CONSTRAINT fk_job_items_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_job_items_author FOREIGN KEY (garage_id, entered_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicle_receptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  received_by_user_id BIGINT UNSIGNED NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  visible_damage TEXT NULL,
  available_accessories JSON NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicle_reception_job (garage_id, job_card_id),
  CONSTRAINT fk_receptions_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_receptions_staff FOREIGN KEY (garage_id, received_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicle_handovers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  released_by_user_id BIGINT UNSIGNED NOT NULL,
  collecting_person_name VARCHAR(180) NOT NULL,
  handover_confirmation TEXT NOT NULL,
  released_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicle_handover_job (garage_id, job_card_id),
  CONSTRAINT fk_handovers_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_handovers_staff FOREIGN KEY (garage_id, released_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  uploaded_by_user_id BIGINT UNSIGNED NOT NULL,
  storage_key VARCHAR(512) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  content_type VARCHAR(120) NULL,
  size_bytes BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_attachments_job (garage_id, job_card_id),
  CONSTRAINT fk_attachments_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_attachments_user FOREIGN KEY (garage_id, uploaded_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
