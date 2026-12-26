CREATE TABLE IF NOT EXISTS estimates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  created_by_user_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  version_number INT UNSIGNED NOT NULL,
  status ENUM('draft', 'waiting_for_approval', 'approved', 'rejected', 'superseded') NOT NULL DEFAULT 'draft',
  subtotal_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  discount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  vat_amount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  total_amount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  sent_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_estimates_public_id (public_id),
  UNIQUE KEY uq_estimates_version (garage_id, job_card_id, version_number),
  UNIQUE KEY uq_estimates_garage_id (garage_id, id),
  KEY ix_estimates_job_status (garage_id, job_card_id, status),
  CONSTRAINT fk_estimates_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id),
  CONSTRAINT fk_estimates_created_by FOREIGN KEY (garage_id, created_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS estimate_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  estimate_id BIGINT UNSIGNED NOT NULL,
  entered_by_user_id BIGINT UNSIGNED NOT NULL,
  line_type ENUM('part', 'labour') NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price_xaf BIGINT UNSIGNED NOT NULL,
  line_total_xaf BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_estimate_lines_estimate (garage_id, estimate_id),
  CONSTRAINT fk_estimate_lines_estimate FOREIGN KEY (garage_id, estimate_id) REFERENCES estimates (garage_id, id),
  CONSTRAINT fk_estimate_lines_author FOREIGN KEY (garage_id, entered_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS estimate_decisions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  estimate_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  customer_user_id BIGINT UNSIGNED NOT NULL,
  decision ENUM('approved', 'rejected') NOT NULL,
  customer_note TEXT NULL,
  decided_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_estimate_decision (garage_id, estimate_id),
  CONSTRAINT fk_estimate_decision_estimate FOREIGN KEY (garage_id, estimate_id) REFERENCES estimates (garage_id, id),
  CONSTRAINT fk_estimate_decision_customer FOREIGN KEY (garage_id, customer_id) REFERENCES customers (garage_id, id),
  CONSTRAINT fk_estimate_decision_user FOREIGN KEY (garage_id, customer_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  job_card_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  invoice_number VARCHAR(50) NOT NULL,
  revision_number INT UNSIGNED NOT NULL DEFAULT 1,
  billing_status ENUM('current', 'out_of_date') NOT NULL DEFAULT 'current',
  subtotal_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  discount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  vat_amount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  total_amount_xaf BIGINT UNSIGNED NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'XAF',
  issued_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_invoices_public_id (public_id),
  UNIQUE KEY uq_invoices_number (garage_id, invoice_number),
  UNIQUE KEY uq_invoices_job_revision (garage_id, job_card_id, revision_number),
  UNIQUE KEY uq_invoices_garage_id (garage_id, id),
  CONSTRAINT fk_invoices_job FOREIGN KEY (garage_id, job_card_id) REFERENCES job_cards (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoice_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  invoice_id BIGINT UNSIGNED NOT NULL,
  line_type ENUM('part', 'labour', 'discount', 'other') NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price_xaf BIGINT NOT NULL,
  line_total_xaf BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY ix_invoice_lines_invoice (garage_id, invoice_id),
  CONSTRAINT fk_invoice_lines_invoice FOREIGN KEY (garage_id, invoice_id) REFERENCES invoices (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  invoice_id BIGINT UNSIGNED NOT NULL,
  recorded_by_user_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  amount_xaf BIGINT UNSIGNED NOT NULL,
  payment_method ENUM('cash', 'mtn_momo', 'orange_money', 'bank_transfer') NOT NULL,
  transaction_id VARCHAR(120) NULL,
  paid_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_public_id (public_id),
  UNIQUE KEY uq_payments_garage_id (garage_id, id),
  KEY ix_payments_invoice_paid (garage_id, invoice_id, paid_at),
  CONSTRAINT fk_payments_invoice FOREIGN KEY (garage_id, invoice_id) REFERENCES invoices (garage_id, id),
  CONSTRAINT fk_payments_user FOREIGN KEY (garage_id, recorded_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receipts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  issued_by_user_id BIGINT UNSIGNED NOT NULL,
  receipt_number VARCHAR(50) NOT NULL,
  issued_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_receipts_payment (garage_id, payment_id),
  UNIQUE KEY uq_receipts_number (garage_id, receipt_number),
  CONSTRAINT fk_receipts_payment FOREIGN KEY (garage_id, payment_id) REFERENCES payments (garage_id, id),
  CONSTRAINT fk_receipts_user FOREIGN KEY (garage_id, issued_by_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS debts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  invoice_id BIGINT UNSIGNED NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  public_id CHAR(36) NOT NULL,
  override_reason TEXT NOT NULL,
  original_amount_xaf BIGINT UNSIGNED NOT NULL,
  outstanding_amount_xaf BIGINT UNSIGNED NOT NULL,
  status ENUM('open', 'settled') NOT NULL DEFAULT 'open',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  settled_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_debts_public_id (public_id),
  KEY ix_debts_garage_status (garage_id, status),
  CONSTRAINT fk_debts_invoice FOREIGN KEY (garage_id, invoice_id) REFERENCES invoices (garage_id, id),
  CONSTRAINT fk_debts_owner FOREIGN KEY (garage_id, owner_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  recipient_user_id BIGINT UNSIGNED NOT NULL,
  notification_type VARCHAR(80) NOT NULL,
  payload JSON NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_notifications_recipient (garage_id, recipient_user_id, read_at, created_at),
  CONSTRAINT fk_notifications_garage FOREIGN KEY (garage_id) REFERENCES garages (id),
  CONSTRAINT fk_notifications_recipient FOREIGN KEY (garage_id, recipient_user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_mutations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  garage_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  client_mutation_id CHAR(36) NOT NULL,
  record_type VARCHAR(80) NOT NULL,
  record_public_id CHAR(36) NOT NULL,
  operation ENUM('create', 'update') NOT NULL,
  sync_status ENUM('pending', 'succeeded', 'failed', 'conflict') NOT NULL DEFAULT 'pending',
  failure_reason TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processed_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sync_mutation_client_id (garage_id, client_mutation_id),
  KEY ix_sync_mutations_status (garage_id, sync_status, created_at),
  CONSTRAINT fk_sync_mutations_garage FOREIGN KEY (garage_id) REFERENCES garages (id),
  CONSTRAINT fk_sync_mutations_user FOREIGN KEY (garage_id, user_id) REFERENCES users (garage_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


