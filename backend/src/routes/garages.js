import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import { hashPassword } from '../auth/credentials.js';
import { requireAuthenticatedUser } from '../middleware/authenticate.js';
import { badRequest, parseId, handleDatabaseError } from '../middleware/garageAccess.js';

const router = Router();
const columns = `id, public_id AS "publicId", name, address, contact_number AS "contactNumber",
  email, subscription_plan AS "subscriptionPlan", is_suspended AS "isSuspended"`;
const filled = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 180;

router.use(requireAuthenticatedUser, (req, res, next) => (req.user.role === 'service_admin'
  ? next()
  : res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the service administrator can manage garages.' } })));

router.post('/', async (req, res) => {
  const { name, address, contactNumber, email, subscriptionPlan, admin } = req.body ?? {};
  if (![name, address, contactNumber, email, subscriptionPlan, admin?.fullName, admin?.email].every(filled)
      || typeof admin.password !== 'string' || admin.password.length < 8 || admin.password.length > 1024) {
    return badRequest(res, 'Garage details and admin fullName, email and password (8+ characters) are required.');
  }
  let client;
  try {
    const passwordHash = await hashPassword(admin.password);
    client = await pool.connect();
    await client.query('BEGIN');
    const garage = (await client.query(
      `INSERT INTO garages (public_id, name, address, contact_number, email, subscription_plan)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${columns}`,
      [randomUUID(), name.trim(), address.trim(), contactNumber.trim(), email.trim(), subscriptionPlan.trim()],
    )).rows[0];
    const user = (await client.query(
      `INSERT INTO users (public_id, garage_id, role, full_name, email, password_hash)
       VALUES ($1,$2,'garage_admin',$3,$4,$5) RETURNING id, full_name AS "fullName", email, role`,
      [randomUUID(), garage.id, admin.fullName.trim(), admin.email.trim().toLowerCase(), passwordHash],
    )).rows[0];
    await client.query('COMMIT');
    return res.status(201).json({ data: { garage, admin: user } });
  } catch (error) {
    await client?.query('ROLLBACK');
    return handleDatabaseError(error, res);
  } finally {
    client?.release();
  }
});

router.get('/', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${columns} FROM garages ORDER BY name`);
  res.json({ data: rows });
});

router.patch('/:garageId/suspension', async (req, res) => {
  const id = parseId(req.params.garageId);
  const { suspended } = req.body ?? {};
  if (!id || typeof suspended !== 'boolean') return badRequest(res, 'A garage id and suspended (true or false) are required.');
  const { rows } = await pool.query(
    `UPDATE garages SET is_suspended = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING ${columns}`,
    [id, suspended],
  );
  if (!rows[0]) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Garage not found.' } });
  return res.json({ data: rows[0] });
});

export default router;
