import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { pool } from './pool.js';
import { hashPassword } from '../auth/credentials.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters)');
await pool.query(
  `INSERT INTO users (public_id, role, full_name, email, password_hash)
   VALUES ($1, 'service_admin', 'Service Admin', $2, $3)`,
  [randomUUID(), ADMIN_EMAIL.toLowerCase(), await hashPassword(ADMIN_PASSWORD)],
);
console.log('Service admin created');
await pool.end();
